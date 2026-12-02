# DWBOT Agent Instructions

Use `PROJECT_EXECUTION_RULES.md` as the current project working rules and `MASTER_PRODUCTION_ROADMAP_STATUS.md` as the progress record. The previous project instruction set has been superseded.

Continue automatically from each roadmap task to the next. Omit routine progress updates, milestone announcements, and result summaries in this chat and for project work. Communicate only when required or when a decision or blocker needs the user's attention.

Work in the existing `C:\dwbot2` workspace. Follow the roadmap, preserve real user data, test changes before declaring them complete, and report unavailable access or unrun checks honestly. Keep app data unencrypted as requested. Use isolated synthetic Discord destinations for mutation and failure testing; do not inject destructive tests into public tournament channels or records. Build packages only when package behavior needs verification or the user asks for a package.

Token, Context & Execution Efficiency Protocol (Mandatory for every chat turn and project action — Zero Quality Compromise):
• Batch Discovery & Single-Pass Inspection: Never run exploratory commands one by one. Combine directory discovery, symbol searches (rg / Select-String), and status checks into single compound shell calls, and read only the exact line windows needed—never full large files, lockfiles, logs, dist/, node_modules/, or venv/.
• Surgical Diffs Over Full File Rewrites: Modify existing files strictly via minimal, surgical line patches rather than regenerating whole files. Only write full files when creating brand-new modules.
• Truncate & Filter Command Output: Pipe verbose test runners, linters, and build scripts through error/summary filters (Select-Object -Last 30 / --tb=short -q) so passing boilerplate never floods your context window—inspect full tracebacks only on actual failures.
• Memoize Codebase State Within the Session: Track already-inspected files, schemas, and architectural decisions mentally during the run; never re-read a file you have already inspected or edited unless verifying a failed test.
• Silent Execution & High-Density Reporting: Eliminate all preambles, narrations, restatements of instructions, and code dumps in chat responses. Execute directly on disk and follow the silent continuation rule.
• Full Rigor, Zero Filler: Conserve tokens exclusively by eliminating redundant I/O, noisy logs, and conversational bloat—never by skipping edge cases, defensive checks, or verification gates.
