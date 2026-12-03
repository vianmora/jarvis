using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Management;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Installation de Jarvis")]
[assembly: AssemblyProduct("Jarvis")]
[assembly: AssemblyVersion("1.16.0.0")]

static class JarvisSetup
{
    public const string Version = "1.16.0";
    static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    public static readonly string Dest = Path.Combine(Local, "Programs", "Jarvis");
    const string UninstallKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\Jarvis";

    static readonly string[,] Files =
    {
        { "Jarvis.exe", "Jarvis.exe" },
        { "server.js", "server.js" },
        { "agenda.js", "agenda.js" },
        { "meetings.js", "meetings.js" },
        { "transcribe.js", "transcribe.js" },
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
        Application.Run(new SetupForm());
    }

    public static void Install(bool desktopShortcut)
    {
        StopRunningJarvis();
        Directory.CreateDirectory(Path.Combine(Dest, "public"));
        var asm = Assembly.GetExecutingAssembly();
        for (int i = 0; i < Files.GetLength(0); i++)
        {
            using (var res = asm.GetManifestResourceStream(Files[i, 0]))
            {
                if (res == null) throw new Exception("Fichier manquant dans l'installeur : " + Files[i, 0]);
                string target = Path.Combine(Dest, Files[i, 1]);
                for (int attempt = 0; ; attempt++)
                {
                    try
                    {
                        using (var f = File.Create(target)) res.CopyTo(f);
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
            k.SetValue("EstimatedSize", 100, RegistryValueKind.DWord);
        }

        // Start with Windows so the shortcuts always work.
        using (var run = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run"))
            run.SetValue("Jarvis", "\"" + exe + "\" --tray");
    }

    static void CreateShortcut(string lnkPath, string exe)
    {
        Type t = Type.GetTypeFromProgID("WScript.Shell");
        dynamic shell = Activator.CreateInstance(t);
        dynamic lnk = shell.CreateShortcut(lnkPath);
        lnk.TargetPath = exe;
        lnk.WorkingDirectory = Path.GetDirectoryName(exe);
        lnk.IconLocation = exe + ",0";
        lnk.Description = "Jarvis, votre assistant vocal";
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
        Text = "Installation de Jarvis";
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
        info.Text = "Votre assistant vocal personnel.\nInstallé pour vous seul, il démarrera avec Windows.";
        info.Bounds = new Rectangle(110, 62, 330, 50);

        desktop.Text = "Créer un raccourci sur le Bureau";
        desktop.Checked = true;
        desktop.Bounds = new Rectangle(110, 122, 330, 26);
        launch.Text = "Lancer Jarvis à la fin";
        launch.Checked = true;
        launch.Bounds = new Rectangle(110, 150, 330, 26);

        action.Text = "Installer";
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
        info.Text = "Installation en cours…";
        Refresh();
        try
        {
            JarvisSetup.Install(desktop.Checked);
            done = true;
            info.Text = "Jarvis est installé !\nVous le trouverez dans le menu Démarrer" + (desktop.Checked ? " et sur le Bureau." : ".");
            action.Text = "Terminer";
            action.Enabled = true;
            if (launch.Checked)
                Process.Start(Path.Combine(JarvisSetup.Dest, "Jarvis.exe"));
        }
        catch (Exception ex)
        {
            info.Text = "L'installation a échoué.";
            MessageBox.Show(this, ex.Message, "Jarvis", MessageBoxButtons.OK, MessageBoxIcon.Error);
            action.Text = "Fermer";
            action.Enabled = true;
            done = true;
        }
    }
}
