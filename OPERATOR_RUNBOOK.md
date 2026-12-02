# DWBOT operator runbook

Scope: source version 0.1.12, branch dwbotV1. These instructions describe the current implementation, not a certification that a Windows release or live Discord event has passed verification.

## 1. First launch and local data

- Obtain the approved package from the release owner. Extract the entire portable ZIP to a controlled local folder before opening app/run-dwbot.cmd. For source development, use the exact Node.js and Python versions listed in README.md and run npm ci.
- Follow HOW_TO_RUN.md and CODE_SIGNING_POLICY.md. Do not bypass Windows security policy, import an untrusted root certificate, or assume a self-signed development ZIP is a public release.
- The local database and evidence belong in %LOCALAPPDATA%\DWBOT\data. Keep runtime state out of synchronized folders and the extracted package. The default backup location is %LOCALAPPDATA%\DWBOT\backups. Do not copy an open SQLite database without its transaction state; use the built-in backup.
- Keep the operator Windows account protected. DWBOT does not encrypt the database or backups. Do not share those files or copy participant information to public channels.
- Open the organizer interface, review local health and backup status, and complete the event configuration before publishing.

## 2. Discord preparation

Use a Discord application and bot you control. In the Developer Portal, set up the bot and guild installation with the bot and applications.commands scopes. Install only in an authorized server; use a dedicated test server for rehearsal. Do not grant Administrator merely to bypass a permissions failure.

The workspace permission check in src/discord/workspace-permissions.js requires Manage Channels, View Channel and Send Messages. Configure channel-specific Read Message History for the intake channel where history catch-up is enabled; check access to the particular channels used by the event. Other permissions depend on the operations and channel configuration, not a blanket Administrator grant.

The gateway identify path uses the Guilds intent. If webhook evidence intake is configured it also requests Guild Messages and Message Content; enable the privileged Message Content intent in the Developer Portal when that feature requires it and obtain any necessary Discord approval. Do not enable unrelated privileged intents just in case. Check the actual configured route and its permissions before going live.

Save bot credentials through the organizer's protected configuration workflow (Windows Credential Manager). Never put bot tokens, webhook secrets, one-use participant codes or signing private keys into screenshots, source control, backup archives, public messages or support reports. Review the token periodically and rotate it through the Developer Portal whenever compromise is suspected or a credential change is required; update the protected configuration and revalidate before resuming intake.

## 3. Organizer and participant workflow

1. Configure the event, rounds, scoring and evidence requirements. Confirm the roster and linked Discord identities; review the approved public participant view and the channels where commands, rules and updates are published.
2. Verify local health, disk space, backup recency, Discord access and the event's active rules. Rehearse using isolated test data and an authorized test server. A simulation must never publish to the real event.
3. Publish the approved event information and tell participants how to find their event using /my-events. For the participant reader, supply the event profile and either an organizer-approved live route or signed update files/text. Use a one-use private connection code only when the live route is enabled.
4. Participants use Discord commands for registration as directed, result and evidence submissions, corrections and appeals. The reader displays approved tournament information only; it does not send evidence or make administrative changes. The /my-submissions and /my-score commands help participants check the disposition of their records.
5. Review candidate score values and evidence according to the published event rules. A receipt or upload is not a ruling or accepted score. python.log is the only permitted automatic score-field candidate source; replay files and screenshots are evidence-only. OCR and automatic replay score extraction remain on hold.
6. Review pending actions, reconciliation, standings and the intended audience before publishing. Keep the final results and evidence according to the configured retention policy and ensure an appropriate backup exists.

## 4. Incident response

| Symptom | First response |
| --- | --- |
| Discord unavailable / 429 | Preserve local records. Check network and service availability; allow configured retry/backoff. Do not repeatedly press Publish. Verify pending/confirmed status before retrying. |
| 403, missing channel or deleted webhook | Review bot identity, guild and channel permissions. Restore or reconfigure the approved route before retrying. Do not bypass role checks. |
| Deadline during outage | Record UTC outage and recovery times; communicate a fair resolution under the published tournament rules. Do not silently change the deadline or fabricate a submission timestamp. |
| Reader stale/offline | Check selected event, live connection and displayed update time; reconnect via an authorized code if needed or import the latest signed update. Never replace trust information with an unverified profile. |
| Crash or forced exit | Preserve the data directory and existing backup folders. Restart normally; inspect health, pending publications and outstanding intake before resuming. Avoid manual deletion of the WAL or lock files. |
| Evidence or result discrepancy | Record the event code and submission identifier privately. Compare source evidence, review history and the published rule set; use the correction/appeal procedure, not direct database editing. |
| Storage warning | Stop unnecessary writes and check free space. Verify recent backups before any cleanup. Do not delete unverified backup folders or evidence that still needs review. |
| Suspected credential exposure | Stop affected integrations, rotate the credential in the proper service, update protected local configuration, and review the audit history. |

## 5. Backup and replacement-PC recovery

The local backup scheduler runs every six hours and retains up to five verified managed bundles. Check successful backup time and status; confirm the backup is readable before trusting it. The scheduler requires a separate local destination outside the source and active data folders; do not point it at OneDrive. If an off-device copy is needed, copy a completed bundle to an access-controlled secondary location, verify it independently and keep it outside public sharing. Remember that it contains plaintext records. A backup copied elsewhere is not automatically removed when local evidence expires.

For offline restore, close DWBOT and use the supported source command:

    npm run restore-backup -- --bundle "C:\path\to\DWBOT-Backup-YYYYMMDDTHHMMSSZ" --target "C:\path\to\new-restore-folder"

Both paths must be absolute. Choose a new, separate target folder; never overwrite the live database. The command takes the local instance lock and restores into the separate directory. Review the output and validate the restored dataset before any cutover. Keep the original files until the event, standings, evidence references and pending publications are reconciled. For a replacement PC, install an approved build and reconfigure credentials through the protected workflow. Do not assume Discord history can recreate missing local-only records or deleted evidence.

For participant recovery, use an organizer-provided profile and latest verified signed update or an authorized live connection. Use the viewer's Save this viewer and Restore last saved viewer controls for local state. Organizer data and credentials must never be included in participant packages.

## 6. Support report template

Use the organizer support bundle for sanitized diagnostics; the current bundle excludes participant records, event names, account identifiers, credentials, local paths and log contents. Inspect any additional file before sharing it. Do not post private evidence in public.

- App/package version and Windows version:
- Organizer or participant workflow:
- UTC time, event code (share privately if needed), and submission reference:
- Steps to reproduce:
- Expected behavior and observed behavior:
- Non-sensitive error code / trace ID, if available:
- Local health, recent backup status, network condition:
- Whether a retry changed the result:
- Sanitized support bundle attached:

## 7. Release and verification

The update checker defaults to stable releases. To opt into beta and release-candidate notifications, set the environment variable `DWBOT_RELEASE_CHANNEL=beta` before launching the organizer. Unset it to return to stable notifications. This changes notifications only; updates are not installed automatically. The beta channel considers up to 100 recent releases and ignores drafts.

Run the project test suite with the pinned runtime, then the authorized synthetic and live test workflows in an isolated test environment. Follow SIGNPATH_SETUP.md, SMART_APP_CONTROL_TEST.md, VIRTUALBOX_TEST.md and CODE_SIGNING_POLICY.md. A trusted signature, clean antivirus result and successful extraction each cover different checks; none alone proves production readiness. Never publish a development-signed package as a trusted production release.

Record the exact commit, test results, package SHA-256 and any unverified Windows or live-service acceptance gates. Do not include private keys, credentials, local databases, evidence or test artifacts in a release.
