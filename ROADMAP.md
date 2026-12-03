DWBOT — Outstanding Development Roadmap
Scope: Source-code development, architecture, reliability, Discord integration, tournament administration, Participant Reader, user interface and competitive tournament operations.

Excluded: All documentation, testing, verification, production packaging, distribution and work explicitly placed on hold.

Each numbered item contains two parts: Outstanding task — Description of requirements and contents.
1. Source-code reconciliation and preparation
1.1. Source consolidation
1. Current source-code reconciliation — Consolidate applicable corrections and improvements from previous development work into the current ZIP working copy, preserving existing functionality and resolving incompatible implementations.

2. Roadmap implementation reconciliation — Compare outstanding requirements against the existing application implementation and identify functionality requiring addition, correction, completion or integration.

3. Application dependency reconciliation — Resolve dependencies and integration requirements between DWBOT, the Admin interface, SQLite, Discord, the Participant Reader and the local server.

4. Existing correction preservation — Preserve previously implemented bug fixes, reliability improvements, security corrections and functional enhancements in the authoritative working copy.

5. Working-copy consolidation — Maintain one authoritative source-code working copy and prevent accidental divergence between development versions.

6. Development dependency configuration — Configure required application runtimes, pinned dependencies, compatible libraries and development components.
2. Core architecture, reliability and infrastructure
2.1. Database architecture and persistence
1. Unified SQLite event bus — Implement a canonical SQLite WAL database connecting DWBOT, the Admin interface, the Participant Reader and the local server, providing one authoritative source for tournament information.

2. Cross-process database coordination — Implement transaction isolation, safe concurrent access, write serialization, locking, rollback and conflict prevention across application components.

3. Crash-safe database persistence — Protect tournament records against interrupted operations using durable transactions, atomic file replacement and appropriate recovery mechanisms.

4. Persistent operation journal — Maintain durable records of pending administrative actions, Discord publications and other authorized operations that modify application state.

5. Duplicate-operation prevention — Assign operation identifiers and idempotency keys to prevent repeated operations from creating duplicate records or unintended Discord publications.

6. Interrupted-operation recovery — Automatically resume, reconcile or safely roll back incomplete operations after crashes, unexpected shutdowns and recoverable communication failures.

7. Database schema management — Maintain versioned database and configuration schemas with automatic migrations, compatibility handling and pre-migration backups.

8. Database maintenance — Implement SQLite WAL checkpointing, appropriate database compaction, integrity-preserving maintenance scheduling and completed-round archival.
2.2. Application reliability and Windows integration
9. Automatic crash detection — Record application startup and clean-shutdown markers and identify incomplete previous sessions.

10. Automatic application recovery — Restore normal application operation following unexpected shutdowns, interrupted processes and recoverable internal failures.

11. Application watchdog — Monitor critical processes, background workers, application services and communication channels for unresponsive behavior.

12. Stalled-worker recovery — Automatically recover stalled or failed background workers while preserving pending operations and application state.

13. Network timeout protection — Apply bounded connection, request and response deadlines to prevent indefinite waits and frozen application interfaces.

14. Windows power-loss resilience — Preserve recoverable application and tournament state when power loss interrupts database or file operations.

15. Single-instance application protection — Prevent conflicting application instances and bring an already-running application into focus when appropriate.

16. Windows sleep management — Prevent unintended system sleep during active tournament operations and restore normal sleep behavior when those operations conclude.

17. ZIP-preview launch protection — Detect attempts to launch the application from an unextracted ZIP preview location and present an appropriate extraction prompt.

18. Windows downloaded-file handling — Handle applicable Mark-of-the-Web restrictions through safe, user-authorized procedures without weakening operating-system security.

19. Synchronized-folder isolation — Store live databases, journals, locks, caches and logs in the appropriate local application-data directory rather than inside synchronized program folders.
2.3. Time management and international compatibility
20. UTC timestamp normalization — Store and process internal event, submission, administrative and synchronization timestamps consistently in UTC.

21. Clock discrepancy protection — Prevent incorrect local computer time from improperly changing tournament deadlines, submission eligibility or event ordering.

22. Discord outage deadline protection — Apply configured deadline extensions or grace periods when qualifying Discord outages interfere with tournament operations.

23. Application-wide UTF-8 support — Standardize character encoding across file operations, subprocesses, console output, application interfaces and communication channels.

24. International participant-name support — Preserve valid Unicode names, including accented characters, Cyrillic, CJK, Arabic and emojis, throughout supported workflows.

25. Microsoft Excel-compatible exports — Generate CSV exports with appropriate UTF-8 BOM encoding and consistent international-character handling.
2.4. Logging, diagnostics and auditing
26. Centralized structured logging — Implement consistent JSONL diagnostic logging across DWBOT, the Admin interface, the local server and the Participant Reader.

27. Automatic log rotation — Manage diagnostic log sizes, retention limits, file rotation and buffered-write completion.

28. Sensitive-information redaction — Prevent Discord tokens, webhook credentials, authorization headers, private keys and sensitive personal information from appearing in diagnostic records.

29. End-to-end transaction tracing — Generate and propagate unique trace_id identifiers across applicable administrative actions, server operations, database changes and Discord communication.

30. Administrator audit trail — Record administrative changes with timestamps, responsible identities, affected records, transaction identifiers and appropriate before-and-after information.

31. Application session diagnostics — Record startup, shutdown, runtime version, schema version, operating-system information and active service-port details.

32. Discord communication diagnostics — Capture applicable API latency, rate-limit conditions, gateway disconnections, reconnection activity and synchronization recovery information.

33. Diagnostic event consistency — Standardize event names, severity classifications, timestamps, transaction identifiers and error categories across application components.
2.5. Backup, restoration and retention
34. Automatic rolling backups — Maintain durable, rotating application-state backups according to configured retention limits.

35. Backup scheduler reliability — Coordinate scheduled backups, maintenance operations and concurrent backup requests without deadlocks or unintended interference.

36. Backup integrity metadata — Include appropriate version, event identity, timestamp and integrity information in generated backups.

37. Optional secondary backup synchronization — Allow users to configure additional backup destinations, including suitable cloud-synchronized folders and removable storage.

38. Unavailable backup-destination handling — Gracefully defer secondary backups when the configured destination is unavailable without interrupting normal tournament operations.

39. Completed-round archival — Automatically archive completed rounds while preserving historical standings, results and applicable audit information.

40. Archive retention management — Apply configured retention rules to obsolete archives and associated application data.

41. Controlled workspace reset — Provide administrative controls for clearing or resetting selected application workspaces with appropriate confirmation and recovery safeguards.
2.6. Application update infrastructure
42. Dependency version management — Maintain compatible, pinned third-party application dependencies for consistent installation and operation.

43. Stable and Beta release channels — Support distinct Stable and Beta release channels with appropriate version identification and channel selection.

44. Release notification management — Detect applicable newer releases and display non-blocking update notifications.

45. Release notification resilience — Handle unavailable release services, malformed responses, oversized responses, network timeouts and clock discrepancies without disrupting the application.
3. Discord integration and tournament administration
3.1. Discord communication
1. Discord API compliance — Implement required gateway intents, permission handling, interaction acknowledgment, message-length controls and API response handling.

2. Discord rate-limit management — Handle HTTP 429 responses, retry intervals, temporary server errors and exponential retry backoff.

3. Discord response protection — Safely handle malformed, incomplete, oversized and improperly encoded API responses.

4. Discord channel management — Maintain valid tournament channel configurations and detect deleted, inaccessible or incorrectly configured channels.

5. Automatic channel recovery — Provide controlled recovery and channel rebinding when configured Discord channels become unavailable.

6. Webhook recovery — Detect invalid or unavailable webhooks and restore applicable communication through authorized reconfiguration.

7. Discord mention protection — Restrict unintended mass mentions and unauthorized role notifications using explicit allowed-mention settings.

8. Discord reconnection recovery — Restore gateway communication and reconcile missed applicable tournament activity after temporary disconnections.
3.2. Discord permissions and participant commands
9. Role-based command authorization — Restrict administrative Discord commands to appropriately authorized users and roles.

10. Unauthorized command handling — Provide private, concise permission-denial responses without exposing protected administrative information.

11. Multi-administrator conflict prevention — Prevent conflicting tournament changes when multiple administrators operate concurrently.

12. Participant /status command — Provide private access to current tournament status, applicable round information and deadline countdowns.

13. Participant /receipt command — Provide private confirmation of accepted submissions using available transaction identifiers, timestamps and file checksums.

14. Discord state consistency — Keep applicable Discord commands and published information consistent with authoritative tournament records.
3.3. Tournament governance
15. Manual judge score overrides — Allow authorized administrators to adjust applicable scores while preserving the original information and recording the change.

16. Participant disqualification management — Support authorized disqualifications and their effects on tournament standings and progression.

17. Dropped-round management — Support authorized exclusion of applicable rounds from tournament calculations.

18. Tie-breaker annotations — Allow administrators to record and display explanations for applicable tie-breaker decisions.

19. Administrative adjustment indicators — Clearly identify administrator-adjusted results and relevant explanations in participant-facing displays.

20. Participant anonymization — Provide a controlled operation that replaces applicable identifying information while preserving historical tournament mathematics.

21. Tournament historical integrity — Preserve valid historical standings, brackets and results when administrative corrections or privacy operations occur.
3.4. Administrator operational tools
22. First-run administrator onboarding — Provide a guided configuration workflow covering required application setup and tournament prerequisites.

23. Live Discord connection controls — Provide an administrator-accessible operation for establishing and checking configured Discord connectivity and permissions.

24. Windows credential storage — Store applicable application credentials using protected Windows credential-management facilities.

25. Isolated simulation mode — Allow administrators to rehearse tournament operations without modifying live tournament information or publishing unintended Discord messages.

26. Simulation mode identification — Clearly distinguish simulated activity from live tournament activity throughout applicable interfaces.

27. Automated go-live prerequisites — Prevent live tournament activation when required configuration, permissions, channels, storage or pending-operation conditions remain unresolved.

28. Self-healing health and repair controls — Provide administrative operations for resolving recoverable application, synchronization and configuration problems.

29. Live operational metrics — Display useful information about uptime, synchronization delay, pending operations, backup recency and connection health.

30. Searchable diagnostic and audit interface — Provide filtering and searching of relevant diagnostic and administrative records.

31. Redacted support-bundle export — Generate appropriately sanitized diagnostic archives without exposing protected credentials or unnecessary personal information.

32. Participant data export — Provide CSV and JSON exports containing appropriately authorized tournament and participant information.

33. Windows export-location fallback — Redirect exports to a suitable application-controlled location when the selected destination is inaccessible.

34. Participant invitation configuration export — Generate non-secret configuration files containing the information required for supported participant onboarding.

35. Application update interface — Display applicable release notifications without interrupting active tournament operations.
4. Participant Reader and application interconnectivity
4.1. Local server security and availability
1. Localhost binding protection — Restrict the Participant Reader's local server to the appropriate loopback interface.

2. Cross-origin request protection — Restrict browser-origin access and prevent unauthorized cross-site requests to applicable local endpoints.

3. Local session authorization — Apply appropriate session validation to supported local application-management operations.

4. Dynamic port discovery — Automatically select an available port from the configured range when the preferred local port is occupied.

5. Runtime port persistence — Maintain accurate active-port information so application components can locate the local server.

6. Local server restart recovery — Restore previously persisted tournament information and normal Reader operation following local server restarts.
4.2. Tournament information synchronization
7. Automatic tournament snapshot persistence — Save verified tournament snapshots locally so that application restarts do not erase previously received information.

8. Sequence-versioned synchronization — Assign monotonically increasing sequence identifiers to tournament updates and reject stale or conflicting information.

9. Tournament snapshot integrity — Enforce applicable hash, signature, schema and event-identity requirements before accepting tournament updates.

10. Incremental delta synchronization — Synchronize changed tournament information without unnecessarily transferring unchanged records.

11. Cross-component state coordination — Maintain consistent tournament information across DWBOT, Admin, Discord, the local server and the Participant Reader.

12. Missed-update recovery — Automatically reconcile tournament changes missed during temporary communication interruptions.

13. Out-of-order update protection — Prevent delayed or duplicated updates from replacing newer verified tournament information.

14. Malformed profile recovery — Provide controlled handling of previously stored malformed tournament profiles while preserving legitimate records.

15. Public signing-key protection — Prevent private signing-key material from being accepted or exposed through participant-facing profile information.
4.3. Connection monitoring and recovery
16. Connection heartbeat monitoring — Maintain lightweight monitoring of applicable communication channels and synchronization activity.

17. Connection status indicators — Display clear connection, offline, recovery and synchronization states.

18. Automatic reconnection — Restore applicable communication automatically following recoverable network interruptions.

19. Browser tab-wake synchronization — Refresh applicable tournament information when participants return to previously inactive browser tabs.

20. Multiple-tab coordination — Coordinate Reader state across multiple browser tabs without redundant updates or conflicting local state.

21. Browser refresh recovery — Preserve applicable Reader settings and previously verified tournament information when browser pages are refreshed or reopened.
4.4. Replacement-PC and disaster recovery
22. Automatic Discord history reconstruction — Recover available tournament information from authorized Discord history when an installation has no existing local records.

23. Chronological tournament reconstruction — Restore available tournament profiles, rounds, standings, results and submission history in their correct chronological order.

24. Replacement-PC recovery — Restore applicable tournament information after hardware failure, computer replacement or loss of local application data.

25. Portable JSON backups — Maintain a human-readable backup format containing the information required for supported recovery operations.

26. One-click backup export and import — Provide straightforward backup-saving and restoration controls in applicable interfaces.

27. Backup compatibility handling — Reject incompatible backup formats and prevent stale or unrelated backup information from overwriting valid tournament records.

28. Replacement-device recognition — Allow authorized users to transition to replacement computers while preserving applicable tournament history.

29. Disaster-recovery reconciliation — Reconcile restored records with newer authoritative tournament information.

30. Recovery completeness reporting — Clearly identify recovered information and historical records unavailable from existing recovery sources.
4.5. Participant Reader diagnostics
31. Browser diagnostic logging — Record relevant browser errors, connection interruptions, recovery activity and synchronization failures.

32. Browser log rotation — Apply appropriate file-size and retention limits to browser diagnostic records.

33. Browser diagnostic correlation — Associate browser diagnostic records with applicable server-side transaction identifiers.

34. Participant diagnostic export integration — Include appropriately redacted browser diagnostic information in supported support-bundle exports.
5. User interface, organization, accessibility and usability
5.1. Administrator workflow
1. Complete administrator workflow organization — Arrange administrative operations logically from initial setup through tournament configuration, acceptance, activation, operation and completion.

2. Unified administrator setup interface — Present applicable tournament configuration options within one coherent setup workflow.

3. Progressive configuration disclosure — Reveal dependent configuration options only when preceding selections make them applicable.

4. Decision-tree organization — Organize related decisions and configuration dependencies into a logical sequence.

5. Required-information prioritization — Position required inputs, unresolved prerequisites and immediate administrative decisions prominently.

6. Primary-action prioritization — Make the next applicable administrative operation easy to identify.

7. Secondary-information organization — Place historical, read-only and reference information in appropriate secondary or collapsible sections.

8. Setup progression visibility — Clearly identify completed configuration requirements, remaining requirements and the next available operation.

9. Development-information removal — Hide unnecessary internal implementation details and developer-oriented information from normal application screens.

10. Extraneous-text removal — Remove repetitive, unnecessary and non-actionable interface text.

11. Concise interface instructions — Use short, clear explanations for required inputs, unavailable operations and corrective actions.
5.2. Visual consistency and layout
12. Consistent visual hierarchy — Standardize headings, control prominence, action placement and information grouping.

13. Consistent layout and spacing — Apply uniform margins, padding, alignment and section spacing.

14. Related-control grouping — Place related settings and actions together in clearly organized sections.

15. Required-field identification — Distinguish mandatory inputs from optional inputs.

16. Consistent action placement — Position primary, secondary, cancellation and destructive actions predictably.

17. Persistent primary-action controls — Keep important actions accessible when navigating lengthy configuration screens.

18. Responsive interface layout — Support applicable window sizes without clipped controls, overlapping content or unnecessary horizontal scrolling.

19. Windows high-DPI compatibility — Maintain appropriate layout and readability at supported Windows display-scaling settings.

20. Multi-monitor compatibility — Prevent saved window positions from leaving application windows inaccessible following display changes.
5.3. Accessibility and navigation
21. Screen-reader accessibility — Provide meaningful accessible labels, names and announcements for applicable interface controls.

22. Logical keyboard navigation — Ensure keyboard focus follows the intended operational sequence.

23. Visible keyboard focus — Clearly indicate the currently focused control.

24. Keyboard shortcuts — Support appropriate shortcuts for navigation, searching, cancellation, undo and common operations.

25. Colorblind-safe indicators — Communicate status and warnings using text or symbols in addition to color.

26. Accessible live-status announcements — Communicate meaningful connection and synchronization changes to assistive technologies.
5.4. Error prevention and state preservation
27. Non-destructive quarantine — Provide reversible handling of records requiring administrative review.

28. Undo functionality — Allow supported operations to be safely reversed while preserving audit information.

29. Unsaved-change protection — Warn users before leaving applicable screens containing unsaved changes.

30. Persistent interface preferences — Restore applicable window positions, panel configurations and interface settings.

31. Clear validation feedback — Explain invalid or incomplete inputs using concise, actionable messages.

32. Destructive-operation confirmation — Require appropriate confirmation before operations that permanently alter or remove information.

33. Recoverable-error presentation — Replace unexplained technical errors with useful corrective actions.
5.5. Interface language and usability
34. Spelling and grammar correction — Correct spelling, grammar, punctuation and capitalization throughout user-facing interfaces.

35. Terminology consistency — Standardize labels and terminology across DWBOT, Admin, Discord and the Participant Reader.

36. Error-message clarity — Replace vague or unnecessarily technical error messages with concise explanations.

37. Instructional text consolidation — Remove redundant explanations and retain only information needed to complete the applicable operation.

38. Organizer workflow simplification — Reduce unnecessary steps and confusing interactions throughout tournament administration.

39. Participant workflow simplification — Improve clarity, accessibility and ease of use within the permitted Participant Reader functionality.

40. Interface consistency refinement — Resolve inconsistencies in screen appearance, terminology, navigation and operational organization.
6. Competitive tournament mechanics and operations
These tasks apply only where consistent with the intended tournament model. They do not automatically authorize new tournament formats or changes to established competition rules.
6.1. Tournament configuration
1. Tournament format configuration — Provide coherent configuration of supported tournament formats and their applicable options.

2. Roster and team-size configuration — Support applicable individual and team configurations, roster limits and participant eligibility requirements.

3. Tournament rule configuration — Organize available tournament rules and configuration options into a consistent administrative workflow.

4. Participant check-in management — Support applicable check-in windows, eligibility requirements and attendance handling.

5. Submission-limit configuration — Support applicable submission caps, deadlines and other configured participation restrictions.
6.2. Brackets and tournament progression
6. Single-elimination brackets — Support bracket generation, advancement, elimination and final placement.

7. Double-elimination brackets — Support winner and loser brackets, elimination conditions and applicable grand-final reset behavior.

8. Swiss tournament pairings — Support appropriate pairing logic, repeat-match prevention and applicable balancing rules.

9. Round-robin scheduling — Support matchup generation, standings calculations and tournament progression.

10. Ladder and cumulative-points formats — Support applicable ranking, scoring and progression mechanics.

11. Multistage tournament progression — Support transitions between qualifying stages, group stages and applicable playoff stages.

12. Odd-participant-count handling — Manage incomplete pairings and uneven participant counts.

13. Bye assignment — Apply configured bye-assignment rules and associated scoring consequences.

14. Late participant entry — Handle permitted late entries without invalidating existing tournament records.

15. Participant withdrawal management — Handle withdrawals and dropouts while preserving applicable historical results and remaining tournament progression.
6.3. Seeding and pairing fairness
16. Initial participant seeding — Support applicable ranking-based and configured initial seeding methods.

17. Round-by-round reseeding — Apply configured reseeding rules during tournament progression.

18. Bracket seed distribution — Support applicable folded, snake and other configured bracket-placement methods.

19. Matchup distribution controls — Reduce unintended concentration of participants from the same clan, group or timezone where the tournament rules permit.

20. Manual seed adjustments — Allow authorized administrators to adjust seed placement while preserving appropriate audit information.

21. Auditable randomized draws — Support reproducible randomized selections when tournament rules require randomization.
6.4. Scoring and standings
22. Tournament scoring calculations — Implement applicable points, wins, losses, draws and configured scoring formulas.

23. Best-N-of-M scoring — Support applicable dropped-score and best-result counting rules.

24. Forfeit and no-show handling — Apply configured scoring and progression consequences for forfeits and absences.

25. Head-to-head tie-breakers — Apply applicable head-to-head calculations when resolving tied standings.

26. Opponent-strength tie-breakers — Support configured Buchholz, opponent match-win percentage or related calculations.

27. Point-differential calculations — Calculate and apply point differentials where required by tournament rules.

28. Unresolved-tie handling — Support applicable playoff or administrative procedures for ties that remain unresolved.

29. Tie-breaker precedence — Apply configured tie-breakers in the required sequence.

30. Participant scoring transparency — Display understandable score components and applicable standings calculations.

31. Mid-tournament rule changes — Support appropriately authorized changes to applicable scoring or tournament rules.

32. Retroactive standings previews — Display the effects of proposed scoring changes before authorized administrators commit changes to existing standings.
6.5. Tournament integrity and participant recovery
33. Submission metadata handling — Apply permitted metadata, timestamp and round-association controls without implementing functionality placed on hold.

34. Duplicate submission identification — Use permitted identifiers or file checksums to identify duplicate records requiring administrative attention.

35. Suspicious-submission handling — Flag questionable submissions for authorized review without automatically applying unsupported penalties.

36. Participant mistake recovery — Support permitted correction, amendment or resubmission procedures under existing tournament rules.

37. Dispute and appeal management — Provide applicable procedures for recording, reviewing and resolving participant disputes.

38. Administrative decision transparency — Communicate authorized decisions affecting participant standings or tournament results.
6.6. Tournament scheduling and completion
39. Automated deadline reminders — Send configured reminders for upcoming tournament deadlines.

40. Missing-participant notifications — Provide administrative controls for identifying and notifying participants with outstanding obligations.

41. Notification frequency management — Prevent excessive or repetitive tournament notifications.

42. Round recap generation — Produce applicable round summaries, standings changes and rank-movement updates.

43. Final standings management — Finalize completed tournament results and prevent unintended subsequent changes.

44. Final podium announcements — Generate appropriate championship results and placement announcements.

45. Championship archive generation — Export completed tournament information in supported HTML, Markdown, CSV or other applicable formats.

46. Historical tournament preservation — Preserve completed tournament records and associated results for future reference.
6.7. Participant onboarding and connectivity
47. Participant onboarding — Provide a straightforward onboarding workflow for supported participant functions.

48. Tournament rule presentation — Present applicable tournament formats, rules and scoring information in language understandable to nontechnical participants.

49. First-launch network diagnostics — Identify applicable Discord connectivity and local communication problems during initial application setup.

50. Windows Firewall and antivirus guidance — Provide actionable interface guidance for resolving relevant connectivity restrictions without unnecessarily reducing operating-system security.

This roadmap contains 6 sections and 210 numbered development tasks. All documentation, testing, verification, production packaging, distribution and work placed on hold have been excluded. This is a planning revision only; no project files have been modified
