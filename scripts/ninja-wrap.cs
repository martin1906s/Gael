// Gael: ninja wrapper that caps parallel C++ jobs (low-memory Windows machines).
// Calls ninja-real.exe next to it, adding "-j N" (env GAEL_NINJA_JOBS, default 3)
// unless the caller already passed -j or only asks for --version.
using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;

class NinjaWrap {
  static string Quote(string a) {
    if (a.Length > 0 && a.IndexOfAny(new[] { ' ', '\t', '"' }) < 0) return a;
    var sb = new StringBuilder("\"");
    int bs = 0;
    foreach (var c in a) {
      if (c == '\\') { bs++; continue; }
      if (c == '"') { sb.Append('\\', bs * 2 + 1); sb.Append('"'); bs = 0; continue; }
      sb.Append('\\', bs); bs = 0; sb.Append(c);
    }
    sb.Append('\\', bs * 2); sb.Append('"');
    return sb.ToString();
  }

  static int Main(string[] args) {
    var dir = Path.GetDirectoryName(System.Reflection.Assembly.GetExecutingAssembly().Location);
    var real = Path.Combine(dir, "ninja-real.exe");
    var list = args.ToList();
    bool hasJ = list.Any(a => a == "-j" || a.StartsWith("-j"));
    bool info = list.Any(a => a == "--version" || a == "-t");
    if (!hasJ && !info) {
      var jobs = Environment.GetEnvironmentVariable("GAEL_NINJA_JOBS");
      if (string.IsNullOrEmpty(jobs)) jobs = "3";
      list.Insert(0, jobs);
      list.Insert(0, "-j");
    }
    var psi = new ProcessStartInfo(real, string.Join(" ", list.Select(Quote))) { UseShellExecute = false };
    using (var p = Process.Start(psi)) { p.WaitForExit(); return p.ExitCode; }
  }
}
