# Smart App Control release test checklist

Use a disposable, clean Windows 11 x64 virtual machine. Do not use production participant data or credentials. Keep Microsoft Defender and Smart App Control enabled; do not add exclusions, disable protection, or use a machine that has been switched to Evaluation/Off for this test.

## Before the test

1. Build the application stage, inventory it, sign eligible inner binaries/scripts, then build and sign the final installer using the release scripts in `scripts/`.
2. Verify the installer and installed tree with `scripts/verify-signatures.ps1`. Save the installer SHA-256, release manifest, signing inventory, verification output, signer subject/thumbprint, and timestamp details with the build record.
3. Create a clean Windows 11 VM snapshot. Confirm **Windows Security → App & browser control → Smart App Control settings** shows **On**. Record Windows edition/build, VM architecture, and date.
4. Start Event Viewer at **Applications and Services Logs → Microsoft → Windows → CodeIntegrity → Operational**. Record the current time so test events can be isolated.

## Install and exercise

1. Copy the exact signed installer into the VM and compare its SHA-256 to the release manifest.
2. Run the installer as a standard user. Confirm Windows permits launch, setup completes, no UAC elevation is requested, and the expected program/data paths are used.
3. Launch DWBOT from its installed shortcut. Exercise first launch, browser connection to the local interface, one synthetic save, safe shutdown/restart, and uninstall. If the release includes an update, test only the signed update flow actually shipped.
4. Confirm all expected child processes exit after shutdown/uninstall. Re-run the signature verifier against the installed directory before uninstalling; record any file Smart App Control blocks or quarantines.
5. Review Code Integrity events created during the test. Investigate every block or audit event against the exact path and SHA-256 of the packaged file. A successful installer launch alone does not prove every embedded file is permitted.

## Query Code Integrity events

Run PowerShell as the test user (or elevated only if required to read that machine's log). This query returns the relevant events from the last 24 hours:

```powershell
$since = (Get-Date).AddHours(-24)
Get-WinEvent -FilterHashtable @{
    LogName = 'Microsoft-Windows-CodeIntegrity/Operational'
    Id = 3076, 3077, 3089
    StartTime = $since
} -ErrorAction SilentlyContinue |
    Sort-Object TimeCreated |
    Select-Object TimeCreated, Id, LevelDisplayName, ActivityId, Message |
    Format-List
```

Event **3076** indicates an audit-mode App Control policy would have blocked a file; **3077** is an enforcement-mode block; **3089** carries signature information and should be correlated with its 3076/3077 event using the activity ID. With Smart App Control enforcement, investigate 3077 and its correlated 3089 events first. A 3076 event can indicate a separate audit policy and is not by itself proof that Smart App Control blocked the file. The event log identifies blocked files, not the installer step that failed.

To export the event payload for a specific event, retain its `ActivityId` and run:

```powershell
$event = Get-WinEvent -FilterHashtable @{
    LogName = 'Microsoft-Windows-CodeIntegrity/Operational'
    Id = 3076, 3077, 3089
    StartTime = $since
} | Sort-Object TimeCreated -Descending | Select-Object -First 1
$event.ToXml()
```

Match 3089 records to the 3076/3077 record by `ActivityId`; inspect the blocked file path, signer, signing level, and signature status. Compare the identified file to the inventory and release manifest. Correct the package/signature/provenance issue and repeat from a clean snapshot. Never work around a block by telling users to disable Smart App Control.

## Pass criteria

- Smart App Control remained **On (Enforcement)** for the entire run.
- The exact release installer has a valid trusted signature and RFC 3161 timestamp; every packaged executable, native extension, and PowerShell script has a valid trusted signature/timestamp; all other staged files match the signed package manifest hashes.
- Install, launch, normal use, update (if one is shipped), and uninstall complete without a 3077 enforcement block or Defender quarantine.
- No unexpected elevation, protected-folder write, stale background process, or loss of user data occurs.
- All failures and relevant events have a reproducible record; the test is rerun after each correction.

Smart App Control's decision is made by Windows and can depend on the exact file, certificate reputation, OS state, and Microsoft security intelligence. Passing one VM run is evidence for that build and environment, not a permanent guarantee that future builds will never be blocked.

Reference: [Microsoft — Test your app with Smart App Control](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/test-your-app-with-smart-app-control); [Microsoft — App Control event IDs](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/operations/event-id-explanations).
