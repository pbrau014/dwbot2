# DWBOT

DWBOT is a Windows desktop application for tournament administration. It provides a local organizer interface, SQLite storage, Discord integration, and a participant viewer for published tournament information and organizer-enabled participant workflows.

## Getting started

The supported packaged application is the recommended way to run DWBOT. The repository is the development source and is not itself a signed production installer.

For development, use Windows x64, Node.js **26.13.1**, and Python **3.15.2** for runtime packaging. Install the locked Node dependencies with `npm ci`, then start the organizer interface with `npm start`. Open a separate terminal for `npm run start-participant-viewer` when testing the participant viewer. Stop either process with **Ctrl+C**; the organizer app also provides its normal close action. `npm run status` reports local database and storage health without printing credentials.

Run the regular checks with `npm test`. Run adversarial submission and recovery fixtures with `npm run test:synthetic`. These tests use generated data and temporary databases; they do not need a live tournament or Discord test messages.

## Keeping participant features available

Keep DWBOT open on this PC during the event for live participant features such as Discord commands, live updates, participant messaging, and evidence submissions. The installer does not enable AutoStart, so start DWBOT manually after signing in to Windows. To uninstall it, open **Windows Settings > Apps > Installed apps**, select **DWBOT**, and choose whether to keep local tournament data.

## Discord connection

Connect the bot through the organizer setup screens and use their connection and permission checks. DWBOT stores the bot credential through Windows Credential Manager on supported Windows installations; it does not need to be copied into source files, `.env` files, command arguments, or logs.

The bot uses the minimum Discord Gateway intents required for the enabled features. Guild discovery needs the `Guilds` intent. Replay intake uses `GuildMessages` and the privileged `Message Content` intent when that intake feature is enabled. Discord's Developer Portal must allow any privileged intent the selected feature needs. Give the bot only the server and channel permissions shown by the in-app permission check; channel creation and message publishing are optional organizer actions and are not needed for a read-only participant viewer.

If Discord reports missing permissions, check the bot's role and the selected channel's overrides in Discord, then rerun the DWBOT permission check. A bot administrator role does not override every channel-specific or application-command setting.

## Participant viewer

The participant viewer runs locally and binds its web server to loopback on this computer. Choose a tournament profile supplied by its organizer. Depending on the organizer's setup, load the latest signed update shared through Discord or connect with a private one-use code to the organizer's read-only gateway. A signed update is verified against the public key in the organizer-provided profile.

The viewer does not read Discord messages automatically. It does not scan game folders unless a participant explicitly chooses the supported folder/file control. Follow the visible evidence checklist and privacy notice before sending files. If a connection drops, the last verified tournament view remains visible when available; reconnect or import a newer signed update to refresh it. Text drafts and unresolved send-request IDs are kept in the browser tab's session storage for up to 24 hours and can return after a page refresh at the same viewer address. Signing out clears all drafts; a confirmed request clears its sent text. Browser storage may be blocked; the viewer displays a warning when draft saving fails. Selected files are not saved and must be chosen again after a refresh. Because the viewer currently uses a temporary local port, session drafts do not follow a viewer restart that opens at a different address. Private files that were never delivered to DWBOT cannot be reconstructed from a browser refresh or from public Discord posts.

## Local data, backups, and restore

By default, organizer data is stored under `%LOCALAPPDATA%\DWBOT\data`. The database and evidence files are stored locally as **unencrypted** data, protected by the current Windows account's folder permissions. An administrator may set `DWBOT_DATA_DIR` to another absolute local path. DWBOT refuses source-tree and OneDrive-synchronized data locations because synchronization can cause database conflicts or corrupt a live database.

DWBOT creates verified plaintext backup bundles in `%LOCALAPPDATA%\DWBOT\backups` by default and retains the five most recent managed bundles. Backups contain the database and referenced evidence files. Keep the backup folder private and copy it to another trusted local or removable storage location if you need protection from disk failure; a backup on the same disk is not an off-device backup. Do not edit files inside a backup bundle.

Before applying pending database migrations, DWBOT creates a consistent SQLite safety copy under `%LOCALAPPDATA%\DWBOT\data\migration-backups`. It verifies the copy and refuses to migrate if it cannot create one. The newest five migration safety copies are retained. These are database-only rollback snapshots; managed full backup bundles also include referenced evidence files.

Restore creates a separate new data profile and does not overwrite the live profile. In a development checkout, use `npm run restore-backup -- --bundle "<absolute backup folder>" --target "<new absolute data folder>"`. Verify the restored profile before switching to it. Never point two running DWBOT instances at the same data directory.

## Health checks and support

Use the in-app health and backup status before reporting an issue. The diagnostics-only support bundle omits credentials and participant evidence; review it before sharing. Include the DWBOT version, the relevant time in UTC, the screen or action that failed, and whether Discord was connected. Do not post bot tokens, one-use viewer codes, private participant files, or full local paths in public support channels.

If the participant view looks stale, use **Refresh** while online or import the newest signed update. If the owner gateway is unavailable, confirm the organizer application is running and connected, then ask the organizer for a fresh one-use code when required. If backup health is in an error state, resolve the reported storage issue before accepting more submissions.

## Release status

The public GitHub default branch and this checkout use the Apache License 2.0. The exact-build game schema remains excluded because its redistribution rights are unresolved. See [CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md), [SIGNPATH_SETUP.md](SIGNPATH_SETUP.md), and [HOW_TO_RUN.md](HOW_TO_RUN.md) for the current signing and portable-package limits. The development ZIP is self-signed and is not a Smart App Control-qualified release. No clean Windows 11 Smart App Control Enforcement test has established release compatibility.

Do not commit local databases, participant records, credentials, `.env` files, private keys, `.pfx` files, virtual environments, runtime caches, test outputs, or generated installer artifacts.
