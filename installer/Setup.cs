using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Management;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Jarvis Setup")]
[assembly: AssemblyProduct("Jarvis")]
[assembly: AssemblyVersion("1.20.0.0")]

static class JarvisSetup
{
    public const string Version = "1.20.0";
    static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    public static readonly string Dest = Path.Combine(Local, "Programs", "Jarvis");
    const string UninstallKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\Jarvis";
    // The installer speaks the language of Windows: French, or English for every other language.
    static readonly bool French = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "fr";
    public static string L(string fr, string en) { return French ? fr : en; }

    static readonly string[,] Files =
    {
        { "Jarvis.exe", "Jarvis.exe" },
        { "server.js", "server.js" },
        { "agenda.js", "agenda.js" },
        { "meetings.js", "meetings.js" },
        { "transcribe.js", "transcribe.js" },
        { "recorder.js", "recorder.js" },
        { "stt.js", "stt.js" },
        { "summary.js", "summary.js" },
        { "providers.js", "providers.js" },
        { "connector.js", "connector.js" },
        { "tools.js", "tools.js" },
        { "focus.js", "focus.js" },
        { "jarvis.ico", "jarvis.ico" },
        { "index.html", @"public\index.html" },
        { "style.css", @"public\style.css" },
        { "app.js", @"public\app.js" },
        { "sphere.js", @"public\sphere.js" },
        { "notes.js", @"public\notes.js" },
        { "focus-ui.js", @"public\focus-ui.js" },
        { "templates-ui.js", @"public\templates-ui.js" },
        { "tools-ui.js", @"public\tools-ui.js" },
        { "mail-ui.js", @"public\mail-ui.js" },
        { "welcome.js", @"public\welcome.js" },
        { "i18n.js", @"public\i18n.js" },
        { "i18n-es.js", @"public\i18n-es.js" },
        { "i18n-pt.js", @"public\i18n-pt.js" },
        { "i18n-ru.js", @"public\i18n-ru.js" },
        { "i18n-zh.js", @"public\i18n-zh.js" },
        { "i18n-ja.js", @"public\i18n-ja.js" },
        { "i18n-hi.js", @"public\i18n-hi.js" },
        { "i18n-bn.js", @"public\i18n-bn.js" },
        { "i18n-ar.js", @"public\i18n-ar.js" },
        { "languages.js", "languages.js" },
        { "mailer.js", "mailer.js" },
        { "machine.js", "machine.js" },
        { "ai-setup.js", @"public\ai-setup.js" },
        { "rich-select.js", @"public\rich-select.js" },
        { "manifest.webmanifest", @"public\manifest.webmanifest" },
        { "icon-192.png", @"public\icon-192.png" },
        { "icon-512.png", @"public\icon-512.png" },
    };

    [STAThread]
    static void Main(string[] args)
    {
        bool silent = args.Length > 0 && args[0].Equals("/S", StringComparison.OrdinalIgnoreCase);
        if (silent)
        {
            try { Install(true); Environment.Exit(0); }
            catch (Exception e) { Console.Error.WriteLine(e); Environment.Exit(1); }
        }
        Application.EnableVisualStyles();
        // Update (launched by the app, or Jarvis already installed): no wizard, just a small progress window.
        bool update = args.Length > 0 && args[0].Equals("/update", StringComparison.OrdinalIgnoreCase);
        if (update || IsInstalled()) Application.Run(new UpdateForm());
        else Application.Run(new SetupForm());
    }

    public static bool IsInstalled()
    {
        try
        {
            using (var k = Registry.CurrentUser.OpenSubKey(UninstallKey))
                if (k != null && File.Exists(Path.Combine(Dest, "Jarvis.exe"))) return true;
        }
        catch { }
        return false;
    }

    // Keeps the user's earlier choice: the desktop shortcut stays if it is there, stays away if it is not.
    public static bool HasDesktopShortcut()
    {
        return File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Jarvis.lnk"));
    }

    public static void Install(bool desktopShortcut)
    {
        StopRunningJarvis();
        Directory.CreateDirectory(Path.Combine(Dest, "public"));
        Directory.CreateDirectory(Path.Combine(Dest, "node"));
        for (int i = 0; i < Files.GetLength(0); i++)
            Extract(Files[i, 0], Path.Combine(Dest, Files[i, 1]), false);
        // Jarvis's own Node.js: nothing to install by hand, and always the version Jarvis is tested with.
        Extract("node.exe.gz", Path.Combine(Dest, @"node\node.exe"), true);
        Extract("node-LICENSE.gz", Path.Combine(Dest, @"node\LICENSE"), true);

        string exe = Path.Combine(Dest, "Jarvis.exe");
        CreateShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Jarvis.lnk"), exe);
        string desktopLnk = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Jarvis.lnk");
        if (desktopShortcut) CreateShortcut(desktopLnk, exe);
        else if (File.Exists(desktopLnk)) File.Delete(desktopLnk);

        using (var k = Registry.CurrentUser.CreateSubKey(UninstallKey))
        {
            k.SetValue("DisplayName", "Jarvis");
            k.SetValue("DisplayVersion", Version);
            k.SetValue("Publisher", "Jarvis");
            k.SetValue("DisplayIcon", exe + ",0");
            k.SetValue("InstallLocation", Dest);
            k.SetValue("UninstallString", "\"" + exe + "\" --uninstall");
            k.SetValue("NoModify", 1, RegistryValueKind.DWord);
            k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            k.SetValue("EstimatedSize", 130000, RegistryValueKind.DWord);
        }

        // Start with Windows so the shortcuts always work.
        using (var run = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run"))
            run.SetValue("Jarvis", "\"" + exe + "\" --tray");
    }

    static void Extract(string resource, string target, bool gzip)
    {
        using (var res = Assembly.GetExecutingAssembly().GetManifestResourceStream(resource))
        {
            if (res == null) throw new Exception(L("Fichier manquant dans l'installeur : ", "File missing from the installer: ") + resource);
            for (int attempt = 0; ; attempt++)
            {
                try
                {
                    res.Position = 0;
                    using (var f = File.Create(target))
                    {
                        if (gzip) { using (var z = new GZipStream(res, CompressionMode.Decompress, true)) z.CopyTo(f); }
                        else res.CopyTo(f);
                    }
                    break;
                }
                catch (IOException)
                {
                    if (attempt >= 10) throw;
                    Thread.Sleep(300);
                }
            }
        }
    }

    static void CreateShortcut(string lnkPath, string exe)
    {
        Type t = Type.GetTypeFromProgID("WScript.Shell");
        dynamic shell = Activator.CreateInstance(t);
        dynamic lnk = shell.CreateShortcut(lnkPath);
        lnk.TargetPath = exe;
        lnk.WorkingDirectory = Path.GetDirectoryName(exe);
        lnk.IconLocation = exe + ",0";
        lnk.Description = L("Jarvis, votre assistant vocal", "Jarvis, your voice assistant");
        lnk.Save();
    }

    static void StopRunningJarvis()
    {
        string needle = Dest.ToLowerInvariant();
        try
        {
            using (var s = new ManagementObjectSearcher("SELECT ProcessId, ExecutablePath, CommandLine FROM Win32_Process WHERE Name='Jarvis.exe' OR Name='node.exe'"))
            {
                foreach (ManagementObject p in s.Get())
                {
                    string path = ((p["ExecutablePath"] as string) ?? "") + " " + ((p["CommandLine"] as string) ?? "");
                    if (!path.ToLowerInvariant().Contains(needle)) continue;
                    try { Process.GetProcessById(Convert.ToInt32(p["ProcessId"])).Kill(); } catch { }
                }
            }
        }
        catch { }
        Thread.Sleep(500);
    }
}

class SetupForm : Form
{
    readonly Label info = new Label();
    readonly CheckBox desktop = new CheckBox();
    readonly CheckBox launch = new CheckBox();
    readonly Button action = new Button();
    bool done;

    public SetupForm()
    {
        Text = JarvisSetup.L("Installation de Jarvis", "Install Jarvis");
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(460, 250);
        BackColor = Color.FromArgb(10, 22, 30);
        ForeColor = Color.FromArgb(214, 246, 255);
        Font = new Font("Segoe UI", 10f);

        var logo = new PictureBox
        {
            Image = new Icon(Icon, 64, 64).ToBitmap(),
            SizeMode = PictureBoxSizeMode.CenterImage,
            Bounds = new Rectangle(20, 20, 72, 72)
        };
        var title = new Label
        {
            Text = "J.A.R.V.I.S.",
            Font = new Font("Segoe UI Light", 20f),
            ForeColor = Color.FromArgb(56, 217, 255),
            Bounds = new Rectangle(108, 20, 330, 40)
        };
        info.Text = JarvisSetup.L("Votre assistant vocal personnel.\nInstallé pour vous seul, il démarrera avec Windows.\nRien d'autre à installer.", "Your personal voice assistant.\nInstalled for you only, it will start with Windows.\nNothing else to install.");
        info.Bounds = new Rectangle(110, 62, 330, 60);

        desktop.Text = JarvisSetup.L("Créer un raccourci sur le Bureau", "Create a desktop shortcut");
        desktop.Checked = true;
        desktop.Bounds = new Rectangle(110, 122, 330, 26);
        launch.Text = JarvisSetup.L("Lancer Jarvis à la fin", "Start Jarvis when done");
        launch.Checked = true;
        launch.Bounds = new Rectangle(110, 150, 330, 26);

        action.Text = JarvisSetup.L("Installer", "Install");
        action.Bounds = new Rectangle(330, 198, 110, 34);
        action.FlatStyle = FlatStyle.Flat;
        action.BackColor = Color.FromArgb(19, 98, 122);
        action.Click += OnAction;
        AcceptButton = action;

        Controls.AddRange(new Control[] { logo, title, info, desktop, launch, action });
    }

    void OnAction(object sender, EventArgs e)
    {
        if (done) { Close(); return; }
        action.Enabled = desktop.Enabled = launch.Enabled = false;
        info.Text = JarvisSetup.L("Installation en cours…", "Installing…");
        Refresh();
        try
        {
            JarvisSetup.Install(desktop.Checked);
            done = true;
            info.Text = desktop.Checked
                ? JarvisSetup.L("Jarvis est installé !\nVous le trouverez dans le menu Démarrer et sur le Bureau.", "Jarvis is installed!\nYou'll find it in the Start menu and on the desktop.")
                : JarvisSetup.L("Jarvis est installé !\nVous le trouverez dans le menu Démarrer.", "Jarvis is installed!\nYou'll find it in the Start menu.");
            action.Text = JarvisSetup.L("Terminer", "Finish");
            action.Enabled = true;
            if (launch.Checked)
                Process.Start(Path.Combine(JarvisSetup.Dest, "Jarvis.exe"));
        }
        catch (Exception ex)
        {
            info.Text = JarvisSetup.L("L'installation a échoué.", "The installation failed.");
            MessageBox.Show(this, ex.Message, "Jarvis", MessageBoxButtons.OK, MessageBoxIcon.Error);
            action.Text = JarvisSetup.L("Fermer", "Close");
            action.Enabled = true;
            done = true;
        }
    }
}

// Shown instead of the wizard when Jarvis is already installed: reinstalls on its own, restarts Jarvis, closes itself.
class UpdateForm : Form
{
    public UpdateForm()
    {
        Text = "Jarvis";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        ControlBox = false;
        MaximizeBox = false;
        MinimizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(360, 100);
        BackColor = Color.FromArgb(10, 22, 30);
        ForeColor = Color.FromArgb(214, 246, 255);
        Font = new Font("Segoe UI", 10f);
        var label = new Label
        {
            Text = JarvisSetup.L("Mise à jour de Jarvis…", "Updating Jarvis…"),
            Bounds = new Rectangle(20, 18, 320, 28)
        };
        var bar = new ProgressBar
        {
            Style = ProgressBarStyle.Marquee,
            Bounds = new Rectangle(20, 56, 320, 14)
        };
        Controls.AddRange(new Control[] { label, bar });
        Shown += OnShown;
    }

    void OnShown(object sender, EventArgs e)
    {
        bool desktop = JarvisSetup.HasDesktopShortcut();
        var worker = new Thread(delegate ()
        {
            string error = null;
            try
            {
                JarvisSetup.Install(desktop);
                // no --tray: the Jarvis window opens again
                Process.Start(Path.Combine(JarvisSetup.Dest, "Jarvis.exe"));
            }
            catch (Exception ex) { error = ex.Message; }
            try
            {
                BeginInvoke(new MethodInvoker(delegate ()
                {
                    if (error != null)
                        MessageBox.Show(this, error, "Jarvis", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    Close();
                }));
            }
            catch { }
        });
        worker.IsBackground = true;
        worker.Start();
    }
}
