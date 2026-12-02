# DWBOT

DWBOT is a Windows desktop application for managing tournament events. It provides an organizer interface, a participant-facing reader, local event storage, and pinned Node.js/Python runtimes for supported workflows.

## Permanent development hold — OCR and game replay parsing

Effective December 2, 2026, further development of OCR (including screenshot recognition and OCR-provider integration) and World of Warships replay parsing is permanently on hold. Do not schedule feature expansion, parser/schema or catalog compatibility work for replay extraction, OCR accuracy improvements, or feature-specific qualification as active development tasks. These capabilities are not requirements for advancing unrelated release work and must not be advertised as production-qualified. Preserve existing implementations, evidence, and historical test results; existing regression tests may remain in the general test suite. The hold does not apply to ordinary screenshot/evidence submission, manual result entry and verification, or Discord Gateway recovery of missed messages. This is a development/documentation decision, not a runtime disablement. Only an explicit project-owner decision may supersede it.

## Build and test

- Requires Windows x64, Node.js 26.13.1, and Python 3.15.2 for runtime packaging.
- Install locked dependencies with `npm ci` and run the test suite with `npm test`.
- The Windows runtime/app staging and installer scripts are under `scripts/`.
- `SIGNPATH_SETUP.md` describes the free open-source signing application and the current onboarding gates.
- `HOW_TO_RUN.md` explains the local portable development ZIP. It is self-signed and is not a Smart App Control-qualified release.
- `VIRTUALBOX_TEST.md` documents the manual VirtualBox workflow for checking the portable package and (when available) a trusted signed installer. No clean VM test has established Smart App Control Enforcement compatibility yet.

## Release status

The public GitHub default branch and this checkout now use Apache License 2.0. The exact-build game schema remains excluded because its redistribution rights are unresolved. See `CODE_SIGNING_POLICY.md` and `SIGNPATH_SETUP.md` before preparing a public signed release.

Do not commit local databases, participant records, credentials, `.env` files, private keys, `.pfx` files, virtual environments, runtime caches, test outputs, or generated installer artifacts.
