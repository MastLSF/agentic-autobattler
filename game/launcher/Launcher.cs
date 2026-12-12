using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

internal static class DesktopLauncher {
    private const string AppName = "Agentic Auto-Battler";
    private const string GameDir = "game";

    [STAThread]
    static int Main(string[] args) {
        bool test = Array.IndexOf(args, "--self-test") >= 0;
        try {
            string root = AppDomain.CurrentDomain.BaseDirectory;
            string exe = Path.Combine(root, "desktop-runtime", "electron.exe");
            string application = Path.Combine(root, GameDir, "launcher");
            var info = new ProcessStartInfo(exe, "\"" + application + "\"" + (test ? " --self-test" : ""));
            info.UseShellExecute = false;
            info.WorkingDirectory = root;
            info.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
            using (var client = Process.Start(info)) {
                client.WaitForExit();
                return client.ExitCode;
            }
        } catch (Exception ex) {
            if (!test) MessageBox.Show("请检查 desktop-runtime 与 " + GameDir + " 目录。\n" + ex.Message, AppName);
            return 1;
        }
    }
}
