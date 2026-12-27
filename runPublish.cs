#:property PublishAot=false
#:property JsonSerializerIsReflectionEnabledByDefault=true
// For the author of this repository: copies the last Record Walkthrough and Record Verification runs into what GitHub and the website show.
//   runPublish.bat [--force [ids]]      or   dotnet run runPublish.cs -- [--force [ids]]
// Verification/ gets one row per verified part (result, run and clip time, recording size); the website gif gets the walkthrough part
// named in runPublish.json (every website gif comes from the walkthrough). Every run records the live front page again, so bytes always differ: a part is taken only when its task, result or page
// text changed or its picture did (gif compare, runPublish.json). Otherwise its published files, times and sizes stay, and a run with
// nothing new writes nothing. --force takes all parts, or the ids named ("web" is the website gif). Nothing is committed or pushed.
// Needs ffmpeg and ffprobe.
using System.Diagnostics;
using System.Globalization;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

static string Here([CallerFilePath] string file = "") => Path.GetDirectoryName(file)!;
string repo = Here();
var config = JsonNode.Parse(File.ReadAllText(Path.Combine(repo, "runPublish.json")))!;
int samples = (int)config["gifCompare"]!["samples"]!;
double threshold = (double)config["gifCompare"]!["threshold"]!;
bool forceAll = args.Length == 1 && args[0] == "--force";
var forced = args.Length > 1 && args[0] == "--force" ? args[1..].ToHashSet() : new HashSet<string>();
if (args.Length > 0 && args[0] != "--force") return Stop($"unknown argument {args[0]}");
bool Forced(string id) => forceAll || forced.Contains(id);

string captures = Path.GetFullPath(Path.Combine(repo, (string)config["captures"]!));
string verify = Path.Combine(captures, "la-verify"), walk = Path.Combine(captures, "la-walkthrough");
string target = Path.Combine(repo, "Verification");
string stateFile = Path.Combine(target, "published.json");

// ---- everything is checked before anything is written ----
if (!File.Exists(Path.Combine(verify, "results.json"))) return Stop($"no verification run in {verify}");
var rows = JsonNode.Parse(File.ReadAllText(Path.Combine(verify, "results.json")))!.AsArray().Select(n => n!.AsObject()).ToList();
var bad = rows.Where(r => Text(r, "result") != "pass").Select(r => Text(r, "id")).ToList();
if (bad.Count > 0) return Stop("the verification has parts that did not pass: " + string.Join(", ", bad));
var parts = JsonNode.Parse(File.ReadAllText(Path.Combine(repo, "skills", "local-ai-learning", "verification.json")))!.AsArray();
// the Mac and Linux lessons need another computer: they are published when they were recorded, not required
var missing = parts.Where(p => (string?)p!["gpu"] is not ("mac" or "nvlinux")).Select(p => (string)p!["id"]!).Where(id => !rows.Any(r => Text(r, "id") == id)).ToList();
if (missing.Count > 0) return Stop("the verification was not run for: " + string.Join(", ", missing));
string part = (string)config["website"]!["part"]!;
if (!File.Exists(Path.Combine(walk, "results.json"))) return Stop($"no walkthrough in {walk}: press Record Walkthrough");
var web = JsonNode.Parse(File.ReadAllText(Path.Combine(walk, "results.json")))!.AsArray().Select(n => n!.AsObject()).FirstOrDefault(r => Text(r, "id") == part);
if (web is null || Text(web, "result") != "pass" || !Flag(web, "media") || !Flag(web, "clean")) return Stop($"the walkthrough has no passed and recorded part {part}");
var barInView = rows.Where(r => Flag(r, "media") && !Flag(r, "clean")).Select(r => Text(r, "id")).ToList();
if (barInView.Count > 0) return Stop("recorded with the launcher's bar in view (your folder path), record again: " + string.Join(", ", barInView));
string os = OperatingSystem.IsWindows() ? "win64" : OperatingSystem.IsMacOS() ? "osxarm64" : "linux64";
var leaks = Directory.GetFiles(verify, "*.md", SearchOption.AllDirectories).Where(f => Regex.IsMatch(File.ReadAllText(f), @"\b[A-Za-z]:\\|/Users/|/home/")).ToList();
if (leaks.Count > 0) return Stop("a local path is written in: " + string.Join(", ", leaks));

// ---- which parts are new ----
var published = File.Exists(stateFile)
    ? JsonNode.Parse(File.ReadAllText(stateFile))!.AsArray().Select(n => n!.AsObject()).ToDictionary(r => Text(r, "id"))
    : new Dictionary<string, JsonObject>();
var merged = new List<JsonObject>();
var taken = new List<JsonObject>();
foreach (var row in rows)
{
    string id = Text(row, "id");
    published.TryGetValue(id, out var old);
    if (old is not null && !Forced(id) && SameRow(old, row)) { merged.Add(old); continue; }
    var copy = row.DeepClone().AsObject();
    if (Flag(row, "media"))
    {
        copy["gifBytes"] = new FileInfo(Media(verify, id, "gif")).Length;
        copy["mp4Bytes"] = new FileInfo(Media(verify, id, "mp4")).Length;
    }
    merged.Add(copy);
    taken.Add(copy);
}
var gone = published.Keys.Except(rows.Select(r => Text(r, "id"))).ToList();

var written = new List<string>();
if (taken.Count > 0 || gone.Count > 0)
{
    Directory.CreateDirectory(Path.Combine(target, os, "media"));
    foreach (var row in taken)
    {
        string id = Text(row, "id");
        if (published.TryGetValue(id, out var old) && Text(old, "page") != Text(row, "page")) File.Delete(Path.Combine(target, os, Text(old, "page")));
        File.Copy(Path.Combine(verify, os, Text(row, "page")), Path.Combine(target, os, Text(row, "page")), true);
        if (Flag(row, "media")) foreach (string kind in new[] { "gif", "mp4" }) File.Copy(Media(verify, id, kind), Media(target, id, kind), true);
    }
    // whatever no row links any more goes: pages and recordings of parts that were removed or renamed
    var keep = merged.SelectMany(r => new[] { Path.Combine(target, os, Text(r, "page")) }
        .Concat(Flag(r, "media") ? new[] { Media(target, Text(r, "id"), "gif"), Media(target, Text(r, "id"), "mp4") } : Array.Empty<string>()))
        .Append(Path.Combine(target, os, "README.md")).Append(Path.Combine(target, os, "timings.json")).Select(Path.GetFullPath).ToHashSet(StringComparer.OrdinalIgnoreCase);
    foreach (string file in Directory.GetFiles(Path.Combine(target, os), "*", SearchOption.AllDirectories))
        if (!keep.Contains(Path.GetFullPath(file))) File.Delete(file);
}
WriteIfChanged(Path.Combine(target, "README.md"), Index());
Directory.CreateDirectory(target);
WriteIfChanged(stateFile, new JsonArray(merged.Select(r => (JsonNode)r.DeepClone()).ToArray()).ToJsonString(new JsonSerializerOptions { WriteIndented = true }).Replace("\r\n", "\n") + "\n");

// ---- the website gif ----
string asset = Path.Combine(repo, (string)config["website"]!["gif"]!), fresh = Media(walk, part, "gif");
bool newGif = !File.Exists(asset) || Forced("web") || !Alike(asset, fresh);
if (newGif) { File.Copy(fresh, asset, true); written.Add(asset); }

// ---- the words on the website and in the README: from what is published, so they change only with it ----
var gif = File.ReadAllBytes(asset);
int width = gif[6] | gif[7] << 8, height = gif[8] | gif[9] << 8;
string caption = $"{config["website"]!["caption"]} ({Seconds(asset)} s, {Mb(gif.Length)})";
string alt = (string)config["website"]!["alt"]!;
string date = merged.Max(r => Text(r, "date"))!;
string summary = $"{merged.Count} scenarios, all passed on {date}, run and recorded by the skill itself: the run {Clock(Total("seconds"))}, the clips {Clock(Total("clip"))} " +
    $"(GIF {Mb(Total("gifBytes"))}, MP4 {Mb(Total("mp4Bytes"))}).";
string gifPath = Regex.Escape((string)config["website"]!["gif"]!);
Rewrite(Path.Combine(repo, "index.html"),
    (@"(<h3>The steps</h3>\s*<p class=""note"">)[^\n]*?(</p>)", m => m.Groups[1].Value + caption + m.Groups[2].Value),
    ($@"(src=""{gifPath}"" width="")\d+("" height="")\d+("" alt="")[^""]*", m => m.Groups[1].Value + width + m.Groups[2].Value + height + m.Groups[3].Value + alt),
    ($@"(src=""{gifPath}""[^\n]*</p>\s*<p class=""note"">)[^\n]*?(</p>)", m => $"{m.Groups[1].Value}Every step is recorded in the <a href=\"{config["indexUrl"]}\">verification index</a>: {summary}{m.Groups[2].Value}"),
    (@"(<p><strong>Verification index:</strong> <a [^>]*>Verification/README\.md</a>)[^\n]*?(</p>)", m => $"{m.Groups[1].Value} lists {summary}{m.Groups[2].Value}"));
Rewrite(Path.Combine(repo, "README.md"),
    (@"(?m)^(> \*\*Verification index:\*\* \[Verification/README\.md\]\([^)]*\))[^\n]*$", m => $"{m.Groups[1].Value} lists {summary}"),
    ($@"(!\[)[^\]]*(\]\({gifPath}\)\n\n)[^\n]*", m => m.Groups[1].Value + alt + m.Groups[2].Value + caption));

Console.WriteLine(written.Count == 0
    ? "nothing new: the published recordings, pages, times and sizes stay as they are"
    : $"verification parts taken: {(taken.Count == 0 ? "none" : string.Join(", ", taken.Select(r => Text(r, "id"))))}; website gif: {(newGif ? "new" : "unchanged")}\n" +
      $"{written.Count} text file(s) or gif written. Look at the recordings and `git diff` before you commit.");
return 0;

// ------------------------------------------------------------------------------------------------------------------------------------
int Stop(string why) { Console.Error.WriteLine("nothing was changed: " + why); return 1; }
static string Text(JsonObject r, string key) => r[key]?.ToString() ?? "";
static bool Flag(JsonObject r, string key) => r[key]?.GetValueKind() == JsonValueKind.True;
string Media(string root, string id, string kind) => Path.Combine(root, os, "media", $"{id}.{kind}");
long Total(string key) => merged.Sum(r => r[key] is null ? 0L : long.Parse(r[key]!.ToString(), CultureInfo.InvariantCulture));
static string Clock(long t) => $"{t / 60} min {t % 60} s";
static string Mb(long bytes) => bytes >= 1_000_000 ? (bytes / 1e6).ToString("0.0", CultureInfo.InvariantCulture) + " MB" : (bytes / 1000) + " KB";
static string Lf(string path) => File.ReadAllText(path).Replace("\r\n", "\n");

// written only when the text differs; a file that has Windows line endings keeps them
void WriteIfChanged(string path, string text)
{
    bool exists = File.Exists(path);
    if (exists && Lf(path) == text) return;
    File.WriteAllText(path, exists && File.ReadAllText(path).Contains("\r\n") ? text.Replace("\n", "\r\n") : text);
    written.Add(path);
}

void Rewrite(string path, params (string Pattern, MatchEvaluator Into)[] changes)
{
    string text = Lf(path);
    foreach (var (pattern, into) in changes)
    {
        if (!Regex.IsMatch(text, pattern)) Console.WriteLine($"warning: {Path.GetFileName(path)} has no place matching {pattern}");
        text = Regex.Replace(text, pattern, into);
    }
    WriteIfChanged(path, text);
}

// the same part as published: same task, result, page text (but the date) and picture
bool SameRow(JsonObject old, JsonObject now)
{
    foreach (string key in new[] { "title", "task", "page", "result", "note", "media" })
        if (Text(old, key) != Text(now, key)) return false;
    static string Page(string path) => Regex.Replace(Lf(path), @"\d{4}-\d\d-\d\d", "");
    string was = Path.Combine(target, os, Text(old, "page")), next = Path.Combine(verify, os, Text(now, "page"));
    if (!File.Exists(was) || Page(was) != Page(next)) return false;
    if (!Flag(now, "media")) return true;
    string id = Text(now, "id");
    return File.Exists(Media(target, id, "gif")) && File.Exists(Media(target, id, "mp4")) && Alike(Media(target, id, "gif"), Media(verify, id, "gif"));
}

static byte[] Output(string file, params string[] arguments)
{
    var info = new ProcessStartInfo(file) { RedirectStandardOutput = true };
    foreach (string a in arguments) info.ArgumentList.Add(a);
    using var p = Process.Start(info)!;
    var bytes = new MemoryStream();
    p.StandardOutput.BaseStream.CopyTo(bytes);
    p.WaitForExit();
    if (p.ExitCode != 0) throw new InvalidOperationException($"{file} failed on {arguments[^1]}");
    return bytes.ToArray();
}

static string Seconds(string path) => Math.Round(double.Parse(Encoding.ASCII.GetString(Output("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path)).Trim(), CultureInfo.InvariantCulture))
    .ToString(CultureInfo.InvariantCulture);

// gif compare: the rule of runPublish.json
bool Alike(string a, string b)
{
    static (int, int) Size(string p) { var d = File.ReadAllBytes(p); return (d[6] | d[7] << 8, d[8] | d[9] << 8); }
    if (Size(a) != Size(b)) return false;
    const int frame = 96 * 54;
    byte[] Frames(string p) => Output("ffmpeg", "-v", "error", "-i", p, "-vf", "scale=96:54:flags=area,format=gray", "-fps_mode", "passthrough", "-f", "rawvideo", "-");
    byte[] x = Frames(a), y = Frames(b);
    int nx = x.Length / frame, ny = y.Length / frame, k = Math.Min(samples, Math.Min(nx, ny));
    if (k < 1) return false;
    double sum = 0;
    for (int i = 0; i < k; i++)
    {
        int ix = k == 1 ? 0 : i * (nx - 1) / (k - 1), iy = k == 1 ? 0 : i * (ny - 1) / (k - 1);
        long d = 0;
        for (int j = 0; j < frame; j++) d += Math.Abs(x[ix * frame + j] - y[iy * frame + j]);
        sum += (double)d / frame;
    }
    return sum / k < threshold;
}

// Verification/README.md, in the layout walkthrough.mjs writes, with the recording sizes
string Index()
{
    static string Cell(string t) => Regex.Replace(t.Replace('|', '/'), @"\s+", " ");
    string Unit(JsonObject r, string key) => r[key] is null ? "" : $"{r[key]} s";
    var lines = new List<string>
    {
        "# Verification: Local AI Learning", "",
        $"Run by the skill itself in the session's browser, starting from a clean state: {merged.Count} passed, 0 failed, 0 skipped.", "",
        $"The launcher's own verification reports are at <{config["launcherReports"]}>.", "",
        "## Scenarios", "",
        $"Total: the run {Clock(Total("seconds"))}, the clips {Clock(Total("clip"))}, recordings GIF {Mb(Total("gifBytes"))} and MP4 {Mb(Total("mp4Bytes"))}.", "",
        "| # | Task | Document | Media | Result | Run | Clip | GIF | MP4 | Date |",
        "|---|------|----------|-------|--------|-----|------|-----|-----|------|",
    };
    foreach (var r in merged)
    {
        string id = Text(r, "id"), note = Text(r, "note");
        lines.Add($"| {id} | {Cell(Text(r, "task"))} | [{id} {os}]({os}/{Text(r, "page")}) | {(Flag(r, "media") ? $"[media](#media-{id.ToLowerInvariant()})" : "")} | " +
            $"{os}: {Text(r, "result")}{(note == "" ? "" : $" ({Cell(note)})")} | {Unit(r, "seconds")} | {Unit(r, "clip")} | " +
            $"{(r["gifBytes"] is null ? "" : Mb(long.Parse(r["gifBytes"]!.ToString())))} | {(r["mp4Bytes"] is null ? "" : Mb(long.Parse(r["mp4Bytes"]!.ToString())))} | {os}: {Text(r, "date")} |");
    }
    lines.AddRange(new[] { "", "## Media", "" });
    foreach (var r in merged.Where(r => Flag(r, "media")))
        lines.AddRange(new[] { $"### Media {Text(r, "id")}", "", "| OS | Links |", "|----|-------|", $"| **{os}** | [page]({os}/media/{Text(r, "id")}.gif) / [mp4]({os}/media/{Text(r, "id")}.mp4) |", "" });
    return string.Join("\n", lines);
}
