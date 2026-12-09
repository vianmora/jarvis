// Jarvis acting on the computer (#162): the Windows side of local-tools.js.
// The server sends "act-*" orders through the recorder link; each answer goes back to /api/actions/result.
// Every order is checked again here: the target window must belong to the allowed app, sensitive windows
// (password managers, UAC, banks) and password fields are refused, keys come from a closed list.
// Ctrl + Alt + Esc is the emergency stop: it releases the keys and tells the server to cancel everything.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing.Printing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Automation;
using System.Windows.Forms;

static class Actions
{
    static volatile IntPtr lastWindow = IntPtr.Zero;
    static System.Threading.Timer tracker;
    static volatile bool cancelled;

    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr hWnd, int id, uint mods, uint vk);
    [DllImport("user32.dll")] static extern int GetMessage(out MSG msg, IntPtr hWnd, uint min, uint max);
    [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam, lParam; public uint time; public int x, y; }

    [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort wVk, wScan; public uint dwFlags, time; public UIntPtr dwExtraInfo; }
    [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public uint mouseData, dwFlags, time; public UIntPtr dwExtraInfo; }
    [StructLayout(LayoutKind.Explicit)] struct InputUnion { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
    [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public InputUnion u; }
    [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] inputs, int size);

    // Processes and titles Jarvis never reads or types into.
    static readonly string[] BlockedProcesses = { "keepass", "keepassxc", "1password", "bitwarden", "lastpass", "dashlane", "enpass", "nordpass", "roboform", "keeper",
        "consent", "credentialuibroker", "logonui", "lockapp", "securityhealthsystray", "secpol", "mmc", "regedit", "taskmgr", "cmd", "powershell", "pwsh", "windowsterminal", "wt" };
    static readonly string[] BlockedTitles = { "mot de passe", "password", "contrôle de compte", "user account control", "banque", "bank", "paypal", "carte bancaire", "credit card",
        "sécurité windows", "windows security", "gestionnaire d'identification", "credential manager" };

    public static void Start()
    {
        tracker = new System.Threading.Timer(_ =>
        {
            try
            {
                IntPtr t = Dictation.TargetFor(Win.GetForegroundWindow());
                if (t != IntPtr.Zero) lastWindow = t;
            }
            catch { }
        }, null, 1000, 400);
        var th = new Thread(HotkeyLoop) { IsBackground = true, Name = "arret-urgence" };
        th.Start();
    }

    static void HotkeyLoop()
    {
        try
        {
            // MOD_CONTROL | MOD_ALT | MOD_NOREPEAT, VK_ESCAPE; posted to this thread's queue (no window needed)
            if (!RegisterHotKey(IntPtr.Zero, 0x4A01, 0x0002 | 0x0001 | 0x4000, 0x1B)) { JarvisLauncher.Log("Arrêt d'urgence : raccourci Ctrl + Alt + Échap indisponible."); return; }
            MSG m;
            while (GetMessage(out m, IntPtr.Zero, 0, 0) > 0)
            {
                if (m.message != 0x0312 /*WM_HOTKEY*/) continue;
                EmergencyStop();
                Net.PostJson("/api/actions/stop", new Dictionary<string, object> { { "source", "raccourci" } });
            }
        }
        catch (Exception e) { JarvisLauncher.Log("Arrêt d'urgence : " + e.Message); }
    }

    static void EmergencyStop()
    {
        cancelled = true;
        ReleaseModifiers();
    }
    // Read by the Assistant's scrolling capture (Assistant.cs): Ctrl + Alt + Esc stops it too.
    public static bool Stopped { get { return cancelled; } }

    // ---- the Assistant's window (#251): type its draft in the window captured by Ctrl + click on the sphere ----
    // Text only: a line break is Shift + Enter, so a chat app never sends the message; the user sends it.
    static void TypeInWindow(Dictionary<string, object> msg, Dictionary<string, object> d)
    {
        long v;
        IntPtr h = long.TryParse(Str(msg, "hwnd"), out v) ? new IntPtr(v) : IntPtr.Zero;
        string proc = Str(msg, "app").ToLowerInvariant(), text = Str(msg, "text");
        if (h == IntPtr.Zero || !Win.IsWindow(h)) { d["error"] = JarvisLauncher.L("La fenêtre capturée n'est plus ouverte : refais Ctrl + clic sur la sphère.", "The captured window is no longer open: Ctrl + click the sphere again."); return; }
        if (proc != "" && ProcessOf(h) != proc) { d["error"] = JarvisLauncher.L("La fenêtre a changé : refais Ctrl + clic sur la sphère.", "The window changed: Ctrl + click the sphere again."); return; }
        string blocked = Blocked(h);
        if (blocked != null) { d["error"] = blocked; return; }
        if (text.Length > 5000) text = text.Substring(0, 5000);
        Win.Activate(h);
        Thread.Sleep(300);
        IntPtr fg = Win.GetForegroundWindow();
        if (fg != h && Win.WindowPid(fg) != Win.WindowPid(h)) { d["error"] = JarvisLauncher.L("La fenêtre capturée n'a pas pu passer au premier plan : action annulée.", "The captured window couldn't come to the front: action cancelled."); return; }
        if (FocusIsPassword()) { d["error"] = JarvisLauncher.L("Refusé : Jarvis n'écrit jamais dans un champ de mot de passe.", "Refused: Jarvis never types into a password field."); return; }
        var list = new List<INPUT>();
        foreach (char ch in text)
        {
            if (ch == '\r') continue;
            if (ch == '\n')
            {
                list.Add(KeyInput(0x10, false)); list.Add(KeyInput(0x0D, false)); list.Add(KeyInput(0x0D, true)); list.Add(KeyInput(0x10, true));
                continue;
            }
            var down = new INPUT { type = 1 };
            down.u.ki = new KEYBDINPUT { wScan = ch, dwFlags = 4 /*UNICODE*/, dwExtraInfo = Win.Marker };
            var up = new INPUT { type = 1 };
            up.u.ki = new KEYBDINPUT { wScan = ch, dwFlags = 4 | 2 /*UNICODE | KEYUP*/, dwExtraInfo = Win.Marker };
            list.Add(down); list.Add(up);
        }
        int size = Marshal.SizeOf(typeof(INPUT));
        for (int i = 0; i < list.Count; i += 100)
        {
            if (cancelled) { ReleaseModifiers(); d["error"] = JarvisLauncher.L("Action arrêtée.", "Action stopped."); return; }
            if (Win.GetForegroundWindow() != fg) { ReleaseModifiers(); d["error"] = JarvisLauncher.L("La fenêtre a changé pendant l'écriture : arrêt.", "The window changed while typing: stopped."); return; }
            var batch = list.GetRange(i, Math.Min(100, list.Count - i)).ToArray();
            SendInput((uint)batch.Length, batch, size);
            Thread.Sleep(5);
        }
        d["ok"] = true;
        d["message"] = JarvisLauncher.L("Brouillon écrit dans la fenêtre : relis-le avant de l'envoyer.", "Draft typed in the window: read it before sending.");
    }

    public static void Handle(string cmd, Dictionary<string, object> msg)
    {
        if (cmd == "act-stop") { EmergencyStop(); return; }
        cancelled = false;
        ThreadPool.QueueUserWorkItem(_ => Run(cmd, msg));
    }

    static string Str(Dictionary<string, object> m, string k) { return m.ContainsKey(k) && m[k] != null ? Convert.ToString(m[k]) : ""; }

    static void Run(string cmd, Dictionary<string, object> msg)
    {
        var d = new Dictionary<string, object> { { "id", Str(msg, "id") } };
        try
        {
            if (cmd == "act-open") Open(Str(msg, "path"), d);
            else if (cmd == "act-print") Print(Str(msg, "file"), Str(msg, "printer"), Str(msg, "copies"), d);
            else if (cmd == "act-read") ReadWindow(d);
            else if (cmd == "act-clipboard") ReadClipboard(d);
            else if (cmd == "act-input") Input(msg, d);
            else if (cmd == "act-window") TypeInWindow(msg, d);   // the Assistant's window (#251)
            else d["error"] = JarvisLauncher.L("Action inconnue.", "Unknown action.");
        }
        catch (Exception e) { d["error"] = JarvisLauncher.L("L'action a échoué (", "The action failed (") + e.Message + ")."; }
        Net.PostJson("/api/actions/result", d);
    }

    // ---- open an allowed app ----
    static void Open(string exe, Dictionary<string, object> d)
    {
        if (exe == "" || exe.IndexOfAny(new[] { '"', '<', '>', '|', '*', '?' }) >= 0) { d["error"] = JarvisLauncher.L("Appli invalide.", "Invalid app."); return; }
        string ext = Path.GetExtension(exe).ToLowerInvariant();
        if (ext != "" && ext != ".exe") { d["error"] = JarvisLauncher.L("Seuls les programmes .exe peuvent être lancés.", "Only .exe programs can be started."); return; }
        // ShellExecute finds apps registered in App Paths (excel.exe, winword.exe…) as well as full paths.
        using (Process.Start(new ProcessStartInfo(exe) { UseShellExecute = true })) { }
        d["ok"] = true;
        d["message"] = JarvisLauncher.L("Appli lancée : ", "App started: ") + Path.GetFileNameWithoutExtension(exe) + ".";
    }

    // ---- print through the file's own "print" verb ----
    static void Print(string file, string printer, string copiesText, Dictionary<string, object> d)
    {
        if (!File.Exists(file)) { d["error"] = JarvisLauncher.L("Document introuvable.", "Document not found."); return; }
        if (printer != "")
        {
            bool known = false;
            foreach (string p in PrinterSettings.InstalledPrinters) if (string.Equals(p, printer, StringComparison.OrdinalIgnoreCase)) { known = true; printer = p; }
            if (!known)
            {
                var names = new List<string>();
                foreach (string p in PrinterSettings.InstalledPrinters) names.Add(p);
                d["error"] = JarvisLauncher.L("Imprimante inconnue. Imprimantes de ce PC : ", "Unknown printer. Printers on this PC: ") + string.Join(", ", names.ToArray()) + ".";
                return;
            }
        }
        var info = new ProcessStartInfo(file);
        string verb = printer != "" ? "printto" : "print";
        if (!info.Verbs.Any(v => string.Equals(v, verb, StringComparison.OrdinalIgnoreCase)))
        {
            if (verb == "printto" && info.Verbs.Any(v => string.Equals(v, "print", StringComparison.OrdinalIgnoreCase))) { d["error"] = JarvisLauncher.L("L'appli de ce document ne sait pas choisir l'imprimante : redemande sans préciser d'imprimante (imprimante par défaut).", "This document's app can't pick a printer: ask again without naming one (default printer)."); return; }
            d["error"] = JarvisLauncher.L("Aucune appli de ce PC ne sait imprimer ce type de document directement : ouvre-le et imprime-le toi-même.", "No app on this PC can print this kind of document directly: open it and print it yourself.");
            return;
        }
        int copies = 1;
        int.TryParse(copiesText, out copies);
        copies = Math.Max(1, Math.Min(5, copies));
        for (int i = 0; i < copies && !cancelled; i++)
        {
            var psi = new ProcessStartInfo(file) { UseShellExecute = true, Verb = verb, WindowStyle = ProcessWindowStyle.Hidden };
            if (verb == "printto") psi.Arguments = "\"" + printer + "\"";
            using (Process.Start(psi)) { }
            if (i + 1 < copies) Thread.Sleep(2500);
        }
        if (cancelled) { d["error"] = JarvisLauncher.L("Impression arrêtée.", "Printing stopped."); return; }
        d["ok"] = true;
        d["message"] = JarvisLauncher.L("Envoyé à l'impression : ", "Sent to the printer: ") + Path.GetFileName(file) + " (" + copies + ")" + ".";
    }

    // ---- read-only: window text through UI Automation, and the clipboard ----
    public static string ProcessOf(IntPtr h)
    {
        try { using (var p = Process.GetProcessById((int)Win.WindowPid(h))) return p.ProcessName.ToLowerInvariant(); }
        catch { return ""; }
    }

    public static string Blocked(IntPtr h)
    {
        string proc = ProcessOf(h), title = (Win.WindowTitle(h) ?? "").ToLowerInvariant();
        if (BlockedProcesses.Contains(proc)) return JarvisLauncher.L("Refusé : Jarvis ne lit ni n'écrit dans cette fenêtre (application sensible).", "Refused: Jarvis never reads or types in this window (sensitive app).");
        foreach (string t in BlockedTitles) if (title.Contains(t)) return JarvisLauncher.L("Refusé : cette fenêtre semble sensible (mot de passe, banque, sécurité).", "Refused: this window looks sensitive (password, bank, security).");
        return null;
    }

    static void ReadWindow(Dictionary<string, object> d)
    {
        IntPtr h = lastWindow;
        if (h == IntPtr.Zero || !Win.IsWindow(h)) { d["error"] = JarvisLauncher.L("Je ne sais pas encore quelle fenêtre lire : clique sur la fenêtre, puis redemande-moi.", "I don't know which window to read yet: click the window, then ask again."); return; }
        string blocked = Blocked(h);
        if (blocked != null) { d["error"] = blocked; return; }
        var root = AutomationElement.FromHandle(h);
        var sb = new StringBuilder();
        var seen = new HashSet<string>();
        int count = 0;
        Walk(root, TreeWalker.ControlViewWalker, sb, seen, ref count, 0);
        d["ok"] = true;
        d["title"] = Win.WindowTitle(h);
        d["app"] = ProcessOf(h);
        string text = sb.ToString();
        d["text"] = text.Length > 8000 ? text.Substring(0, 8000) : text;
    }

    static void Walk(AutomationElement el, TreeWalker w, StringBuilder sb, HashSet<string> seen, ref int count, int depth)
    {
        if (el == null || depth > 25 || count > 600 || sb.Length > 9000) return;
        count++;
        try
        {
            var c = el.Current;
            if (!c.IsOffscreen && !c.IsPassword)
            {
                string t = (c.Name ?? "").Trim();
                object vp;
                if (el.TryGetCurrentPattern(ValuePattern.Pattern, out vp))
                {
                    string v = ((ValuePattern)vp).Current.Value ?? "";
                    if (v.Trim() != "" && v.Trim() != t) t = t == "" ? v.Trim() : t + " : " + v.Trim();
                }
                if (t != "" && t.Length < 2000 && seen.Add(t)) sb.AppendLine(t);
            }
            if (c.IsPassword) return;
        }
        catch { return; }
        AutomationElement child = null;
        try { child = w.GetFirstChild(el); } catch { }
        while (child != null && count <= 600)
        {
            Walk(child, w, sb, seen, ref count, depth + 1);
            try { child = w.GetNextSibling(child); } catch { child = null; }
        }
    }

    static void ReadClipboard(Dictionary<string, object> d)
    {
        string text = null;
        var th = new Thread(() => { try { if (Clipboard.ContainsText()) text = Clipboard.GetText(); } catch { } });
        th.SetApartmentState(ApartmentState.STA);
        th.Start();
        th.Join(3000);
        if (string.IsNullOrEmpty(text)) { d["error"] = JarvisLauncher.L("Le presse-papiers ne contient pas de texte.", "The clipboard holds no text."); return; }
        d["ok"] = true;
        d["title"] = JarvisLauncher.L("Presse-papiers", "Clipboard");
        d["text"] = text.Length > 8000 ? text.Substring(0, 8000) : text;
    }

    // ---- keyboard and clicks, inside one allowed app ----
    static IntPtr FindAppWindow(string proc)
    {
        IntPtr h = lastWindow;
        if (h != IntPtr.Zero && Win.IsWindow(h) && ProcessOf(h) == proc) return h;
        foreach (var p in Process.GetProcessesByName(proc))
        {
            try { if (p.MainWindowHandle != IntPtr.Zero) return p.MainWindowHandle; }
            catch { }
            finally { p.Dispose(); }
        }
        return IntPtr.Zero;
    }

    static void Input(Dictionary<string, object> msg, Dictionary<string, object> d)
    {
        string proc = Str(msg, "app").ToLowerInvariant(), op = Str(msg, "op"), text = Str(msg, "text"), key = Str(msg, "key"), control = Str(msg, "control"), dir = Str(msg, "dir");
        if (proc == "" || BlockedProcesses.Contains(proc)) { d["error"] = JarvisLauncher.L("Appli refusée.", "App refused."); return; }
        IntPtr h = FindAppWindow(proc);
        if (h == IntPtr.Zero) { d["error"] = JarvisLauncher.L("L'appli « ", "The app “") + proc + JarvisLauncher.L(" » n'est pas ouverte.", "” isn't open."); return; }
        string blocked = Blocked(h);
        if (blocked != null) { d["error"] = blocked; return; }
        Win.Activate(h);
        Thread.Sleep(250);
        // Checked again right before the gesture: the foreground window must still be the allowed app.
        IntPtr fg = Win.GetForegroundWindow();
        if (ProcessOf(fg) != proc || Blocked(fg) != null) { d["error"] = JarvisLauncher.L("La fenêtre au premier plan n'est pas l'appli autorisée : action annulée.", "The window in front isn't the allowed app: action cancelled."); return; }
        if (cancelled) { d["error"] = JarvisLauncher.L("Action arrêtée.", "Action stopped."); return; }

        if (op == "ecrire")
        {
            if (FocusIsPassword()) { d["error"] = JarvisLauncher.L("Refusé : Jarvis n'écrit jamais dans un champ de mot de passe.", "Refused: Jarvis never types into a password field."); return; }
            Win.TypeText(text.Length > 2000 ? text.Substring(0, 2000) : text);
            d["message"] = JarvisLauncher.L("Texte écrit dans ", "Text typed in ") + proc + ".";
        }
        else if (op == "touche")
        {
            ushort[] combo = KeyCombo(key);
            if (combo == null) { d["error"] = JarvisLauncher.L("Touche non autorisée.", "Key not allowed."); return; }
            Press(combo);
            d["message"] = JarvisLauncher.L("Touche ", "Key ") + key + ".";
        }
        else if (op == "defiler")
        {
            Press(new ushort[] { (ushort)(dir == "haut" ? 0x21 : 0x22) });
            d["message"] = JarvisLauncher.L("Défilement.", "Scrolled.");
        }
        else if (op == "cliquer" || op == "remplir")
        {
            var el = FindControl(AutomationElement.FromHandle(fg), control, op == "remplir");
            if (el == null) { d["error"] = JarvisLauncher.L("Je ne trouve pas « ", "I can't find “") + control + JarvisLauncher.L(" » dans la fenêtre.", "” in the window."); return; }
            if (el.Current.IsPassword) { d["error"] = JarvisLauncher.L("Refusé : champ de mot de passe.", "Refused: password field."); return; }
            if (op == "remplir")
            {
                object vp;
                if (!el.TryGetCurrentPattern(ValuePattern.Pattern, out vp) || ((ValuePattern)vp).Current.IsReadOnly) { d["error"] = JarvisLauncher.L("Ce champ ne peut pas être rempli.", "This field can't be filled."); return; }
                ((ValuePattern)vp).SetValue(text.Length > 2000 ? text.Substring(0, 2000) : text);
                d["message"] = JarvisLauncher.L("Champ rempli : ", "Field filled: ") + control + ".";
            }
            else
            {
                if (!Invoke(el)) { d["error"] = JarvisLauncher.L("« ", "“") + control + JarvisLauncher.L(" » ne se clique pas.", "” can't be clicked."); return; }
                d["message"] = JarvisLauncher.L("Clic sur « ", "Clicked “") + control + JarvisLauncher.L(" ».", "”.");
            }
        }
        else { d["error"] = JarvisLauncher.L("Action inconnue.", "Unknown action."); return; }
        d["ok"] = true;
    }

    static bool FocusIsPassword()
    {
        try { var f = AutomationElement.FocusedElement; return f != null && f.Current.IsPassword; }
        catch { return true; }
    }

    static AutomationElement FindControl(AutomationElement root, string name, bool editable)
    {
        if (root == null || name == "") return null;
        string want = name.Trim().ToLowerInvariant();
        AutomationElement partial = null;
        var all = root.FindAll(TreeScope.Descendants, Condition.TrueCondition);
        int n = Math.Min(all.Count, 3000);
        for (int i = 0; i < n; i++)
        {
            var el = all[i];
            try
            {
                var c = el.Current;
                if (c.IsOffscreen || !c.IsEnabled) continue;
                bool isEdit = c.ControlType == ControlType.Edit || c.ControlType == ControlType.Document || c.ControlType == ControlType.ComboBox;
                if (editable != isEdit) continue;
                string label = (c.Name ?? "").Trim().ToLowerInvariant();
                if (label == "" && editable && c.LabeledBy != null) label = (c.LabeledBy.Current.Name ?? "").Trim().ToLowerInvariant();
                if (label == want) return el;
                if (partial == null && label != "" && label.Contains(want)) partial = el;
            }
            catch { }
        }
        return partial;
    }

    static bool Invoke(AutomationElement el)
    {
        object p;
        if (el.TryGetCurrentPattern(InvokePattern.Pattern, out p)) { ((InvokePattern)p).Invoke(); return true; }
        if (el.TryGetCurrentPattern(TogglePattern.Pattern, out p)) { ((TogglePattern)p).Toggle(); return true; }
        if (el.TryGetCurrentPattern(SelectionItemPattern.Pattern, out p)) { ((SelectionItemPattern)p).Select(); return true; }
        if (el.TryGetCurrentPattern(ExpandCollapsePattern.Pattern, out p)) { ((ExpandCollapsePattern)p).Expand(); return true; }
        return false;
    }

    // The closed list of keys (same names as local-tools.js KEYS).
    static ushort[] KeyCombo(string k)
    {
        const ushort CTRL = 0x11, SHIFT = 0x10;
        switch (k)
        {
            case "ctrl+s": return new ushort[] { CTRL, 0x53 };
            case "ctrl+c": return new ushort[] { CTRL, 0x43 };
            case "ctrl+v": return new ushort[] { CTRL, 0x56 };
            case "ctrl+x": return new ushort[] { CTRL, 0x58 };
            case "ctrl+a": return new ushort[] { CTRL, 0x41 };
            case "ctrl+z": return new ushort[] { CTRL, 0x5A };
            case "ctrl+y": return new ushort[] { CTRL, 0x59 };
            case "ctrl+f": return new ushort[] { CTRL, 0x46 };
            case "ctrl+p": return new ushort[] { CTRL, 0x50 };
            case "ctrl+n": return new ushort[] { CTRL, 0x4E };
            case "ctrl+t": return new ushort[] { CTRL, 0x54 };
            case "ctrl+w": return new ushort[] { CTRL, 0x57 };
            case "tab": return new ushort[] { 0x09 };
            case "shift+tab": return new ushort[] { SHIFT, 0x09 };
            case "entree": return new ushort[] { 0x0D };
            case "echap": return new ushort[] { 0x1B };
            case "espace": return new ushort[] { 0x20 };
            case "haut": return new ushort[] { 0x26 };
            case "bas": return new ushort[] { 0x28 };
            case "gauche": return new ushort[] { 0x25 };
            case "droite": return new ushort[] { 0x27 };
            case "pageup": return new ushort[] { 0x21 };
            case "pagedown": return new ushort[] { 0x22 };
            case "debut": return new ushort[] { 0x24 };
            case "fin": return new ushort[] { 0x23 };
            case "retour": return new ushort[] { 0x08 };
        }
        return null;
    }

    static INPUT KeyInput(ushort vk, bool up)
    {
        var inp = new INPUT { type = 1 };
        uint ext = (vk >= 0x21 && vk <= 0x28) ? 1u : 0u; // arrows, page and home/end keys are extended keys
        inp.u.ki = new KEYBDINPUT { wVk = vk, dwFlags = (up ? 2u : 0u) | ext, dwExtraInfo = Win.Marker };
        return inp;
    }

    static void Press(ushort[] combo)
    {
        var list = new List<INPUT>();
        foreach (var k in combo) list.Add(KeyInput(k, false));
        for (int i = combo.Length - 1; i >= 0; i--) list.Add(KeyInput(combo[i], true));
        SendInput((uint)list.Count, list.ToArray(), Marshal.SizeOf(typeof(INPUT)));
    }

    static void ReleaseModifiers()
    {
        try
        {
            var list = new List<INPUT>();
            foreach (ushort k in new ushort[] { 0x10, 0x11, 0x12, 0x5B, 0x5C }) list.Add(KeyInput(k, true));
            SendInput((uint)list.Count, list.ToArray(), Marshal.SizeOf(typeof(INPUT)));
        }
        catch { }
    }
}
