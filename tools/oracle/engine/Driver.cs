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
//   oracle.exe assign           Scansion.assignCode on one lexicon reading per
//                               line: word TAB taqti TAB languages (joined by
//                               '|') TAB modified (0 or 1); no database
//   oracle.exe words            each line on its own; every word's codes after
//                               lookup and guesswork (Scan up to the cross-word
//                               rules, which need two words)
//   oracle.exe guess            as words, against the empty lexicon in the
//                               database `empty`: every word is guessed
//   oracle.exe crossword        the cross-word rules alone, on given readings:
//                               one line per input line, words separated by
//                               TAB, each word|length|ids|codes (ids and codes
//                               joined by ','); Scan skips lookup for a word
//                               that already has codes; no database

using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using Aruuz.Models;

public static class Driver
{
    const string Oracle = "aruuz@058fcd6+driver@6";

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
        else if (mode == "crossword" || mode == "metre" || mode == "scan")
        {
            for (int i = 0; i < lines.Count; i++)
            {
                string text = lines[i];
                Func<string> body;
                if (mode == "crossword") body = () => CrossWord(text);
                else if (mode == "scan") body = () => ScanLine(text);
                else body = () => Metre(text);
                output.WriteLine(Run(i + 1, text, body));
            }
        }
        else if (mode == "assign" || mode == "words" || mode == "guess")
        {
            if (mode == "guess")
                Aruuz.Controllers.TaqtiController.connectionString =
                    Aruuz.Controllers.TaqtiController.connectionString.Replace("Database=test", "Database=empty");
            for (int i = 0; i < lines.Count; i++)
            {
                string text = lines[i];
                Func<string> body;
                if (mode == "assign") body = () => Assign(text);
                else body = () => WordCodes(text);
                output.WriteLine(Run(i + 1, text, body));
            }
        }
        else
        {
            Console.Error.WriteLine("usage: oracle.exe exact | fuzzy [errorParam] | poem | assign | words | guess | crossword | metre | scan");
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

    // One reading through assignCode, as findWord calls it (Scansion.cs:1741).
    static string Assign(string text)
    {
        string[] f = text.Split('\t');
        if (f.Length != 4) throw new ArgumentException("expected word, taqti, languages, modified");
        var w = new Words();
        w.word = f[0];
        w.taqti.Add(f[1]);
        if (f[2].Length > 0) w.language.AddRange(f[2].Split('|'));
        w.modified = f[3] == "1";
        return Str(new Scansion().assignCode(w));
    }

    // Every word's codes as Scan leaves them before the cross-word rules.
    // With one word on the line those rules do nothing.
    static string WordCodes(string text)
    {
        var scn = NewScansion(false, 2);
        scn.addLine(new Lines(text.Trim()));
        if (scn.numLines == 0) return "[]";
        scn.Scan(0);
        var parts = new List<string>();
        foreach (Words w in scn.lstLines[0].wordsList)
        {
            var ids = new List<string>();
            foreach (int id in w.id) ids.Add(id.ToString());
            parts.Add("{\"word\":" + Str(w.word) + ",\"codes\":" + StrList(w.code) + ",\"ids\":[" + string.Join(",", ids) + "]}");
        }
        return "[" + string.Join(",", parts) + "]";
    }

    // The cross-word rules (Scansion.cs:3749-4002) on readings given in the
    // input. Scan keeps a word's codes when it already has some (:3736), so
    // no lookup runs. Scan then calls findMeter; a fault there comes after
    // the rules and is ignored, a fault inside Scan is the rules' own.
    // A line of prefilled words: word|length|ids|codes, separated by tabs.
    static Lines CodedLine(string text)
    {
        var line = new Lines("");
        foreach (string field in text.Split('\t'))
        {
            string[] f = field.Split('|');
            if (f.Length != 4) throw new ArgumentException("expected word|length|ids|codes");
            var w = new Words();
            w.word = f[0];
            w.length = int.Parse(f[1]);
            if (f[2].Length > 0) foreach (string id in f[2].Split(',')) w.id.Add(int.Parse(id));
            if (f[3].Length == 0) throw new ArgumentException("a word needs at least one code");
            w.code.AddRange(f[3].Split(','));
            line.wordsList.Add(w);
        }
        return line;
    }

    static string CrossWord(string text)
    {
        var scn = NewScansion(false, 2);
        scn.addLine(CodedLine(text));
        try
        {
            scn.Scan(0);
        }
        catch (Exception e)
        {
            if (FirstLegacyFrame(e) == "Scan") throw;
        }
        var parts = new List<string>();
        foreach (Words w in scn.lstLines[0].wordsList)
            parts.Add("{\"word\":" + Str(w.word) + ",\"codes\":" + StrList(w.code) + ",\"graft\":" + StrList(w.taqtiWordGraft) + "}");
        return "[" + string.Join(",", parts) + "]";
    }

    // Every reading path findMeter returns for a prefilled line, in legacy
    // order: the code index chosen for each word (graft readings count after
    // the word's own codes), the codes, and the metre indices it fits.
    // Indices from 141 are the Hindi and zamzama machines.
    static string Metre(string text)
    {
        var scn = NewScansion(false, 2);
        scn.addLine(CodedLine(text));
        return Paths(scn);
    }

    // A raw line as the site takes it: Lines cleans it, Scan looks each word
    // up (dictionary, derivation, guesswork), runs the cross-word rules and
    // findMeter. Printed as for `metre`.
    static string ScanLine(string text)
    {
        var scn = NewScansion(false, 2);
        scn.addLine(new Lines(text.Trim()));
        if (scn.numLines == 0) return "[]";
        return Paths(scn);
    }

    static string Paths(Scansion scn)
    {
        var parts = new List<string>();
        foreach (scanPath p in scn.Scan(0))
        {
            var refs = new List<string>();
            var codes = new List<string>();
            // location[0] is the tree root.
            for (int i = 1; i < p.location.Count; i++)
            {
                refs.Add(p.location[i].codeRef.ToString());
                codes.Add(p.location[i].code);
            }
            var meters = new List<string>();
            foreach (int m in p.meters) meters.Add(m.ToString());
            parts.Add("{\"refs\":[" + string.Join(",", refs) + "],\"codes\":" + StrList(codes)
                + ",\"meters\":[" + string.Join(",", meters) + "]}");
        }
        return "[" + string.Join(",", parts) + "]";
    }

    // Name of the innermost legacy method on the exception's stack.
    static string FirstLegacyFrame(Exception e)
    {
        foreach (var frame in new System.Diagnostics.StackTrace(e).GetFrames() ?? new System.Diagnostics.StackFrame[0])
        {
            var m = frame.GetMethod();
            if (m != null && m.DeclaringType != null && m.DeclaringType.Namespace == "Aruuz.Models") return m.Name;
        }
        return null;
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
