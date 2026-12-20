using System;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

namespace YiluFanhua
{
    internal static class Program
    {
        public static string Root = AppContext.BaseDirectory;
        public static string AppData = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "YiluFanhua");
        public const string ConsoleUrl = "http://127.0.0.1:8790/";

        [STAThread]
        private static void Main()
        {
            try
            {
                Directory.CreateDirectory(AppData);
                ApplicationConfiguration.Initialize();
                StartBackend();
                Application.Run(new MainForm());
            }
            catch (Exception ex)
            {
                try { File.WriteAllText(Path.Combine(AppData, "startup-error.log"), DateTime.Now + "\n" + ex); } catch { }
                MessageBox.Show("祎路繁花启动失败：" + ex.Message, "祎路繁花", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        // 双击即用：自动拉起后端（node start.mjs），再等控制台就绪
        private static void StartBackend()
        {
            string node = FindNode();
            if (node == null) return;

            var psi = new ProcessStartInfo
            {
                FileName = node,
                Arguments = "start.mjs",
                WorkingDirectory = Root,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            psi.Environment["NO_OPEN"] = "1";
            try { Process.Start(psi); } catch { }

            for (int i = 0; i < 40; i++)
            {
                try
                {
                    using var hc = new HttpClient { Timeout = TimeSpan.FromSeconds(1) };
                    var r = hc.GetAsync(ConsoleUrl + "api/ping").Result;
                    if (r.IsSuccessStatusCode) break;
                }
                catch { }
                System.Threading.Thread.Sleep(250);
            }
        }

        private static string FindNode()
        {
            var local = Path.Combine(Root, "node", "node.exe");
            if (File.Exists(local)) return Path.GetFullPath(local);
            var path = Environment.GetEnvironmentVariable("PATH") ?? "";
            foreach (var dir in path.Split(';'))
            {
                var candidate = Path.Combine(dir.Trim(), "node.exe");
                if (File.Exists(candidate)) return Path.GetFullPath(candidate);
            }
            return null;
        }
    }

    public class MainForm : Form
    {
        private readonly WebView2 _web = new WebView2();

        public MainForm()
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            StartPosition = FormStartPosition.CenterScreen;
            Size = new System.Drawing.Size(1280, 840);
            MinimumSize = new System.Drawing.Size(1000, 680);
            Text = "祎路繁花";
            BackColor = System.Drawing.Color.FromArgb(14, 16, 19);
            _web.Dock = DockStyle.Fill;
            Controls.Add(_web);
            Load += async (_, __) =>
            {
                try
                {
                    Directory.CreateDirectory(Path.Combine(Program.AppData, "webview"));
                    var env = await Microsoft.Web.WebView2.Core.CoreWebView2Environment.CreateAsync(
                        null, Path.Combine(Program.AppData, "webview"),
                        new Microsoft.Web.WebView2.Core.CoreWebView2EnvironmentOptions(
                            "--autoplay-policy=no-user-gesture-required"));
                    await _web.EnsureCoreWebView2Async(env);
                    _web.CoreWebView2.Settings.AreDevToolsEnabled = false;
                    _web.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                    _web.CoreWebView2.Settings.IsStatusBarEnabled = false;
                    _web.CoreWebView2.Settings.IsZoomControlEnabled = true;
                    _web.Source = new Uri(Program.ConsoleUrl);
                }
                catch (Exception ex)
                {
                    try { File.WriteAllText(Path.Combine(Program.AppData, "load-error.log"), DateTime.Now + "\n" + ex); } catch { }
                    MessageBox.Show("界面加载失败：" + ex.Message, "祎路繁花", MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
            };
        }
    }
}
