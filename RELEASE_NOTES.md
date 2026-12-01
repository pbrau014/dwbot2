# DWBOT release notes

## Version 0.1.12 — pre-release source update

**Status:** Source revision only until the local development package is rebuilt and verified. This is not a production release.

### Changes

- Enable the optional, organizer-configured read-only participant gateway route alongside signed-update delivery. The questionnaire draft now preserves the selected route, connection mode, source, refresh policy, and fallback accurately without activating external access by itself.
- Repair participant viewer controls so a configured gateway connection and one-use code can be revealed; keep participant write operations blocked from the read-only viewer.
- Update participant and organizer guidance and privacy wording for gateway access, invitation codes, signed-update fallback, and external tunnel routing.
- Make the tunnel-guidance test bind a free port in DWBOT’s supported range.
- Full test suite: 1,118 tests, 1,082 passed, 0 failed, 36 skipped. Synthetic suite: 154 passed, 0 failed, 13 skipped, including 16/16 generated intake cases. Beta gate: 455 passed, 0 failed, 19 skipped. Live Discord sweep: 9/9 checks passed; temporary channel and messages were removed.
- Production dependency audit: 0 reported vulnerabilities. The rebuilt portable package, public signing, Smart App Control Enforcement, external-route confirmation, and manual high-DPI/multi-monitor inspection remain separate release checks.

## Version 0.1.11 — pre-release source update

**Status:** Source revision only until the rebuilt local development packages are verified. This is not a production release.

### Changes

- Show replay ship-catalog readiness in the Admin health panel. When exact-build game data is missing, the panel now explains that automatic replay ship class and tier mapping is unavailable.
- Full test suite: 1,065 passed, 0 failed, 53 skipped. Synthetic sweep: 16/16 intake cases and 154 passed, 0 failed, 13 skipped. Beta gate: 441 passed, 0 failed, 33 skipped.
- Live Discord verification, trusted production signing, Smart App Control Enforcement testing, and manual high-DPI/multi-monitor inspection remain release gates.

## Version 0.1.10 — pre-release source update

**Status:** Source revision only until the rebuilt local development package is verified. This is not a production release.

### Changes

- Pin every third-party action in the SignPath candidate workflow to an immutable upstream commit and stop persisting checkout credentials.
- Add a regression check that the workflow remains SHA-pinned and continues to upload an unsigned candidate without pretending to submit a signing request.
- Full test suite: 1,065 passed, 0 failed, 53 skipped. Synthetic sweep: 16/16 generated intake cases; regression subset 154 passed, 0 failed, 13 skipped. Beta gate: 441 passed, 0 failed, 33 skipped.
- Live Discord verification, SignPath approval, Smart App Control Enforcement testing, and manual high-DPI/multi-monitor inspection remain release gates.

## Version 0.1.9 — pre-release source update

**Status:** Source revision only until the rebuilt local development package is verified. This is not a production release.

### Changes

- When setup confirmation and the follow-up checklist refresh both fail, tell the organizer that the checklist may be stale and that the page must be reloaded before retrying.
- Affected setup and local UI tests: 24 passed, 0 failed, 11 skipped. The skips are held gateway/tunnel scenarios.
- Live Discord verification, SignPath approval, Smart App Control Enforcement testing, and manual high-DPI/multi-monitor inspection remain external release gates.

## Version 0.1.8 — pre-release source update

**Status:** Source revision only until the rebuilt local development package is verified. This is not a production release.

### Changes

- Preserve caller cancellation in timed browser requests, while keeping timeout errors distinct and removing abort listeners after completion.
- Report an administrator's python.log candidate selection as saved even when the follow-up evidence refresh fails, and prevent duplicate submissions after a successful save.
- Add Windows High Contrast system-color support for primary controls, content surfaces, status cues, and keyboard focus.
- Full test suite: 1,064 passed, 0 failed, 53 skipped. Synthetic sweep: 16/16 generated intake cases; regression subset 154 passed, 0 failed, 13 skipped. Beta gate: 441 passed, 0 failed, 33 skipped.
- Live Discord verification, SignPath approval, Smart App Control Enforcement testing, and manual high-DPI/multi-monitor inspection remain external release gates.

## Version 0.1.7 — pre-release source update

**Status:** Local self-signed Track 2 package built and verified. This is not a production release; the signature is not publicly trusted and Smart App Control enforcement was not tested.

### Changes

- Persist Discord Gateway session checkpoints locally so DWBOT can resume a valid session after an application restart; invalid or stale checkpoints are discarded.
- Replay missed submissions from the configured Discord intake channel after reconnect or application restart, using a durable channel cursor, bounded history pages, idempotent intake, a 60-second checkpoint overlap, and a visible catch-up health state.
- Add an administrator Undo window for evidence cleanup. Eligible files are quarantined first, can be restored for five minutes with a fresh backup requested, and are permanently removed only after a later review confirms the window expired.
- Add synthetic coverage for Gateway checkpoint validation/reopen and the quarantine, restore, and finalization lifecycle.
- Full test suite: 1,062 passed, 0 failed, 53 skipped. Synthetic sweep: 16/16 generated intake cases and 154 passed, 0 failed, 13 skipped.
- A live Discord sweep still requires a bot credential in Windows Credential Manager and a configured test channel; none is available in this environment.
- Production signing still requires the SignPath Foundation onboarding and approval. This local development package uses a self-signed certificate and is not production-qualified.
- Smart App Control Enforcement testing and manual high-DPI/multi-monitor visual review were not performed. The requested VM test was previously skipped because VirtualBox was unusable on this PC.

## Version 0.1.5 — pre-release source update

**Status:** Source revision only. A new package has not been built. This is not a production release.

### Changes

- Collapsed the detailed database, connection, and backup metrics by default so the administration page’s primary controls remain easier to reach.
- Reformatted connection and backup timestamps into readable local date and time values.
- Added a single synthetic QA command that generates adversarial image and replay inputs, validates each one, then runs focused persistence, concurrency, Discord intake, export, and diagnostics regressions serially.
- Added a read-only SQLite quick integrity check to the admin diagnostics. A detected problem is surfaced without automatic database replacement.
- Verified the repository test suite after the integrity-check addition: 1,052 passed, 0 failed, and 53 skipped. The synthetic QA command passed 116 tests, skipped 13 held scenarios, and failed none; its intake fixtures passed 16/16 cases.

## Version 0.1.4 — local development package

**Status:** Not yet a production release. A trusted code-signing certificate/private key and Windows SDK `signtool.exe` are required to create and verify the signed package.

### Release preparation

- Added administrator-only participant roster exports in CSV and JSON formats, with formula-injection protection, identifier minimization, create-only saves, and a Local AppData fallback when protected folders reject writes.
- Added a bounded support diagnostics ZIP containing only allow-listed system and service health fields; it excludes logs, participant records, event names, credentials, and local paths.
- Added an optional, cached GitHub Releases version check with a fixed destination and a short network timeout; it links to release notes and does not install or download updates.
- Added an active-intake sleep guard that runs only while an event is active and the Discord Gateway is connected, then releases the Windows execution request when intake ends or DWBOT closes.
- Saved single-night and four-night organizer panel choices across browser launches, with a session-only fallback when persistent browser storage is unavailable.
- Added Ctrl+F focus for visible administrator search, arrow-key movement through visible event/roster actions, and a standard close warning while questionnaire answers are unsaved.
- Added rolling application and installer logs capped at 5 MiB per file and three retained files per log stream.
- Corrected the reported application version to read from package metadata instead of a stale hard-coded value and kept the HTTP layer behind the event-service repository boundary.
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
- The release check is informational only; it does not download or install updates. Updates remain a manually distributed workflow.
- Discord Gateway session checkpoints now survive restarts for up to 24 hours, subject to Discord accepting the session. DWBOT does not backfill historical Gateway events after a session is invalidated.
- Live Discord end-to-end verification requires the saved bot credential to be available to the launching Windows account and a reachable Discord API.
- A signed installer and valid file signatures do not guarantee Smart App Control approval or eliminate SmartScreen reputation warnings. Test the exact signed build on a clean Windows 11 VM with Smart App Control enforcement enabled.
- Production signing still requires a trusted publisher identity, its private-key access, and a trusted RFC 3161 timestamp service. The local self-signed development certificate is not a substitute.
- The stage manifest records that the exact-build game catalog is not included; verify the product behavior and redistribution decision before advertising a production release.
