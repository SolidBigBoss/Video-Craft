using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Collections.Generic;
using System.Globalization;
using System.IO;

public static class RubberHoseRasterizer
{
    public static void Main(string[] args) { Render(args[0], args[1]); }

    private static float N(string[] parts, int index)
    {
        return float.Parse(parts[index], CultureInfo.InvariantCulture);
    }

    private static Color C(string[] parts, int index)
    {
        return ColorTranslator.FromHtml(parts[index]);
    }

    public static void Render(string input, string output)
    {
        var states = new Stack<GraphicsState>();
        using (var bitmap = new Bitmap(1080, 1920, PixelFormat.Format24bppRgb))
        using (var graphics = Graphics.FromImage(bitmap))
        using (var path = new GraphicsPath(FillMode.Winding))
        {
            graphics.SmoothingMode = SmoothingMode.AntiAlias;
            int frame = 0;
            PointF pen = PointF.Empty;
            foreach (string line in File.ReadLines(input))
            {
                string[] p = line.Split(' ');
                switch (p[0])
                {
                    case "frame":
                        bitmap.Save(Path.Combine(output, String.Format("{0:D6}.png", frame++)), ImageFormat.Png);
                        break;
                    case "save": states.Push(graphics.Save()); break;
                    case "restore": graphics.Restore(states.Pop()); break;
                    case "translate": graphics.TranslateTransform(N(p, 1), N(p, 2)); break;
                    case "scale": graphics.ScaleTransform(N(p, 1), N(p, 2)); break;
                    case "rotate": graphics.RotateTransform(N(p, 1) * 180f / (float)Math.PI); break;
                    case "beginPath": path.Reset(); path.FillMode = FillMode.Winding; break;
                    case "closePath": path.CloseFigure(); break;
                    case "moveTo": path.StartFigure(); pen = new PointF(N(p, 1), N(p, 2)); break;
                    case "lineTo":
                        var next = new PointF(N(p, 1), N(p, 2));
                        path.AddLine(pen, next);
                        pen = next;
                        break;
                    case "bezierCurveTo":
                        path.AddBezier(pen, new PointF(N(p, 1), N(p, 2)), new PointF(N(p, 3), N(p, 4)),
                            new PointF(N(p, 5), N(p, 6)));
                        pen = path.GetLastPoint();
                        break;
                    case "ellipse":
                        using (var oval = new GraphicsPath())
                        using (var matrix = new Matrix())
                        {
                            oval.AddEllipse(-N(p, 3), -N(p, 4), N(p, 3) * 2, N(p, 4) * 2);
                            matrix.Translate(N(p, 1), N(p, 2));
                            matrix.Rotate(N(p, 5) * 180f / (float)Math.PI);
                            oval.Transform(matrix);
                            path.AddPath(oval, false);
                        }
                        break;
                    case "fill":
                        using (var brush = new SolidBrush(C(p, 1))) graphics.FillPath(brush, path);
                        break;
                    case "stroke":
                        using (var stroke = new Pen(C(p, 1), N(p, 2)))
                        {
                            if (p[3] == "round") stroke.StartCap = stroke.EndCap = LineCap.Round;
                            stroke.LineJoin = LineJoin.Round;
                            graphics.DrawPath(stroke, path);
                        }
                        break;
                    case "gradient":
                        using (var gradient = new LinearGradientBrush(
                            new PointF(N(p, 5), N(p, 6)), new PointF(N(p, 7), N(p, 8)), C(p, 10), C(p, p.Length - 1)))
                        {
                            var stops = new ColorBlend((p.Length - 9) / 2);
                            for (int i = 0; i < stops.Positions.Length; i++)
                            {
                                stops.Positions[i] = N(p, 9 + i * 2);
                                stops.Colors[i] = C(p, 10 + i * 2);
                            }
                            gradient.InterpolationColors = stops;
                            graphics.FillRectangle(gradient, N(p, 1), N(p, 2), N(p, 3), N(p, 4));
                        }
                        break;
                    default: throw new InvalidDataException("Unsupported drawing command");
                }
            }
        }
    }
}
