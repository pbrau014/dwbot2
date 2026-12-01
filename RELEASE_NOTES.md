# DWBOT release notes

## Version 0.1.2 — development release candidate

**Status:** Not yet a production release. A trusted code-signing certificate/private key and Windows SDK `signtool.exe` are required to create and verify the signed package.

### Release preparation

- Added a release signing inventory for staged Windows executables, native extensions, and PowerShell scripts.
- Added SHA-256 Authenticode signing and signature verification steps with RFC 3161 timestamping.
- Production application stages remove the synthetic credential-store switch and always use Windows Credential Manager.
- Added a Smart App Control enforcement-mode test checklist.
- Added this privacy notice and release verification guidance.
- Increased automatic backup retention from three to five verified bundles and aligned the health panel, onboarding copy, and persisted backup metadata.
- Updated the VirtualBox test guide reference and clarified the actual local data, log, and backup locations in the privacy notice.
- Made the live Discord sweep report inaccessible Windows Credential Manager credentials as a blocked check without exposing credential details or terminating with an unhandled stack trace.

### Known release limitations

- This repository has a custom PowerShell/.NET Framework self-extracting installer; it does not use Inno Setup or NSIS.
- The installed uninstaller is a PowerShell script, not a separate generated uninstaller executable. The release build signs that script before embedding it, then signs the final installer executable.
- No automatic updater implementation was found. Updates remain a manually distributed installer workflow; no updater service or unsigned update channel is enabled by these changes.
- A redacted support-bundle export and an automatic GitHub Releases update check are not implemented in this build.
- Live Discord end-to-end verification requires the saved bot credential to be available to the launching Windows account and a reachable Discord API.
- A signed installer and valid file signatures do not guarantee Smart App Control approval or eliminate SmartScreen reputation warnings. Test the exact signed build on a clean Windows 11 VM with Smart App Control enforcement enabled.
- Release signing cannot run until a trusted code-signing identity, its private-key access, `signtool.exe`, and an RFC 3161 timestamp endpoint are available.
- The stage manifest records that the exact-build game catalog is not included; verify the product behavior and redistribution decision before advertising a production release.
