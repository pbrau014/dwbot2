# Master production roadmap status

Updated: 2026-12-01
Source prompt: [MASTER_PRODUCTION_ROADMAP.txt](MASTER_PRODUCTION_ROADMAP.txt)

Completed checklist entries are removed from the active list below and recorded in **Completed** with verification evidence. Items marked **Existing, audit pending** are implemented in some form but have not yet received the full validation the prompt asks for.

## Completed

- Older saved-tournament navigation regression fix: validate the selected event before switching the Admin view; restore the prior event list on failure; show an actionable message. Saved in `src/runtime/http-server.js`, `src/ui/app.js`, `src/ui/saved-tournament-navigation.js`, and associated tests.
- Focused regression and UI-serving checks: **5 passed, 0 failed** using temporary localhost test ports with elevated test permission.
- Migration safety: existing databases now get a SQLite-consistent `VACUUM INTO` snapshot before pending migrations; the snapshot must pass `PRAGMA integrity_check` or startup refuses to migrate; retain the newest five safety copies. Synthetic success and failure-gate checks passed.
- Synthetic migration gate tests: **9 passed, 0 failed** in `tests/persistence.test.js` using elevated Windows permission setup, including the five-copy retention rule.
- Full existing test suite after the persistence change: **1,089 passed, 0 failed, 34 skipped**.
- Dedicated adversarial synthetic sweep (latest run): **16/16 generated submission fixtures passed**; scoped persistence, concurrency, Discord, export, and recovery suite: **157 passed, 0 failed, 13 skipped** across 170 tests.
- Read-only live Discord connection check: Discord API returned **HTTP 200** for the saved bot credential; the authenticated account is a bot. No messages, channels, or tournament records were changed.
- Latest live Discord sweep: **9 passed, 0 failed, 0 blocked**. Verified bot identity, 13 guild commands, Gateway identify/ready/close, isolated private channel creation, synthetic embed and attachment delivery, duplicate nonce retry, readback, and complete message/channel cleanup. No public channel or tournament record was changed.
- Rewrote `README.md` to document verified setup, Discord access, participant-viewer behavior, plaintext local storage, backup/restore limits, health checks, and release status.
- Manual Admin UI check in explicit no-credential test mode: first-run and saved single-night setup at the current display size; **Save all answers** completed and the draft reappeared after browser refresh. This check covered setup only; separate Admin and Reader review is recorded below.
- Follow-up manual UI review in a separate disposable profile: inspected both the single-night and four-night setup branches, including schedule, roster, training-room/rules, scoring, evidence, Discord/participant-view settings, review summaries, and disabled start state without credentials. The draft remained saved; no live tournament or Discord data was touched.
- Fixed two setup-form layout defects found in that visual review: accepted General Tournament Rule Set text now spans the available row width, long text areas start at a readable height, and choice-specific detail fields no longer collapse beside radio options. The correction is in `src/ui/app.css`; live screenshot review confirmed the affected controls now use the full panel width.
- Focused organizer UI verification after the layout correction: **8 passed, 0 failed** across setup UI, setup lifecycle, defaults asset serving, and panel-state persistence. A restricted-context attempt failed before tests ran because Windows denied securing the disposable test database directory; rerunning with the authorized Windows permission context passed all 8.
- Manual Admin screen pass on a disposable synthetic event: reviewed health/support, publication, roster, participant actions, appeal/closeout, audit history, submission search, and evidence-review panels. Found account-verification labels and inputs running together in roster cards; fixed with stacked labeled controls in `src/ui/admin-roster-view.js` and `src/ui/app.css`. Browser screenshots confirmed the repaired layout. Focused roster-rendering and UI-serving tests: **6 passed, 0 failed**.
- Manual Participant Reader pass on a separate in-memory signed synthetic snapshot: reviewed the event library, signed-update import, read-only status, rules slideshow and results empty state. Normal refresh and hard refresh kept the selected synthetic event and session; malformed update text was rejected with a clear verification message and no browser console errors. A newly opened tab without its own launch session correctly refused the protected import. This does not validate participant submission drafts, selected-file recovery, or app-restart recovery.
- Focused migration health UI checks: **7 passed, 0 failed**; migration status and snapshot-retention warnings are surfaced in Admin health.
- Participant Reader regression fallback: **20 passed, 0 failed, 2 skipped** across the feed server, event library, package, and reader-update tests. The initial non-elevated run was blocked by local loopback `EACCES`; the same tests passed in the already-authorized elevated test context.
- Participant Reader refresh recovery: added event-scoped, 24-hour browser-tab draft and idempotency-envelope recovery for chat, support, correction, and manual reward forms. Added storage-blocked warning, explicit retention notice, sign-out clearing, and package asset inclusion. Focused verification: **20 passed, 0 failed, 2 skipped** across recovery storage, feed serving, and package builder checks. This is same-tab/same-origin recovery only; chosen files still need re-selection and drafts do not follow a restart onto a different ephemeral port.
- Participant Reader recovery helper and package inclusion checks: **9 passed, 0 failed**; JavaScript syntax checks passed. The browser-level manual check is still blocked: desktop Chrome cannot reach this environment's temporary `127.0.0.1` server (`ERR_CONNECTION_TIMED_OUT`), while Node loopback tests succeed. The temporary server was stopped afterward.
- Uninstall behavior corrected: selecting Remove data now deletes only manifest-verified DWBOT backup bundles under the default backup folder, preserves unrelated user-added files, and explicitly says custom-location backups are kept. Updated production installer script generation and both-choice test fixtures.
- Install/uninstall verification: **17 passed, 0 failed** in isolated Windows profiles, covering installation, reinstall preserving synthetic user data, Keep data, Remove data, unrelated files, active-process protection, and invalid process records.
- Before those uninstall tests, saved and verified the actual local profile using the app's SQLite backup API: `%LOCALAPPDATA%\DWBOT\backups\pre-uninstall-verified-20261201`; its database integrity and all stored-file hashes passed. No real data was deleted. The temporary incomplete copy was removed.
- Release/install follow-up: fixed setup's first-launch status so an already-running DWBOT or a launcher that exits after starting the owner process is reported correctly. Regression coverage exercises early exit, existing-owner handoff, and detached-but-live owner detection. Final installer support suite: **12 passed, 0 failed**. An initial run in the restricted shell had four permission failures in disposable test registry/temp paths; rerunning the same suite in the authorized test context passed all 12.
- Rebuilt and installed DWBOT **0.1.12** locally. The app is running and the organizer page reports “Connected to the local DWBOT process.” The saved tournament loaded; no tournament actions or Discord posts were made.
- After the install and graceful application stop, both the pre-install snapshot and current SQLite database returned `PRAGMA integrity_check = ok`; all table row counts matched. The verified restore point remains at `%LOCALAPPDATA%\DWBOT\backups\pre-uninstall-verified-20261201`.
- Final local development artifacts were built from source commit `68c134b4d5c46e952873a2a3024421ca291f8c91`: `dist\DWBOT-Setup-0.1.12-dev-x64-20261201-153939.exe` (unsigned development installer; embedded payload and support-script hashes verified) and `dist\DWBOT-Portable-0.1.12-local-self-signed-68c134b4-20261201T203925Z.zip` (SHA-256 `33a0480865164672eb117679aa4986e8b29ab7f3e3edc66c4e320a5e0a499b80`). ZIP verification passed for all 103 signable staged files and 1,145 manifest-listed files. This local self-signed package is not publisher-trusted on other PCs, not production-qualified, and not tested under Smart App Control Enforcement.
- The actual installed package displayed an inaccurate first-launch warning before the final reporting fix was built. The latest installer containing the correction passed the synthetic regression suite and embedded-hash check, but was not run against the real profile again because the installed app was already running. The installed application itself was verified live and remains available.
- Latest full regression suite after the uninstall fix and Reader recovery change: **1,094 passed, 0 failed, 34 skipped**.
- Shutdown persistence safeguard: graceful server close now drains all accepted SQLite write-queue work after request/background producers stop and before closing the database. Synthetic unit and local-server shutdown checks: **13 passed, 0 failed**.
- Full suite after the shutdown-drain change: **1,097 passed, 0 failed, 34 skipped** (1,131 total; `npm test`, 172 seconds).
- An initial Codex browser preview could not reach its isolated loopback server and was stopped. A later, separate synthetic-session manual Reader review succeeded; detailed scope and remaining limits are recorded in the active work section below.
- Participant Reader recovery now has opt-in IndexedDB retention for selected replay/log files, preserving the idempotency key and game occurrence for safe retries after refresh. Records are event-scoped, validated against existing file limits, expire after 24 hours, and clear after confirmed upload or sign-out. User-facing copy discloses that the browser storage is not encrypted by this app. Focused tests pass; manual browser interaction, app-restart recovery, and stable-origin persistence remain pending.
- Live Discord read-only connectivity: authenticated bot account returned **HTTP 200**; no live messages or records changed.
- Preserved the full user-provided prompt in this project file.

## Active work

### Phase 1 — Reliability, recovery, and DevOps

- **Existing, audit pending:** SQLite WAL, forward migrations, write queue, transactions, atomic file writes, verified readable backups, rotating logs, single-instance lock/activation, active-session sleep guard, Discord REST retry handling, publication outbox, evidence quarantine/undo, health diagnostics, exports, and update check.
- **Pending audit:** confirm each requested behavior end to end, including clock normalization, recovery across process interruption, WAL checkpoint/compaction policy, storage locations, and user-facing error behavior. Migration safety copies cover the database file; they do not duplicate evidence artifacts because schema migrations do not rewrite those files.
- ZIP-preview launch warning implemented in the staged launcher: when the app root is within the Windows temp directory, show a warning with No as the default; the user can cancel and extract the package or explicitly continue. The detector handles nested temp folders and prefix lookalikes. It does not remove `Zone.Identifier` or bypass Windows security warnings. Path detection and staging regression tests pass; the installed 0.1.12 copy predates this source change and was not rebuilt under the current “defer packages until the final gate” instruction.
- **Pending:** verify README onboarding details against Admin workflows and complete the screen-by-screen UI audit. Both setup-format branches, the principal Admin management panels, and the Participant Reader’s signed-snapshot display have been inspected manually. Other Admin screens and Reader submission workflows remain unreviewed.

### Phase 2 — UI and editorial review

- **In progress:** review remaining Admin and Participant Reader screens, keyboard navigation, unsaved-change handling, display sizing, and visible copy. Both setup formats, principal Admin management panels, and the Reader signed-snapshot view were manually reviewed at the current display size; the two found layout defects are fixed. Actual Windows DPI changes and multi-monitor behavior remain untested. Reader submission forms and restore flows still need manual review.

### Phase 3 — Participant Reader recovery and interconnectivity

- **Existing, audit pending:** loopback-only viewer server, launch-token checks, signed snapshots, event profile store, reconnect visibility handling, and participant operation relay.
- **Implemented, manual validation pending:** selected replay/log files can be retained in browser IndexedDB after explicit consent and offered for a user-triggered retry after a refresh. The retry reuses its idempotency key and occurrence ID; files are event-scoped, size/name checked, capped at 24 hours, and removed after confirmation or sign-out. Focused Reader, persistence, and package-builder tests: **14 passed, 0 failed**. The browser file picker itself is not restorable; restored bytes are held as browser data and retried through a separate button.
- **Still pending:** establish a stable/recoverable viewer address for app restarts and manually validate the consent, refresh, retry, successful-clear, sign-out, and expiry flows in a real browser. The viewer binds port 0 by default, so storage is origin-bound and may be inaccessible after app restart.
- **Capability limit:** Discord cannot reconstruct private local evidence or submission history that was never published to Discord. Recovery must use verified backups or explicitly shared signed records; it must not imply that public Discord content is a complete backup.

### Phase 4 — Automated synthetic, interconnectivity, and soak tests

- Complete local verification after the Reader recovery change: **`npm test` 1,099 passed, 0 failed, 34 skipped** (1,133 total); **synthetic intake sweep 16/16 passed**; scoped synthetic persistence/Discord/export suite **157 passed, 0 failed, 13 skipped**; focused Reader recovery/package tests **14 passed, 0 failed**.
- **Pending:** add further deterministic fault-injection/recovery cases and run a sustained memory/resource soak. These results do not replace manual browser-flow testing or live older-tournament testing.

### Phase 5 — Live event and chaos tests

- **Read-only older-event check completed in the prior turn:** older active event resumed and its Admin view loaded through a temporary local compatibility bridge; no database change or Discord message occurred.
- **Pending:** live checks against a confirmed test destination. The only visible configured destination on the older active event was an enabled public participant hub, so do not use that destination for chaos tests, mutation loops, or test publication.
- **Pending:** exercise fault injection and conflicting writes only with disposable synthetic data or an isolated test database; do not force-kill the owner's live process.

### Phase 6 — Cleanup, commit, and release verification

- **Local development packaging complete:** source and installer correction are committed; inventory and portable signing verification pass; both the dev installer and local-self-signed portable ZIP are in `dist/` with build metadata.
- **Release limitation:** a publicly trusted signing certificate and a clean Windows 11 Smart App Control Enforcement test have not been established. The dev installer is unsigned and the ZIP uses a local self-signed certificate. Neither package is a trusted production release. Clean-machine install, upgrade, restore, and full uninstall verification remain outstanding.

## Decisions applied while following the prompt

- Preserve the current `%LOCALAPPDATA%\DWBOT\data` location for compatibility with existing records; do not rename the data directory as part of a generic prompt requirement.
- Keep user records unencrypted, consistent with the user's explicit preference, while retaining the existing current-account Windows folder permissions.
- Never remove Mark-of-the-Web streams, trust an unknown root certificate, publish tests to the active public Discord destination, or purge live records as part of routine testing.
- A local development package build and in-place install were explicitly authorized. The production signing and clean-machine/SAC release gates remain separate and incomplete.
