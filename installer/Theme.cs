// Look of the native Windows windows (installer, uninstall, errors), matching the app (public/style.css):
// light background, violet/pink gradient, soft borders, rounded corners. Compiled into both Jarvis.exe and Jarvis-Setup.exe.
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.Windows.Forms;

enum JarvisBoxKind { Question, Warning, Error }

static class JarvisTheme
{
    public static readonly Color Bg = Color.FromArgb(251, 250, 255);       // --bg1
    public static readonly Color Ink = Color.FromArgb(42, 33, 64);         // --ink
    public static readonly Color Muted = Color.FromArgb(120, 110, 150);
    public static readonly Color Line = Color.FromArgb(230, 224, 242);     // --line
    public static readonly Color Accent = Color.FromArgb(124, 77, 255);    // --accent
    public static readonly Color Pink = Color.FromArgb(236, 96, 142);
    static readonly Color Mid = Color.FromArgb(177, 76, 214);
    static readonly Color Orange = Color.FromArgb(255, 146, 64);           // --accent-2

    public static readonly bool French = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "fr";
    public static string L(string fr, string en) { return French ? fr : en; }

    public static Font UiFont(float size) { return new Font("Segoe UI", size); }
    public static Font BoldFont(float size) { return new Font("Segoe UI Semibold", size); }

    public static GraphicsPath Round(Rectangle r, int radius)
    {
        int d = radius * 2;
        var p = new GraphicsPath();
        p.AddArc(r.X, r.Y, d, d, 180, 90);
        p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
        p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
        p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
        p.CloseFigure();
        return p;
    }

    // The app's --grad: violet, magenta, pink, orange.
    public static LinearGradientBrush Gradient(Rectangle r)
    {
        if (r.Width < 1) r.Width = 1;
        if (r.Height < 1) r.Height = 1;
        var b = new LinearGradientBrush(r, Accent, Orange, LinearGradientMode.ForwardDiagonal);
        var blend = new ColorBlend(4);
        blend.Colors = new Color[] { Accent, Mid, Pink, Orange };
        blend.Positions = new float[] { 0f, 0.45f, 0.72f, 1f };
        b.InterpolationColors = blend;
        return b;
    }
}

// Base window: light background, thin gradient bar on top.
class JarvisForm : Form
{
    public JarvisForm()
    {
        SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint | ControlStyles.ResizeRedraw, true);
        BackColor = JarvisTheme.Bg;
        ForeColor = JarvisTheme.Ink;
        Font = JarvisTheme.UiFont(10f);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        e.Graphics.Clear(BackColor);
        var bar = new Rectangle(0, 0, ClientSize.Width, 5);
        using (var b = JarvisTheme.Gradient(bar)) e.Graphics.FillRectangle(b, bar);
        base.OnPaint(e);
    }
}

// Owner-drawn rounded button: gradient when primary, white with a soft border otherwise.
class JarvisButton : Button
{
    public bool Primary = true;
    bool hover, down;

    public JarvisButton()
    {
        SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer, true);
        FlatStyle = FlatStyle.Flat;
        FlatAppearance.BorderSize = 0;
        Cursor = Cursors.Hand;
        Font = JarvisTheme.BoldFont(10f);
    }

    protected override void OnMouseEnter(EventArgs e) { hover = true; Invalidate(); base.OnMouseEnter(e); }
    protected override void OnMouseLeave(EventArgs e) { hover = false; down = false; Invalidate(); base.OnMouseLeave(e); }
    protected override void OnMouseDown(MouseEventArgs e) { down = true; Invalidate(); base.OnMouseDown(e); }
    protected override void OnMouseUp(MouseEventArgs e) { down = false; Invalidate(); base.OnMouseUp(e); }
    protected override void OnEnabledChanged(EventArgs e) { Invalidate(); base.OnEnabledChanged(e); }
    protected override void OnGotFocus(EventArgs e) { Invalidate(); base.OnGotFocus(e); }
    protected override void OnLostFocus(EventArgs e) { Invalidate(); base.OnLostFocus(e); }

    protected override void OnPaint(PaintEventArgs e)
    {
        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.Clear(Parent != null ? Parent.BackColor : JarvisTheme.Bg);
        var r = new Rectangle(1, 1, Width - 3, Height - 3);
        Color text;
        using (var path = JarvisTheme.Round(r, 10))
        {
            if (!Enabled)
            {
                using (var b = new SolidBrush(Color.FromArgb(236, 232, 245))) g.FillPath(b, path);
                text = JarvisTheme.Muted;
            }
            else if (Primary)
            {
                using (var b = JarvisTheme.Gradient(r)) g.FillPath(b, path);
                if (hover || Focused)
                {
                    using (var b = new SolidBrush(Color.FromArgb(down ? 40 : 28, 255, 255, 255))) g.FillPath(b, path);
                }
                text = Color.White;
            }
            else
            {
                using (var b = new SolidBrush(down ? Color.FromArgb(243, 239, 252) : Color.White)) g.FillPath(b, path);
                using (var pen = new Pen(hover || Focused ? JarvisTheme.Accent : JarvisTheme.Line, 1.5f)) g.DrawPath(pen, path);
                text = JarvisTheme.Ink;
            }
        }
        TextRenderer.DrawText(g, Text, Font, ClientRectangle, text,
            TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.NoPrefix);
    }
}

// Owner-drawn check box: rounded violet box with a white tick, ink label.
class JarvisCheck : CheckBox
{
    bool hover;

    public JarvisCheck()
    {
        SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer, true);
        Cursor = Cursors.Hand;
        AutoSize = false;
    }

    protected override void OnMouseEnter(EventArgs e) { hover = true; Invalidate(); base.OnMouseEnter(e); }
    protected override void OnMouseLeave(EventArgs e) { hover = false; Invalidate(); base.OnMouseLeave(e); }
    protected override void OnCheckedChanged(EventArgs e) { Invalidate(); base.OnCheckedChanged(e); }
    protected override void OnEnabledChanged(EventArgs e) { Invalidate(); base.OnEnabledChanged(e); }
    protected override void OnGotFocus(EventArgs e) { Invalidate(); base.OnGotFocus(e); }
    protected override void OnLostFocus(EventArgs e) { Invalidate(); base.OnLostFocus(e); }

    protected override void OnPaint(PaintEventArgs e)
    {
        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.Clear(Parent != null ? Parent.BackColor : JarvisTheme.Bg);
        int size = 20;
        var box = new Rectangle(1, (Height - size) / 2, size, size);
        using (var path = JarvisTheme.Round(box, 6))
        {
            if (Checked)
            {
                using (var b = JarvisTheme.Gradient(box)) g.FillPath(b, path);
                if (!Enabled)
                {
                    using (var b = new SolidBrush(Color.FromArgb(150, 255, 255, 255))) g.FillPath(b, path);
                }
            }
            else
            {
                using (var b = new SolidBrush(Color.White)) g.FillPath(b, path);
                bool lit = (hover && Enabled) || Focused;
                using (var pen = new Pen(lit ? JarvisTheme.Accent : Color.FromArgb(205, 196, 225), 1.5f)) g.DrawPath(pen, path);
            }
        }
        if (Checked)
        {
            using (var pen = new Pen(Color.White, 2.2f))
            {
                pen.StartCap = LineCap.Round;
                pen.EndCap = LineCap.Round;
                pen.LineJoin = LineJoin.Round;
                g.DrawLines(pen, new Point[] { new Point(box.X + 5, box.Y + 10), new Point(box.X + 8, box.Y + 14), new Point(box.X + 15, box.Y + 6) });
            }
        }
        var textRect = new Rectangle(size + 10, 0, Width - size - 10, Height);
        TextRenderer.DrawText(g, Text, Font, textRect, Enabled ? JarvisTheme.Ink : JarvisTheme.Muted,
            TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.NoPrefix);
    }
}

// Replacement for MessageBox: same look as the rest. Returns Yes/No for a question, OK otherwise.
class JarvisBox : JarvisForm
{
    readonly JarvisBoxKind kind;
    readonly string message;
    Rectangle textRect;

    JarvisBox(string message, JarvisBoxKind kind, bool yesNo, bool defaultNo)
    {
        this.kind = kind;
        this.message = message;
        Text = "Jarvis";
        ShowInTaskbar = false;
        try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

        int textWidth = 330;
        Size measured = TextRenderer.MeasureText(message, Font, new Size(textWidth, 0), TextFormatFlags.WordBreak | TextFormatFlags.NoPrefix);
        int textHeight = Math.Max(measured.Height, 44);
        textRect = new Rectangle(78, 32, textWidth, textHeight);
        int buttonsTop = textRect.Bottom + 26;
        ClientSize = new Size(440, buttonsTop + 34 + 22);

        JarvisButton ok = new JarvisButton();
        ok.Text = yesNo ? JarvisTheme.L("Oui", "Yes") : "OK";
        ok.Bounds = new Rectangle(ClientSize.Width - 20 - 100, buttonsTop, 100, 34);
        ok.DialogResult = yesNo ? DialogResult.Yes : DialogResult.OK;
        Controls.Add(ok);
        JarvisButton no = null;
        if (yesNo)
        {
            no = new JarvisButton();
            no.Primary = false;
            no.Text = JarvisTheme.L("Non", "No");
            no.Bounds = new Rectangle(ok.Left - 10 - 100, buttonsTop, 100, 34);
            no.DialogResult = DialogResult.No;
            Controls.Add(no);
        }
        if (defaultNo && no != null)
        {
            no.Primary = true;
            ok.Primary = false;
            AcceptButton = no;
            ActiveControl = no;
        }
        else AcceptButton = ok;
        CancelButton = no != null ? (IButtonControl)no : ok;
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        var badge = new Rectangle(24, 32, 40, 40);
        Brush fill;
        if (kind == JarvisBoxKind.Question) fill = JarvisTheme.Gradient(badge);
        else fill = new SolidBrush(kind == JarvisBoxKind.Error ? Color.FromArgb(226, 64, 94) : Color.FromArgb(255, 146, 64));
        using (fill) g.FillEllipse(fill, badge);
        string glyph = kind == JarvisBoxKind.Question ? "?" : "!";
        using (var f = JarvisTheme.BoldFont(16f))
            TextRenderer.DrawText(g, glyph, f, badge, Color.White, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding);
        TextRenderer.DrawText(g, message, Font, textRect, JarvisTheme.Ink, TextFormatFlags.WordBreak | TextFormatFlags.NoPrefix);
    }

    public static DialogResult Show(IWin32Window owner, string message, JarvisBoxKind kind, bool yesNo, bool defaultNo)
    {
        using (var box = new JarvisBox(message, kind, yesNo, defaultNo))
            return owner != null ? box.ShowDialog(owner) : box.ShowDialog();
    }
}
