using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

internal static class Launcher
{
    private const int InsufficientBuffer = 122;
    private const string DevFamilyPrefix = "DWBOT.DevTest_";
#if READER
    private const string Role = "reader";
    private const string EntryPoint = @"src\runtime\participant-viewer.js";
#else
    private const string Role = "administrator";
    private const string EntryPoint = @"src\runtime\start.js";
#endif

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern int GetCurrentPackagePath(ref uint length, StringBuilder path);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern int GetCurrentPackageFamilyName(ref uint length, StringBuilder name);

    private delegate int PackageString(ref uint length, StringBuilder value);

    private static string ReadPackageString(PackageString read)
    {
        uint length = 0;
        if (read(ref length, null) != InsufficientBuffer || length < 2 || length > 32768)
            throw new InvalidOperationException("A valid MSIX package identity is required.");
        StringBuilder value = new StringBuilder((int)length);
        if (read(ref length, value) != 0 || value.Length == 0)
            throw new InvalidOperationException("The MSIX package identity is unavailable.");
        return value.ToString();
    }

    private static string LocalAbsolutePath(string value)
    {
        if (String.IsNullOrEmpty(value) || value.Length < 3 || value[1] != ':' || value[2] != '\\' ||
            !Char.IsLetter(value[0]) || value.IndexOf('"') >= 0)
            throw new InvalidOperationException("A local absolute Windows path is required.");
        return Path.GetFullPath(value);
    }

    private static void RemoveRuntimeOverrides(ProcessStartInfo start)
    {
        List<string> remove = new List<string>();
        foreach (string key in start.EnvironmentVariables.Keys)
        {
            if (key.StartsWith("DWBOT_", StringComparison.OrdinalIgnoreCase) ||
                key.StartsWith("NODE_", StringComparison.OrdinalIgnoreCase) ||
                key.StartsWith("PYTHON", StringComparison.OrdinalIgnoreCase))
                remove.Add(key);
        }
        foreach (string key in remove) start.EnvironmentVariables.Remove(key);
    }

    private static bool ShowMicrosoftTerms(string terms)
    {
        Application.EnableVisualStyles();
        using (Form dialog = new Form())
        {
            dialog.Text = "DWBOT and Participant Reader";
            dialog.Font = SystemFonts.MessageBoxFont;
            dialog.StartPosition = FormStartPosition.CenterScreen;
            dialog.MinimizeBox = false;
            dialog.AutoScaleMode = AutoScaleMode.Dpi;
            dialog.AutoScaleDimensions = new SizeF(96, 96);
            dialog.MinimumSize = new Size(440, 300);
            dialog.ClientSize = new Size(680, 530);
            dialog.Padding = new Padding(16);
            Label heading = new Label {
                Dock = DockStyle.Top, AutoSize = true, Padding = new Padding(0, 0, 0, 12),
                Text = "These terms apply to DWBOT and the Participant Reader."
            };
            TextBox document = new TextBox {
                AccessibleName = "Microsoft Distributable Code terms", Dock = DockStyle.Fill,
                Multiline = true, ReadOnly = true, ScrollBars = ScrollBars.Vertical, WordWrap = true,
                BackColor = SystemColors.Window, Text = terms.Replace("\r\n", "\n").Replace("\n", "\r\n"),
                TabIndex = 0
            };
            FlowLayoutPanel actions = new FlowLayoutPanel {
                Dock = DockStyle.Bottom, FlowDirection = FlowDirection.RightToLeft,
                AutoSize = true, Padding = new Padding(0, 10, 0, 0), TabIndex = 1
            };
            Button agree = new Button {
                Text = "I agree", AutoSize = true, Padding = new Padding(12, 4, 12, 4),
                DialogResult = DialogResult.Yes, TabIndex = 1
            };
            Button decline = new Button {
                Text = "Decline and exit", AutoSize = true, Padding = new Padding(12, 4, 12, 4),
                DialogResult = DialogResult.Cancel, TabIndex = 0
            };
            actions.Controls.AddRange(new Control[] { agree, decline });
            dialog.Controls.AddRange(new Control[] { document, actions, heading });
            dialog.CancelButton = decline;
            dialog.ActiveControl = document;
            document.Select(0, 0);
            return dialog.ShowDialog() == DialogResult.Yes;
        }
    }

    private static bool ConfirmMicrosoftTerms(string root, string family)
    {
        byte[] bytes = File.ReadAllBytes(Path.Combine(root, @"licenses\MICROSOFT-DISTRIBUTABLE-CODE-TERMS.txt"));
        string terms = new UTF8Encoding(false, true).GetString(bytes);
        if (String.IsNullOrWhiteSpace(terms) || terms.IndexOf('\0') >= 0)
            throw new InvalidDataException("Invalid Microsoft terms.");
        string digest;
        using (SHA256 sha = SHA256.Create())
            digest = BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-", "").ToLowerInvariant();

        // Both entry points use the registered package family. DevTest cannot grant Store consent.
        string keyPath = @"Software\" + family + @"\MicrosoftDistributableCodeAgreement";
        string sid;
        using (WindowsIdentity user = WindowsIdentity.GetCurrent()) sid = user.User.Value;
        using (Mutex gate = new Mutex(false, @"Local\DWBOT.MicrosoftTerms." + family + "." + sid))
        {
            try { if (!gate.WaitOne(TimeSpan.FromMinutes(5))) return false; }
            catch (AbandonedMutexException) { /* Recheck the receipt left by the interrupted launch. */ }
            try
            {
                using (RegistryKey existing = Registry.CurrentUser.OpenSubKey(keyPath))
                    if (existing != null && String.Equals("accepted", existing.GetValue(digest, null,
                        RegistryValueOptions.DoNotExpandEnvironmentNames) as string, StringComparison.Ordinal))
                        return true;
                if (!Environment.UserInteractive || !ShowMicrosoftTerms(terms)) return false;
                using (RegistryKey key = Registry.CurrentUser.CreateSubKey(keyPath))
                {
                    key.SetValue(digest, "accepted", RegistryValueKind.String);
                    key.Flush();
                    return String.Equals("accepted", key.GetValue(digest) as string, StringComparison.Ordinal);
                }
            }
            finally { gate.ReleaseMutex(); }
        }
    }

    [STAThread]
    private static int Main()
    {
        try
        {
            string root = LocalAbsolutePath(ReadPackageString(GetCurrentPackagePath));
            string family = ReadPackageString(GetCurrentPackageFamilyName);
            if (!String.Equals(root.TrimEnd('\\'), AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\'),
                StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("The launcher is outside its registered package root.");
            bool development = family.StartsWith(DevFamilyPrefix, StringComparison.OrdinalIgnoreCase);
            string node = Path.Combine(root, @"node\node.exe");
            string entry = Path.Combine(root, EntryPoint);
            if (!File.Exists(node) || !File.Exists(entry))
                throw new InvalidOperationException("The package runtime or entry point is missing.");
            try
            {
                if (!ConfirmMicrosoftTerms(root, family)) return 3;
            }
            catch (Exception)
            {
                MessageBox.Show("DWBOT could not read the Microsoft terms or save your choice. Check the installation and your Windows profile, then try again.",
                    "DWBOT and Participant Reader", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 3;
            }

            string local = LocalAbsolutePath(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData,
                Environment.SpecialFolderOption.DoNotVerify));
            string windows = LocalAbsolutePath(Environment.GetFolderPath(Environment.SpecialFolder.Windows));
            ProcessStartInfo start = new ProcessStartInfo(node, "\"" + entry + "\"");
            start.WorkingDirectory = root;
            start.UseShellExecute = false;
            start.CreateNoWindow = false;
            RemoveRuntimeOverrides(start);
            // Use the physical development cache even before Windows redirects the first write.
            start.EnvironmentVariables["LOCALAPPDATA"] = development
                ? Path.Combine(local, "Packages", family, "LocalCache", "Local", "DWBOT-MSIX-DevTest")
                : local;
            start.EnvironmentVariables["PATH"] = Path.Combine(windows, "System32") + ";" + windows;
            start.EnvironmentVariables["DWBOT_MSIX_PACKAGE_FAMILY"] = family;
            start.EnvironmentVariables["DWBOT_MSIX_MODE"] = development ? "dev" : "prod";
            start.EnvironmentVariables["DWBOT_MSIX_LAUNCHER_ROLE"] = Role;
#if READER
            string config = Path.Combine(root, "participant-config.json");
            if (!File.Exists(config)) throw new InvalidOperationException("The standalone Reader configuration is missing.");
            start.EnvironmentVariables["DWBOT_PARTICIPANT_CONFIG_PATH"] = config;
#endif
            // Keep the existing console shutdown path: Ctrl+C reaches the Node
            // process as well as this launcher. The launcher waits for its exit.
            ConsoleCancelEventHandler handler = delegate(object sender, ConsoleCancelEventArgs args) { args.Cancel = true; };
            Console.CancelKeyPress += handler;
            try
            {
                using (Process child = Process.Start(start))
                {
                    if (child == null) throw new InvalidOperationException("The bundled runtime could not be started.");
                    child.WaitForExit();
                    return child.ExitCode;
                }
            }
            finally { Console.CancelKeyPress -= handler; }
        }
        catch (Exception)
        {
            // Avoid including process arguments, credentials or arbitrary environment values in diagnostics.
            Console.Error.WriteLine("DWBOT could not start its packaged runtime. Check the installation and local DWBOT logs.");
            return 1;
        }
    }
}
