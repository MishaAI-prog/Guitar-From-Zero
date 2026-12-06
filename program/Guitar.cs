// Окреме вікно для «Гітара з нуля». Лише показує файли програми з сусідньої теки.
// Збірка: build.cmd
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

class Guitar : Form {
    const string Host = "guitar.example", Home = "https://guitar.example/index.html";
    WebView2 web = new WebView2();

    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int n);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);

    Guitar() {
        Text = "Гітара з нуля"; BackColor = Color.FromArgb(21, 26, 30); StartPosition = FormStartPosition.CenterScreen;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Rectangle a = Screen.PrimaryScreen.WorkingArea; Size = new Size(Math.Min(1400, a.Width), Math.Min(900, a.Height)); MinimumSize = new Size(420, 500); KeyPreview = true; Full(true);
        web.Dock = DockStyle.Fill; web.DefaultBackgroundColor = BackColor; Controls.Add(web);
    }

    // Повний екран: вікно без рамки на весь монітор, разом із панеллю задач. F11 або кнопка в програмі вмикає і вимикає.
    bool full;
    void Full(bool on) {
        full = on; WindowState = FormWindowState.Normal;
        FormBorderStyle = on ? FormBorderStyle.None : FormBorderStyle.Sizable;
        WindowState = FormWindowState.Maximized;
        if (web.CoreWebView2 != null) web.CoreWebView2.PostWebMessageAsString(on ? "full-on" : "full-off");
    }
    protected override bool ProcessCmdKey(ref Message m, Keys k) { if (k == Keys.F11) { Full(!full); return true; } return base.ProcessCmdKey(ref m, k); }

    static bool Blob(string u) { return u != null && u.StartsWith("blob:https://" + Host + "/", StringComparison.Ordinal); }
    static bool Ours(string u) { Uri x; return Uri.TryCreate(u, UriKind.Absolute, out x) && x.Scheme == "https" && x.Host == Host; }

    protected override async void OnLoad(EventArgs e) {
        base.OnLoad(e);
        try {
            string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GuitarFromZero");
            string root = Path.GetFullPath(Path.Combine(Application.StartupPath, ".."));
            if (!File.Exists(Path.Combine(root, "index.html"))) throw new Exception("Поруч немає файлу index.html. Не забирай теку program з теки програми.");
            // Вікно не «пливе»: без пружинного прокручування і без жесту «назад» на тачпаді.
            var opt = new CoreWebView2EnvironmentOptions("--disable-features=ElasticOverscroll,OverscrollHistoryNavigation");
            await web.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null, data, opt));
            CoreWebView2 c = web.CoreWebView2;
            c.SetVirtualHostNameToFolderMapping(Host, root, CoreWebView2HostResourceAccessKind.Deny);
            c.Settings.IsSwipeNavigationEnabled = false; c.Settings.IsPinchZoomEnabled = false; c.Settings.AreDevToolsEnabled = false; c.Settings.AreDefaultContextMenusEnabled = false; c.Settings.IsStatusBarEnabled = false;
            c.Settings.IsPasswordAutosaveEnabled = false; c.Settings.IsGeneralAutofillEnabled = false; c.Settings.AreHostObjectsAllowed = false;
            // мікрофон і камеру питаємо звичайним запитом, решту забороняємо
            c.PermissionRequested += (s, v) => {
                bool mic = v.PermissionKind == CoreWebView2PermissionKind.Microphone, cam = v.PermissionKind == CoreWebView2PermissionKind.Camera;
                if (!Ours(v.Uri) || !(mic || cam)) { v.State = CoreWebView2PermissionState.Deny; return; }
                CoreWebView2Deferral wait = v.GetDeferral();
                BeginInvoke((Action)(() => {
                    bool yes = MessageBox.Show(this, mic ? "Дозволити програмі слухати мікрофон?\n\nВін потрібен, щоб чути гітару. Звук нікуди не надсилається." : "Дозволити програмі камеру?\n\nВона потрібна для дзеркала. Відео нікуди не надсилається.", "Гітара з нуля", MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes;
                    v.State = yes ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny; v.SavesInProfile = yes; wait.Complete(); // «Ні» не запам'ятовуємо, щоб можна було передумати
                }));
            };
            c.NavigationStarting += (s, v) => { if (!Ours(v.Uri) && !Blob(v.Uri)) { v.Cancel = true; Out(v.Uri, v.IsUserInitiated); } };
            // Зберігати можна лише файли, які створила сама програма (прогрес .json і запис звуку .wav), і лише в теку «Завантаження».
            c.DownloadStarting += (s, v) => {
                if (!Blob(v.DownloadOperation.Uri)) { v.Cancel = true; return; }
                string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads");
                string name = Path.GetFileName(v.ResultFilePath); string ext = Path.GetExtension(name).ToLowerInvariant(); if (ext != ".json" && ext != ".wav") { v.Cancel = true; return; }
                v.ResultFilePath = Path.Combine(dir, name);
            };
            c.NewWindowRequested += (s, v) => { v.Handled = true; Out(v.Uri, v.IsUserInitiated); };
            c.WebMessageReceived += (s, v) => { if (!Ours(v.Source)) return; string m = v.TryGetWebMessageAsString(); if (m == "full") Full(!full); else if (m == "quit") Close(); else if (m == "check") Check(c, root, true); else if (m.StartsWith("save:", StringComparison.Ordinal)) Save(data, m.Substring(5)); };
            // прогрес із файлу даємо сторінці ще до її скриптів (на випадок, якщо пам'ять вікна загубилась)
            string prog = Path.Combine(data, "progress.json");
            if (File.Exists(prog)) try {
                string b64 = Convert.ToBase64String(File.ReadAllBytes(prog));
                await c.AddScriptToExecuteOnDocumentCreatedAsync("try{window.__gfzFile=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('" + b64 + "'),function(x){return x.charCodeAt(0)})))}catch(e){}");
            } catch (Exception) { }
            c.NavigationCompleted += (s, v) => c.PostWebMessageAsString(full ? "full-on" : "full-off");
            c.Navigate(Home);
            // оновлення шукаємо у фоні, щоб вікно відкривалося одразу; програмі кажемо, коли нова версія вже лежить на місці
            Check(c, root, false);
            // поки програма відкрита, перевіряємо ще раз кожні 3 години
            var t = new System.Windows.Forms.Timer { Interval = 3 * 60 * 60 * 1000 }; t.Tick += (s2, v2) => Check(c, root, false); t.Start();
        } catch (Exception x) { MessageBox.Show(this, x.Message, "Не вдалося запустити", MessageBoxButtons.OK, MessageBoxIcon.Error); Close(); }
    }

    // ---------- Прогрес у файлі ----------
    // progress.json поруч із даними вікна, плюс копія за кожен день у backups (останні 30). Пишемо через тимчасовий файл,
    // щоб при вимкненні світла не лишився половинчастий файл. Приймаємо лише JSON нашої програми (починається з {"v":3).
    static void Save(string data, string json) {
        try {
            if (!json.StartsWith("{\"v\":3", StringComparison.Ordinal) || json.Length > 5000000) return;
            string f = Path.Combine(data, "progress.json"), tmp = f + ".tmp";
            File.WriteAllText(tmp, json, new System.Text.UTF8Encoding(false));
            if (File.Exists(f)) File.Replace(tmp, f, null); else File.Move(tmp, f);
            string bk = Path.Combine(data, "backups"); Directory.CreateDirectory(bk);
            File.Copy(f, Path.Combine(bk, "progress-" + DateTime.Now.ToString("yyyy-MM-dd") + ".json"), true);
            var old = new DirectoryInfo(bk).GetFiles("progress-*.json"); Array.Sort(old, (a, b) => string.CompareOrdinal(b.Name, a.Name));
            for (int i = 30; i < old.Length; i++) try { old[i].Delete(); } catch (Exception) { }
        } catch (Exception) { }
    }

    // ---------- Автооновлення ----------
    // Під час запуску питаємо GitHub, чи є новіша версія. Якщо є: завантажуємо архів, перевіряємо, що це справді програма,
    // і замінюємо лише файли програми в її теці. Прогрес (у %LOCALAPPDATA%) не чіпаємо, Windows і налаштування не змінюємо.
    // Без інтернету просто нічого не відбувається. Копію з теки .git (робоча копія розробника) не оновлюємо.
    const string Repo = "MishaAI-prog/Guitar-From-Zero";
    static string Get(string url, string accept) {
        var r = (HttpWebRequest)WebRequest.Create(url); r.UserAgent = "GuitarFromZero-Updater"; r.Accept = accept; r.Timeout = 8000; r.ReadWriteTimeout = 15000;
        using (var w = r.GetResponse()) using (var sr = new StreamReader(w.GetResponseStream())) return sr.ReadToEnd().Trim();
    }
    static bool Same(string a, string b) { byte[] x = File.ReadAllBytes(a), y = File.ReadAllBytes(b); if (x.Length != y.Length) return false; for (int i = 0; i < x.Length; i++) if (x[i] != y[i]) return false; return true; }
    // Перевірка у фоні. Відповідь програмі: updated (нову версію вже покладено), а якщо питала людина кнопкою,
    // ще latest (найновіша), offline (не вдалося) або dev (копія розробника). Дві перевірки одночасно не запускаємо.
    int busy = 0; bool ready;
    async void Check(CoreWebView2 c, string root, bool byUser) {
        if (ready) { c.PostWebMessageAsString("updated"); return; }
        if (Interlocked.Exchange(ref busy, 1) == 1) return;
        string r;
        try { r = await Task.Run(() => { if (Directory.Exists(Path.Combine(root, ".git"))) return "dev"; try { return Update(root) ? "updated" : "latest"; } catch (Exception) { return "offline"; } }); }
        finally { busy = 0; }
        if (r == "updated") ready = true;
        if (r == "updated" || byUser) try { c.PostWebMessageAsString(r); } catch (Exception) { }
    }

    static bool Update(string root) {
        if (Directory.Exists(Path.Combine(root, ".git"))) return false;
        foreach (string old in Directory.GetFiles(root, "*.old", SearchOption.AllDirectories)) try { File.Delete(old); } catch (Exception) { }
        ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; // TLS 1.2
        string sha = Get("https://api.github.com/repos/" + Repo + "/commits/main", "application/vnd.github.sha");
        if (sha.Length != 40) throw new Exception("bad answer");
        string verFile = Path.Combine(root, "version.txt");
        if (File.Exists(verFile) && File.ReadAllText(verFile).Trim() == sha) return false;
        string tmp = Path.Combine(Path.GetTempPath(), "GuitarFromZero-update"), zip = tmp + ".zip";
        if (Directory.Exists(tmp)) Directory.Delete(tmp, true);
        var r = (HttpWebRequest)WebRequest.Create("https://codeload.github.com/" + Repo + "/zip/" + sha); r.UserAgent = "GuitarFromZero-Updater"; r.Timeout = 15000; r.ReadWriteTimeout = 60000;
        using (var w = r.GetResponse()) using (var f = File.Create(zip)) w.GetResponseStream().CopyTo(f);
        ZipFile.ExtractToDirectory(zip, tmp); File.Delete(zip);
        string[] dirs = Directory.GetDirectories(tmp); if (dirs.Length != 1) throw new Exception("bad zip");
        string src = dirs[0];
        if (!File.Exists(Path.Combine(src, "index.html")) || !File.Exists(Path.Combine(src, "program", "Guitar.exe"))) throw new Exception("not ours"); // це не наша програма
        foreach (string f in Directory.GetFiles(src, "*", SearchOption.AllDirectories)) {
            string rel = f.Substring(src.Length + 1), dst = Path.Combine(root, rel);
            Directory.CreateDirectory(Path.GetDirectoryName(dst));
            if (File.Exists(dst)) {
                if (new FileInfo(dst).Length == new FileInfo(f).Length && Same(dst, f)) continue;
                try { File.Copy(f, dst, true); }
                catch (IOException) { string old = dst + ".old"; if (File.Exists(old)) File.Delete(old); File.Move(dst, old); File.Copy(f, dst); } // файл зайнятий (сама програма): відкладаємо старий, кладемо новий
            } else File.Copy(f, dst);
        }
        Directory.Delete(tmp, true);
        File.WriteAllText(verFile, sha);
        return true;
    }

    static void Out(string u, bool byUser) {
        Uri x; if (byUser && Uri.TryCreate(u, UriKind.Absolute, out x) && x.Scheme == "https" && x.Host != Host) try { Process.Start(x.AbsoluteUri); } catch (Exception) { }
    }

    [STAThread] static void Main() {
        bool first; using (Mutex m = new Mutex(true, "GuitarFromZeroApp", out first)) {
            if (!first) {
                int me = Process.GetCurrentProcess().Id;
                foreach (Process p in Process.GetProcessesByName(Process.GetCurrentProcess().ProcessName))
                    if (p.Id != me && p.MainWindowHandle != IntPtr.Zero) { if (IsIconic(p.MainWindowHandle)) ShowWindow(p.MainWindowHandle, 9); SetForegroundWindow(p.MainWindowHandle); }
                return;
            }
            Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); Application.Run(new Guitar());
        }
    }
}
