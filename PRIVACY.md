# DWBOT privacy notice

**Version:** 0.1.4 local development package
**Last reviewed:** 2026-12-01

This notice describes the DWBOT Windows local client based on its current source and packaging configuration. It must be reviewed with the release owner and updated with a support contact and applicable legal entity before public distribution.

## Information DWBOT stores

DWBOT stores the information an organizer or participant enters or imports to operate an event. Depending on enabled features, this can include event and tournament settings, participant names and game/Discord identifiers, schedules, submitted results, score inputs and calculations, review and correction history, screenshots or other evidence, application logs, and local backups. The application also stores operational state needed to resume work.

By default, program files are installed under `%LOCALAPPDATA%\Programs\DWBOT`. The local database and evidence are stored under `%LOCALAPPDATA%\DWBOT\data`; startup and installer logs are stored under `%LOCALAPPDATA%\DWBOT\data\logs`, capped at 5 MiB per file, with no more than three files retained per log stream. Rolling backups are stored separately under `%LOCALAPPDATA%\DWBOT\backups`. Exports are created only when an organizer requests an export. The organizer web interface binds to the local loopback address and opens in the default browser. Normal installation and use do not require administrator privileges.

Credentials used by configured integrations are stored through Windows Credential Manager. They are not intended to be written into application configuration files or included in backups. **DWBOT data and backup files are not encrypted by the application.** Protect the Windows account and backup locations accordingly. A person with access to the Windows profile or an exported backup may be able to read its contents.

## Information sent to other services

DWBOT is local-first. Network transmission depends on the integrations and event features the organizer configures. When enabled, the application may communicate with Discord services to validate or use a bot credential, read configured event/server information, and perform explicitly requested event actions such as publishing. The administrator screen also makes a non-blocking request to the DWBOT GitHub Releases API to check for a newer stable version; that request sends standard network metadata such as the computer’s IP address, but no event data or credentials. Optional participant access or remote connectivity features can use the organizer-selected local gateway/tunnel or signed-update delivery path. The application makes local loopback requests between its own processes and browser; those requests are not sent to a public service unless the organizer separately configures a remote route.

Do not enter participant or event information unless you have permission to process and share it with the selected services. Check the privacy terms of any service to which you choose to send information. The application source does not implement a first-party analytics or advertising feature; this statement is limited to the application code and is not a guarantee about third-party services, dependencies, or Windows itself.

## Retention and deletion

Event data remains on the computer until the organizer deletes it or chooses the data-removal option during uninstall. Uninstalling while keeping data leaves the local data directory in place. Requested participant roster exports are saved to Desktop, then Documents, with `%LOCALAPPDATA%\DWBOT\Exports` as the fallback when Windows blocks the first locations. Backups are retained according to the local backup policy and may contain readable copies of application records. Deleting a local record does not delete copies already exported, backed up, or sent to an external service.

## Security and access

Use a password-protected Windows account, keep Windows and DWBOT updated, restrict access to the profile and backup folders, and keep backups in a location you control. Do not share installer logs or diagnostic bundles without checking them for personal or event information.

## Contact and release review

Before public release, the publisher must add a monitored privacy/support contact and confirm the applicable retention, jurisdiction, and legal-entity details. No contact information has been invented in this repository.
