using System;
using System.Diagnostics;
using System.IO;
using System.Text;

namespace AlgBooksLauncher
{
    internal static class Program
    {
        private static int Main()
        {
            Console.OutputEncoding = Encoding.UTF8;
            Console.Title = "ALG-BOOKS";

            string exeDir = AppDomain.CurrentDomain.BaseDirectory;
            if (string.IsNullOrEmpty(exeDir))
            {
                exeDir = Directory.GetCurrentDirectory();
            }
            exeDir = Path.GetFullPath(exeDir);

            Log("===========================================");
            Log("  ALG-BOOKS - نظام إدارة المكتبة");
            Log("  Eng. Wael Elgammal  |  01222355769");
            Log("===========================================");
            Log("مجلد التشغيل: " + exeDir);

            LoadDotEnv(Path.Combine(exeDir, ".env"));

            string port = GetEnv("PORT", "3000");
            string hostname = GetEnv("HOSTNAME", "127.0.0.1");
            SetEnvIfMissing("PORT", port);
            SetEnvIfMissing("HOSTNAME", hostname);
            SetEnvIfMissing("NODE_ENV", "production");

            string databaseUrl = Environment.GetEnvironmentVariable("DATABASE_URL");
            if (string.IsNullOrEmpty(databaseUrl))
            {
                Warn("DATABASE_URL غير مضبوط.");
                Warn("عيّن اتصال PostgreSQL في ملف .env بجوار البرنامج.");
                Warn("مثال: DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/algbooks");
                Warn("سيحاول البرنامج الإقلاع على أي حال...");
                Console.WriteLine();
            }

            string serverJs = FindServerJs(exeDir);
            if (serverJs == null)
            {
                Error("لم يتم العثور على server.js داخل حزمة التشغيل.");
                Error("تأكد من وجود مجلد server أو standalone بجوار الملف التنفيذي.");
                WaitForExit();
                return 1;
            }
            Log("ملف الخادم: " + serverJs);

            string nodeExe = FindNodeExe(exeDir);
            if (nodeExe == null)
            {
                Error("لم يتم العثور على Node.js.");
                Error("ضع node.exe بجوار البرنامج أو داخل مجلد node، أو ثبّت Node.js على الجهاز.");
                WaitForExit();
                return 1;
            }
            Log("Node: " + nodeExe);

            string serverDir = Path.GetDirectoryName(serverJs);
            string url = "http://localhost:" + port;
            Log("الرابط: " + url);

            // Optional first-run DB initialization (applies bundled schema when DB is empty).
            string initScript = Path.Combine(serverDir, "init-db.mjs");
            if (File.Exists(initScript))
            {
                Log("فحص/تهيئة قاعدة البيانات...");
                RunInitDb(nodeExe, initScript, serverDir);
            }

            Log("");
            Log("جارٍ تشغيل الخادم... (أغلق هذه النافذة لإيقاف البرنامج)");
            Log("");

            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = nodeExe;
            psi.Arguments = Quote(serverJs);
            psi.WorkingDirectory = serverDir;
            psi.UseShellExecute = false;
            psi.RedirectStandardOutput = true;
            psi.RedirectStandardError = true;
            psi.CreateNoWindow = false;

            // Environment variables were set on the current process (including values loaded from .env).
            // With UseShellExecute=false the child process inherits the parent environment by default,
            // so no explicit copying is required.

            Process proc = new Process();
            proc.StartInfo = psi;
            proc.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e)
            {
                if (e.Data != null) Console.WriteLine(e.Data);
            };
            proc.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e)
            {
                if (e.Data != null) Console.Error.WriteLine(e.Data);
            };

            try
            {
                proc.Start();
            }
            catch (Exception ex)
            {
                Error("فشل تشغيل Node.js: " + ex.Message);
                WaitForExit();
                return 1;
            }

            proc.BeginOutputReadLine();
            proc.BeginErrorReadLine();

            // Open browser after a short delay so the server has time to bind.
            System.Threading.Thread.Sleep(2000);
            TryOpenBrowser(url);

            proc.WaitForExit();
            int code = proc.ExitCode;
            if (code != 0)
            {
                Error("توقف الخادم بكود خروج: " + code.ToString());
                WaitForExit();
            }
            return code;
        }

        private static void RunInitDb(string nodeExe, string scriptPath, string workingDir)
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = nodeExe;
                psi.Arguments = Quote(scriptPath);
                psi.WorkingDirectory = workingDir;
                psi.UseShellExecute = false;
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;
                psi.CreateNoWindow = false;

                Process proc = new Process();
                proc.StartInfo = psi;
                proc.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e)
                {
                    if (e.Data != null) Console.WriteLine(e.Data);
                };
                proc.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e)
                {
                    if (e.Data != null) Console.Error.WriteLine(e.Data);
                };
                proc.Start();
                proc.BeginOutputReadLine();
                proc.BeginErrorReadLine();
                proc.WaitForExit();
                if (proc.ExitCode != 0)
                {
                    Warn("تهيئة قاعدة البيانات انتهت بكود " + proc.ExitCode.ToString() + " (سيستمر التشغيل).");
                }
            }
            catch (Exception ex)
            {
                Warn("تعذر تشغيل تهيئة قاعدة البيانات: " + ex.Message);
            }
        }

        private static void LoadDotEnv(string path)
        {
            if (!File.Exists(path)) return;
            Log("تحميل الإعدادات من: " + path);
            string[] lines = File.ReadAllLines(path, Encoding.UTF8);
            for (int i = 0; i < lines.Length; i++)
            {
                string line = lines[i].Trim();
                if (line.Length == 0) continue;
                if (line.StartsWith("#")) continue;
                int eq = line.IndexOf('=');
                if (eq <= 0) continue;
                string key = line.Substring(0, eq).Trim();
                string value = line.Substring(eq + 1).Trim();
                if (value.Length >= 2)
                {
                    if ((value[0] == '"' && value[value.Length - 1] == '"') ||
                        (value[0] == '\'' && value[value.Length - 1] == '\''))
                    {
                        value = value.Substring(1, value.Length - 2);
                    }
                }
                if (key.Length > 0)
                {
                    string existing = Environment.GetEnvironmentVariable(key);
                    if (string.IsNullOrEmpty(existing))
                    {
                        Environment.SetEnvironmentVariable(key, value);
                    }
                }
            }
        }

        private static string GetEnv(string name, string fallback)
        {
            string v = Environment.GetEnvironmentVariable(name);
            if (string.IsNullOrEmpty(v)) return fallback;
            return v;
        }

        private static void SetEnvIfMissing(string name, string value)
        {
            string v = Environment.GetEnvironmentVariable(name);
            if (string.IsNullOrEmpty(v))
            {
                Environment.SetEnvironmentVariable(name, value);
            }
        }

        private static string FindServerJs(string exeDir)
        {
            string[] candidates = new string[]
            {
                Path.Combine(exeDir, "server", "server.js"),
                Path.Combine(exeDir, "standalone", "server.js"),
                Path.Combine(exeDir, ".next", "standalone", "server.js"),
                Path.Combine(exeDir, "app", "server.js")
            };
            for (int i = 0; i < candidates.Length; i++)
            {
                if (File.Exists(candidates[i])) return Path.GetFullPath(candidates[i]);
            }
            return null;
        }

        private static string FindNodeExe(string exeDir)
        {
            string[] candidates = new string[]
            {
                Path.Combine(exeDir, "node", "node.exe"),
                Path.Combine(exeDir, "node.exe"),
                Path.Combine(exeDir, "runtime", "node.exe")
            };
            for (int i = 0; i < candidates.Length; i++)
            {
                if (File.Exists(candidates[i])) return Path.GetFullPath(candidates[i]);
            }

            // Fall back to PATH
            string pathEnv = Environment.GetEnvironmentVariable("PATH");
            if (pathEnv == null) return null;
            string[] parts = pathEnv.Split(';');
            for (int i = 0; i < parts.Length; i++)
            {
                string p = parts[i].Trim();
                if (p.Length == 0) continue;
                string candidate = Path.Combine(p, "node.exe");
                if (File.Exists(candidate)) return candidate;
            }
            return null;
        }

        private static void TryOpenBrowser(string url)
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = url;
                psi.UseShellExecute = true;
                Process.Start(psi);
            }
            catch (Exception ex)
            {
                Warn("تعذر فتح المتصفح تلقائياً: " + ex.Message);
                Warn("افتح الرابط يدوياً: " + url);
            }
        }

        private static string Quote(string s)
        {
            if (s == null) return "\"\"";
            return "\"" + s.Replace("\"", "\\\"") + "\"";
        }

        private static void Log(string msg)
        {
            Console.WriteLine("[ALG-BOOKS] " + msg);
        }

        private static void Warn(string msg)
        {
            Console.WriteLine("[تحذير] " + msg);
        }

        private static void Error(string msg)
        {
            Console.Error.WriteLine("[خطأ] " + msg);
        }

        private static void WaitForExit()
        {
            Console.WriteLine();
            Console.WriteLine("اضغط Enter للإغلاق...");
            try { Console.ReadLine(); } catch { }
        }
    }
}
