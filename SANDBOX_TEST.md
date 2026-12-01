# Windows Sandbox test

## Host requirements

- Windows Pro, Enterprise, or Education with Windows Sandbox available.
- Hardware virtualization enabled in firmware and the Windows hypervisor available.
- Administrator rights are required to enable the optional feature. A reboot may be required.
- The Track 2 portable ZIP and SHA-256 sidecar are in `C:\dwbot2\dist`.

Run `scripts\test-in-sandbox.ps1` from PowerShell. If Windows Sandbox is disabled and the current process is an Administrator, the script enables `Containers-DisposableClientVM` with `-All -NoRestart`. If Windows reports that a reboot is required, restart and run the script again. The script does not restart Windows automatically. It then opens `test\dwbot2-sandbox.wsb`.

The `.wsb` maps `C:\dwbot2\dist` read-only to `C:\Users\WDAGUtilityAccount\Desktop\dist` and enables networking. The host folder remains read-only from Sandbox. Use the Sandbox Desktop for extraction so test output and application data remain inside the disposable guest.

## Checks inside Sandbox

1. Confirm `Desktop\dist` contains the portable ZIP, its `.sha256` sidecar, and `HOW_TO_RUN.md`.
2. Compare the ZIP SHA-256 with the sidecar using `Get-FileHash`.
3. Extract the ZIP to a writable folder under the Sandbox user's Desktop; do not launch it from inside the ZIP or from the read-only mapped folder.
4. Open the extracted `app` folder and run `run-dwbot.cmd`. Confirm startup completes without missing-DLL errors and the local organizer page opens.
5. Exercise basic local setup/navigation and confirm the app writes only to the Sandbox user's `%LOCALAPPDATA%` or the extracted writable test folder.
6. Record launch errors and any security notifications. A self-signed development certificate may be untrusted in the guest. Do not import it into Root or TrustedPeople to bypass Windows security.
7. Close the Windows Sandbox window to discard the guest, extracted files, and test data.

This Sandbox test checks portable startup and basic behavior only. It does not establish Smart App Control Enforcement compatibility unless the guest's Windows 11 edition supports SAC and you independently confirm SAC is **On (Enforcement)** inside that guest. It is not a substitute for the clean-VM procedure in `SMART_APP_CONTROL_TEST.md`.
