param([Parameter(Mandatory)] [string]$Out, [string]$PngDir)
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

public static class JarvisIcon
{
    static Color Grad(double t, int alpha)
    {
        double[] stops = { 0, 0.45, 0.72, 1 };
        int[,] c = { { 108, 63, 232 }, { 176, 76, 214 }, { 236, 96, 142 }, { 255, 146, 64 } };
        t = Math.Max(0, Math.Min(1, t));
        for (int i = 1; i < 4; i++)
            if (t <= stops[i])
            {
                double k = (t - stops[i - 1]) / (stops[i] - stops[i - 1]);
                return Color.FromArgb(alpha, (int)(c[i - 1, 0] + (c[i, 0] - c[i - 1, 0]) * k),
                    (int)(c[i - 1, 1] + (c[i, 1] - c[i - 1, 1]) * k), (int)(c[i - 1, 2] + (c[i, 2] - c[i - 1, 2]) * k));
            }
        return Color.FromArgb(alpha, 255, 146, 64);
    }

    public static byte[] Png(int size)
    {
        // Fewer, bigger petals stay readable at tray sizes.
        int n = size <= 24 ? 40 : size <= 48 ? 90 : 220;
        float boost = size <= 24 ? 2.2f : size <= 48 ? 1.5f : 1f;
        var bmp = new Bitmap(size, size, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Color.Transparent);
            float s = size, R = s * 0.40f, cx = s / 2, cy = s / 2;
            float rotY = 0.6f, rotX = 0.38f;
            float cosY = (float)Math.Cos(rotY), sinY = (float)Math.Sin(rotY), cosX = (float)Math.Cos(rotX), sinX = (float)Math.Sin(rotX);
            double golden = Math.PI * (3 - Math.Sqrt(5));
            var items = new List<float[]>();
            for (int i = 0; i < n; i++)
            {
                double y = 1 - (i / (double)(n - 1)) * 2, r = Math.Sqrt(1 - y * y), th = golden * i;
                float x = (float)(Math.Cos(th) * r), z = (float)(Math.Sin(th) * r), yy = (float)y;
                float rx = x * cosY + z * sinY, rz = -x * sinY + z * cosY;
                float ry = yy * cosX - rz * sinX, rz2 = yy * sinX + rz * cosX;
                float persp = 1 / (1 + rz2 / 3.2f);
                items.Add(new[] { rx * persp, ry * persp, rz2, persp });
            }
            items.Sort((a, b) => b[2].CompareTo(a[2]));
            float petal = R * 0.075f * boost;
            using (var brush = new SolidBrush(Color.Black))
                foreach (var it in items)
                {
                    float ux = it[0], uy = it[1];
                    float front = Math.Min(1, Math.Max(0, 0.5f - it[2] / 2));
                    float rim = Math.Min(1, (float)Math.Sqrt(ux * ux + uy * uy));
                    float len = petal * it[3] * (0.4f + 0.8f * rim);
                    float wid = Math.Max(0.5f, len * 0.36f * (0.55f + 0.45f * Math.Abs(it[2])));
                    int alpha = (int)(255 * (0.15f + 0.85f * front) * (0.3f + 0.7f * rim * rim));
                    brush.Color = Grad(0.5 + 0.7 * (ux - uy) / 2, Math.Max(0, Math.Min(255, alpha)));
                    var st = g.Save();
                    g.TranslateTransform(cx + ux * R, cy + uy * R);
                    g.RotateTransform((float)(Math.Atan2(uy, ux) * 180 / Math.PI));
                    g.FillEllipse(brush, -len, -wid, 2 * len, 2 * wid);
                    g.Restore(st);
                }
        }
        using (var ms = new MemoryStream())
        {
            bmp.Save(ms, ImageFormat.Png);
            bmp.Dispose();
            return ms.ToArray();
        }
    }
}
'@

$sizes = 16, 24, 32, 48, 64, 256
$pngs = $sizes | ForEach-Object { ,([JarvisIcon]::Png($_)) }

$fs = [System.IO.File]::Create($Out)
$w = New-Object System.IO.BinaryWriter $fs
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $sz = $sizes[$i]; $len = $pngs[$i].Length
  $w.Write([byte]($(if ($sz -ge 256) { 0 } else { $sz })))
  $w.Write([byte]($(if ($sz -ge 256) { 0 } else { $sz })))
  $w.Write([byte]0); $w.Write([byte]0)
  $w.Write([UInt16]1); $w.Write([UInt16]32)
  $w.Write([UInt32]$len); $w.Write([UInt32]$offset)
  $offset += $len
}
foreach ($p in $pngs) { $w.Write($p) }
$w.Close()

if ($PngDir) {
  foreach ($sz in 192, 512) { [System.IO.File]::WriteAllBytes((Join-Path $PngDir "icon-$sz.png"), [JarvisIcon]::Png($sz)) }
}
