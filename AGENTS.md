# DWBOT Agent Instructions
# DWBOT Project Rules & Engineering Standards
## Scope & Strict Exclusions
- **Target:** Production application source code for DWBOT, the Admin UI, SQLite WAL
database, local server, Discord integration, and Participant Reader.
- **Strictly Excluded:** Never generate documentation files (`.md`), test suites,
verification scripts, packaging/installer scripts, or features marked "on hold" in the
codebase.
## Mandatory Coding Standards
- **Zero Placeholders:** Every function, handler, migration, and UI component must be
100% implemented. Never output `TODO`, `FIXME`, `pass`, `NotImplementedError`, mock data,
or stubbed logic.
- **Preserve Working Code:** Never break, delete, or regress existing functionality or
previously implemented bug fixes.
- **Database & Concurrency:** All cross-component state flows through the canonical
SQLite WAL database using proper transaction isolation, write serialization, and
idempotency keys.
- **Windows & Storage Compliance:** Store all live databases, journals, locks, caches,
and logs in `%LOCALAPPDATA%`—never inside synchronized program folders. Store secrets in
Windows Credential Manager.
- **Encoding & Time:** Normalize all internal timestamps to UTC. Enforce UTF-8
everywhere, and write CSV exports with UTF-8 BOM for Microsoft Excel compatibility.
- **Logging & Security:** Log structured JSONL events with `trace_id` propagation and
automatic redaction of tokens, webhooks, headers, and private keys. Bind the local server
strictly to `127.0.0.1`.
- Work in the existing `C:\dwbot2` workspace. 
- Token, Context & Execution Efficiency Protocol (Mandatory for every chat turn and project action — Zero Quality Compromise):
• Batch Discovery & Single-Pass Inspection: Never run exploratory commands one by one. Combine directory discovery, symbol searches (rg / Select-String), and status checks into single compound shell calls, and read only the exact line windows needed—never full large files, lockfiles, logs, dist/, node_modules/, or venv/.
• Surgical Diffs Over Full File Rewrites: Modify existing files strictly via minimal, surgical line patches rather than regenerating whole files. Only write full files when creating brand-new modules.
• Truncate & Filter Command Output: Pipe verbose test runners, linters, and build scripts through error/summary filters (Select-Object -Last 30 / --tb=short -q) so passing boilerplate never floods your context window—inspect full tracebacks only on actual failures.
• Memoize Codebase State Within the Session: Track already-inspected files, schemas, and architectural decisions mentally during the run; never re-read a file you have already inspected or edited unless verifying a failed test.
• Silent Execution & High-Density Reporting: Eliminate all preambles, narrations, restatements of instructions, and code dumps in chat responses. Execute directly on disk and follow the silent continuation rule.
• Full Rigor, Zero Filler: Conserve tokens exclusively by eliminating redundant I/O, noisy logs, and conversational bloat—never by skipping edge cases, defensive checks, or verification gates.
