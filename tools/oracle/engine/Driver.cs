// SPDX-License-Identifier: GPL-2.0-only
// Console driver for the legacy oracle (WP-ORC-01, ADR-010).
//
// Reads verse lines (UTF-8, one per input line) from standard input and
// writes one JSON object per input line to standard output. It calls the
// legacy Scansion class exactly as the 2015 web controllers did; it adds no
// prosody logic of its own.
//
//   oracle.exe exact            each line on its own, fixed metres
//                               (as TaqtiController: fuzzy off, free verse off)
//   oracle.exe fuzzy [N]        each line on its own, islah
//                               (as CreateController.Result2; N = errorParam,
//                               default 4, which Result2 uses below four lines)
//   oracle.exe poem             all lines together, fixed metres; one object

using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using Aruuz.Models;

public static class Driver
{
    const string Oracle = "aruuz@058fcd6+driver@2";

    public static int Main(string[] args)
    {
        var utf8 = new UTF8Encoding(false);
        var input = new StreamReader(Console.OpenStandardInput(), utf8);
        var output = new StreamWriter(Console.OpenStandardOutput(), utf8);
        output.NewLine = "\n";
        string mode = args.Length > 0 ? args[0] : "exact";
        int errorParam = args.Length > 1 ? int.Parse(args[1]) : 4;

        var lines = new List<string>();
        string l;
        while ((l = input.ReadLine()) != null) lines.Add(l);

        if (mode == "poem")
        {
            output.WriteLine(Run(0, string.Join("\n", lines), () => ScanPoem(lines)));
        }
        else if (mode == "exact" || mode == "fuzzy")
        {
            for (int i = 0; i < lines.Count; i++)
            {
                string text = lines[i];
                Func<string> body;
                if (mode == "exact") body = () => Exact(new List<string> { text });
                else body = () => Fuzzy(text, errorParam);
                output.WriteLine(Run(i + 1, text, body));
            }
        }
        else
        {
            Console.Error.WriteLine("usage: oracle.exe exact | fuzzy [errorParam] | poem");
            return 2;
        }
        output.Flush();
        return 0;
    }

    static string Run(int n, string text, Func<string> body)
    {
        var sb = new StringBuilder();
        sb.Append("{\"n\":").Append(n).Append(",\"text\":").Append(Str(text));
        try
        {
            string results = body();
            sb.Append(",\"results\":").Append(results);
        }
        catch (Exception e)
        {
            sb.Append(",\"error\":").Append(Str(e.GetType().Name + ": " + e.Message));
        }
        sb.Append(",\"oracle\":").Append(Str(Oracle)).Append("}");
        return sb.ToString();
    }

    static Scansion NewScansion(bool fuzzy, int errorParam)
    {
        var scn = new Scansion();
        scn.fuzzy = fuzzy;
        scn.freeVerse = false;
        scn.isChecked = false;
        scn.errorParam = errorParam;
        scn.meter = new List<int>();
        return scn;
    }

    static string ScanPoem(List<string> lines)
    {
        return Exact(lines);
    }

    static string Exact(List<string> lines)
    {
        var scn = NewScansion(false, 2);
        foreach (var line in lines)
            if (!string.IsNullOrWhiteSpace(line)) scn.addLine(new Lines(line.Trim()));
        if (scn.numLines == 0) return "[]";
        var parts = new List<string>();
        foreach (scanOutput so in scn.scanLines())
        {
            var sb = new StringBuilder("{");
            sb.Append("\"line\":").Append(Str(so.originalLine));
            sb.Append(",\"meter\":").Append(Str(so.meterName));
            sb.Append(",\"feet\":").Append(Str(so.feet));
            sb.Append(",\"words\":[");
            int count = so.words == null ? 0 : so.words.Count;
            for (int i = 0; i < count; i++)
            {
                if (i > 0) sb.Append(",");
                sb.Append("{\"word\":").Append(Str(so.words[i].word));
                sb.Append(",\"code\":").Append(Str(At(so.wordTaqti, i)));
                sb.Append(",\"muarrab\":").Append(Str(At(so.wordMuarrab, i))).Append("}");
            }
            sb.Append("],\"feetList\":[");
            int fc = so.feetList == null ? 0 : so.feetList.Count;
            for (int i = 0; i < fc; i++)
            {
                if (i > 0) sb.Append(",");
                var f = so.feetList[i];
                sb.Append("{\"foot\":").Append(Str(f.foot)).Append(",\"code\":").Append(Str(f.code))
                  .Append(",\"words\":").Append(Str(f.words)).Append("}");
            }
            sb.Append("]}");
            parts.Add(sb.ToString());
        }
        return "[" + string.Join(",", parts) + "]";
    }

    static string Fuzzy(string text, int errorParam)
    {
        if (string.IsNullOrWhiteSpace(text)) return "[]";
        var scn = NewScansion(true, errorParam);
        scn.addLine(new Lines(text.Trim()));
        var parts = new List<string>();
        foreach (scanOutputFuzzy so in scn.scanLinesFuzzy())
        {
            var sb = new StringBuilder("{");
            sb.Append("\"meter\":").Append(Str(so.meterName));
            sb.Append(",\"score\":").Append(so.score);
            sb.Append(",\"feet\":").Append(Str(so.feet));
            sb.Append(",\"words\":[");
            int count = so.words == null ? 0 : so.words.Count;
            for (int i = 0; i < count; i++)
            {
                if (i > 0) sb.Append(",");
                sb.Append("{\"word\":").Append(Str(so.words[i].word));
                sb.Append(",\"code\":").Append(Str(At(so.wordTaqti, i)));
                sb.Append(",\"original\":").Append(Str(At(so.orignalTaqti, i)));
                sb.Append(",\"error\":").Append(so.error != null && i < so.error.Count && so.error[i] ? "true" : "false");
                sb.Append("}");
            }
            sb.Append("],\"meterSyllables\":").Append(StrList(so.meterSyllables));
            sb.Append(",\"codeSyllables\":").Append(StrList(so.codeSyllables));
            sb.Append("}");
            parts.Add(sb.ToString());
        }
        return "[" + string.Join(",", parts) + "]";
    }

    static string At(List<string> list, int i)
    {
        return list != null && i < list.Count ? list[i] : null;
    }

    static string StrList(List<string> list)
    {
        if (list == null) return "[]";
        var parts = new List<string>();
        foreach (var s in list) parts.Add(Str(s));
        return "[" + string.Join(",", parts) + "]";
    }

    // JSON string; non-ASCII text is written as UTF-8, not escaped.
    static string Str(string s)
    {
        if (s == null) return "null";
        var sb = new StringBuilder("\"");
        foreach (char c in s)
        {
            switch (c)
            {
                case '"': sb.Append("\\\""); break;
                case '\\': sb.Append("\\\\"); break;
                case '\n': sb.Append("\\n"); break;
                case '\r': sb.Append("\\r"); break;
                case '\t': sb.Append("\\t"); break;
                default:
                    if (c < 0x20) sb.Append("\\u").Append(((int)c).ToString("x4"));
                    else sb.Append(c);
                    break;
            }
        }
        return sb.Append("\"").ToString();
    }
}
