# DWBOT Project Rules & Engineering Standards

## Scope & Strict Exclusions
- **Target:** Production application source code for DWBOT, the Admin UI, SQLite WAL database, local server, Discord integration, and Participant Reader.
- **Strictly Excluded:** Never generate documentation files (`.md`), test suites, verification scripts, packaging/installer scripts, or features marked "on hold" in the codebase.

## Mandatory Coding Standards
- **Zero Placeholders:** Every function, handler, migration, and UI component must be 100% implemented. Never output `TODO`, `FIXME`, `pass`, `NotImplementedError`, mock data, or stubbed logic.
- **Preserve Working Code:** Never break, delete, or regress existing functionality or previously implemented bug fixes.
- **Database & Concurrency:** All cross-component state flows through the canonical SQLite WAL database using proper transaction isolation, write serialization, and idempotency keys.
- **Windows & Storage Compliance:** Store all live databases, journals, locks, caches, and logs in `%LOCALAPPDATA%`—never inside synchronized program folders. Store secrets in Windows Credential Manager.
- **Encoding & Time:** Normalize all internal timestamps to UTC. Enforce UTF-8 everywhere, and write CSV exports with UTF-8 BOM for Microsoft Excel compatibility.
- **Logging & Security:** Log structured JSONL events with `trace_id` propagation and automatic redaction of tokens, webhooks, headers, and private keys. Bind the local server strictly to `127.0.0.1`.
