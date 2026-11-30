using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Xml.Linq;

internal static class Rasterize
{
    private static readonly CultureInfo Invariant = CultureInfo.InvariantCulture;
    private static double Number(string value) { return double.Parse(value, Invariant); }
    private static string Attr(XElement element, string name) { return element.Attribute(name).Value; }
    private static double Number(XElement element, string name) { return Number(Attr(element, name)); }
    private static Color ColorValue(string value) { return (Color)ColorConverter.ConvertFromString(value); }
    private static Point PointAt(XElement element, string x, string y)
    {
        return new Point(Number(element, x), Number(element, y));
    }

    private static Brush Paint(string value, IDictionary<string, Brush> gradients)
    {
        if (value == "none") return null;
        if (value.StartsWith("url(#", StringComparison.Ordinal))
            return gradients[value.Substring(5, value.Length - 6)];
        return new SolidColorBrush(ColorValue(value));
    }

    private static Rect Rectangle(XElement element)
    {
        return new Rect(PointAt(element, "x", "y"),
            new Size(Number(element, "width"), Number(element, "height")));
    }

    private static void Draw(IEnumerable<XElement> elements, DrawingContext context,
        IDictionary<string, Brush> gradients, IDictionary<string, Rect> clips)
    {
        foreach (XElement element in elements)
        {
            switch (element.Name.LocalName)
            {
                case "defs":
                    break;
                case "g":
                    XAttribute clip = element.Attribute("clip-path");
                    if (clip != null)
                        context.PushClip(new RectangleGeometry(clips[clip.Value.Substring(5, clip.Value.Length - 6)]));
                    Matrix transform = Matrix.Identity;
                    foreach (Match instruction in Regex.Matches((string)element.Attribute("transform") ?? "", @"(translate|scale)\(([^)]+)\)"))
                    {
                        double[] values = instruction.Groups[2].Value.Split(' ').Select(Number).ToArray();
                        if (instruction.Groups[1].Value == "translate") transform.TranslatePrepend(values[0], values[1]);
                        else transform.ScalePrepend(values[0], values[0]);
                    }
                    context.PushTransform(new MatrixTransform(transform));
                    Draw(element.Elements(), context, gradients, clips);
                    context.Pop();
                    if (clip != null) context.Pop();
                    break;
                case "path":
                    Brush stroke = Paint(Attr(element, "stroke"), gradients);
                    Pen pen = stroke == null ? null : new Pen(stroke, Number(element, "stroke-width"))
                    {
                        StartLineCap = PenLineCap.Round,
                        EndLineCap = PenLineCap.Round,
                        LineJoin = PenLineJoin.Round
                    };
                    context.DrawGeometry(Paint(Attr(element, "fill"), gradients), pen, Geometry.Parse("F1 " + Attr(element, "d")));
                    break;
                case "rect":
                    context.DrawRectangle(Paint(Attr(element, "fill"), gradients), null, Rectangle(element));
                    break;
                case "text":
                    FormattedText label = new FormattedText(element.Value, Invariant, FlowDirection.LeftToRight,
                        new Typeface(Attr(element, "font-family")), Number(element, "font-size"),
                        Paint(Attr(element, "fill"), gradients));
                    context.DrawText(label, new Point(Number(element, "x"), Number(element, "y") - label.Baseline));
                    break;
                default:
                    throw new InvalidDataException("Unsupported SVG element: " + element.Name);
            }
        }
    }

    private static RenderTargetBitmap Bitmap(int width, int height, DrawingVisual drawing)
    {
        RenderTargetBitmap result = new RenderTargetBitmap(width, height, 96, 96, PixelFormats.Pbgra32);
        result.Render(drawing);
        return result;
    }

    private static void Render(string input, string output)
    {
        XElement root = XDocument.Load(input).Root;
        XNamespace svg = root.Name.Namespace;
        Dictionary<string, Brush> gradients = new Dictionary<string, Brush>();
        Dictionary<string, Rect> clips = new Dictionary<string, Rect>();
        foreach (XElement element in root.Elements(svg + "defs").Elements())
        {
            if (element.Name == svg + "clipPath")
            {
                clips.Add(Attr(element, "id"), Rectangle(element.Elements(svg + "rect").Single()));
                continue;
            }
            LinearGradientBrush brush = new LinearGradientBrush
            {
                StartPoint = PointAt(element, "x1", "y1"),
                EndPoint = PointAt(element, "x2", "y2")
            };
            foreach (XElement stop in element.Elements())
                brush.GradientStops.Add(new GradientStop(ColorValue(Attr(stop, "stop-color")), Number(stop, "offset")));
            gradients.Add(Attr(element, "id"), brush);
        }

        double[] view = Attr(root, "viewBox").Split(' ').Select(Number).ToArray();
        int width = int.Parse(Attr(root, "width"), Invariant);
        int height = int.Parse(Attr(root, "height"), Invariant);
        double scale = 2 * width / view[2];
        if (scale != 2 * height / view[3]) throw new InvalidDataException("SVG aspect ratio mismatch");

        DrawingVisual vector = new DrawingVisual();
        using (DrawingContext context = vector.RenderOpen())
        {
            context.PushTransform(new MatrixTransform(scale, 0, 0, scale, -view[0] * scale, -view[1] * scale));
            Draw(root.Elements(), context, gradients, clips);
            context.Pop();
        }

        RenderTargetBitmap large = Bitmap(2 * width, 2 * height, vector);
        DrawingVisual sampled = new DrawingVisual();
        RenderOptions.SetBitmapScalingMode(sampled, BitmapScalingMode.Fant);
        using (DrawingContext context = sampled.RenderOpen())
            context.DrawImage(large, new Rect(0, 0, width, height));

        PngBitmapEncoder encoder = new PngBitmapEncoder();
        encoder.Frames.Add(BitmapFrame.Create(Bitmap(width, height, sampled)));
        using (FileStream file = File.Open(output, FileMode.CreateNew)) encoder.Save(file);
    }

    [STAThread]
    private static void Main(string[] args)
    {
        CultureInfo.CurrentCulture = Invariant;
        string directory = args[0];
        foreach (string path in Directory.GetFiles(Path.Combine(directory, "sprite-svg"), "*.svg"))
            Render(path, Path.Combine(directory, "sprites", Path.GetFileNameWithoutExtension(path) + ".png"));
        foreach (string path in Directory.GetFiles(Path.Combine(directory, "proof-svg"), "*.svg"))
            Render(path, Path.Combine(directory, Path.GetFileNameWithoutExtension(path) + ".png"));
    }
}
