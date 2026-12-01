# VirtualBox release test procedure

Use a Windows 11 guest in Oracle VirtualBox to test the release artifacts without changing the host PC. Keep the shared folder read-only. Restore the clean snapshot before testing each track.

## Prepare VirtualBox and the guest

1. Install Oracle VirtualBox from [Oracle's official download page](https://www.virtualbox.org/wiki/Downloads). Create a Windows 11 VM using installation media and configuration that meet Windows 11 requirements. Windows Sandbox is not required; Smart App Control is available in Windows 11 Home as well as other supported editions.
2. Install Windows updates in the guest. Install matching VirtualBox Guest Additions, then restart the guest. Guest Additions are required for VirtualBox shared folders.
3. In the guest, open **Windows Security → App & browser control → Smart App Control settings**. For Track 1, confirm the state is **On** before testing. Evaluation mode is not enforcement. If On is unavailable, update the guest and use a clean/recreated Windows 11 guest; do not bypass SAC with registry edits.
4. Shut down the guest. In VirtualBox Manager, select it and open **Settings → Shared Folders**. Add a machine folder with:
   - **Folder Path:** `<DWBOT source folder>\dist`
   - **Folder Name:** `dwbot2-dist`
   - **Read-only:** checked
   - **Auto-mount:** optional
   - **Make Permanent:** checked
5. Start the guest. Open the share at `\\VBOXSVR\dwbot2-dist` in File Explorer. If auto-mount is enabled, the share may also appear as a drive. Copy the artifact being tested to a writable guest folder before extracting or installing it; never try to write into the read-only share.
6. With the guest updated, Guest Additions installed, and SAC state confirmed, shut it down and take a snapshot named **Clean Windows 11 test baseline**. Restore this snapshot before each track so Track 1 and Track 2 run from the same clean state.

## Track 2 — portable ZIP

1. From the source folder, run `scripts\prepare-vm-test.ps1`. It verifies the newest portable ZIP and checksum in the repository's `dist` folder and opens that folder. Confirm the ZIP appears in the guest shared folder.
2. Copy the ZIP and its `.sha256` sidecar to a writable guest folder, such as `%USERPROFILE%\Desktop\DWBOT-test`.
3. In guest PowerShell, compare the sidecar with the archive:

   ```powershell
   $zip = Get-ChildItem -LiteralPath . -Filter 'DWBOT-Portable-*.zip' -File |
     Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
   Get-FileHash -LiteralPath $zip.FullName -Algorithm SHA256
   Get-Content -LiteralPath ($zip.FullName + '.sha256')
   ```

   Confirm the hash matches. Extract the ZIP to a writable folder; do not launch from the ZIP or shared folder.
4. Read `HOW_TO_RUN.md`. Launch the extracted app using its documented launcher. Check startup, normal navigation, and the features included in this build. Confirm there are no missing DLL, Python, or Node runtime errors. Record any SmartScreen or SAC messages; a self-signed development certificate does not establish publisher trust on another PC.
5. Close the app and restore the **Clean Windows 11 test baseline** snapshot before Track 1.

## Track 1 — SignPath-signed installer and Smart App Control

1. Run `scripts\prepare-vm-test.ps1` on the host. If it reports no Track 1 installer, that package has not been built; do not count this track as tested.
2. In the guest, verify Smart App Control still says **On**. Copy the installer from the read-only share into a writable guest folder.
3. Before running it, inspect its signature in PowerShell:

   ```powershell
   $installer = Get-ChildItem -LiteralPath . -Filter 'DWBOT-Setup-*-x64.exe' -File |
     Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
   Get-AuthenticodeSignature -LiteralPath $installer.FullName |
     Format-List Status,StatusMessage,SignerCertificate,TimeStamperCertificate
   ```

   Require `Status : Valid`, a trusted chain and timestamp, and confirm the signer is the expected SignPath Foundation publisher. A local self-signed signature or a valid signature from a different publisher is not a Track 1 result.
4. Install the app, launch it, exercise the release's core flows, then test the uninstaller. Record installer, launch, and uninstall results. A valid installer signature alone does not prove every installed component was allowed or that installation completed.
5. Immediately after testing, query Code Integrity events from an elevated guest PowerShell window:

   ```powershell
   $since = (Get-Date).AddHours(-2)
   Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-CodeIntegrity/Operational'; Id = 3076, 3077, 3089; StartTime = $since } -ErrorAction SilentlyContinue |
     Sort-Object TimeCreated |
     Select-Object TimeCreated, Id, ActivityId, Message |
     Format-List
   ```

   Event **3077** is an enforced App Control block; **3076** means a file would have been blocked under an audit policy; **3089** provides signature details correlated to a 3076/3077 event by Activity ID. Inspect the blocked file path and signer. A 3077 is a failed test that needs investigation. No matching events means no such block was logged during the queried interval; it is not by itself proof that every application scenario passed.
6. Save the test date, guest Windows build, SAC state, artifact filename and SHA-256, signature details, relevant event records, and install/launch/uninstall outcomes. Restore the baseline snapshot after collecting results.

## Interpreting the results

Keep Track 1 and Track 2 results separate. The local self-signed Track 2 package is for development testing only and does not substitute for a trusted SignPath release. SmartScreen reputation and Smart App Control enforcement are separate checks. Do not turn off SAC or install the local development certificate into the guest's trusted root stores to make a test pass.

Microsoft documents event 3076 as an audit-mode would-block event, 3077 as an enforcement block, and 3089 as associated signature information. See [Microsoft's SAC testing guide](https://learn.microsoft.com/windows/apps/develop/smart-app-control/test-your-app-with-smart-app-control) and [App Control event ID reference](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/operations/event-id-explanations). Oracle documents read-only shared folders in the [VirtualBox Guest Additions guide](https://docs.oracle.com/en/virtualization/virtualbox/7.2/user/guestadditions.html).
