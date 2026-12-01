# Code signing and release policy

## Scope

This policy applies to public Windows release artifacts for DWBOT. It does not treat local self-signed development builds as production releases.

## Release requirements

1. Release source must be public in this repository under the repository's OSI-approved Apache License 2.0 terms. Each release must identify an immutable source tag and commit.
2. A release candidate must pass the repository CI suite, runtime hash checks, stage manifest validation, binary inventory, and package verification before a signing request is created.
3. Only binaries produced and maintained by this project may be signed under SignPath Foundation's open-source program. Preserve valid upstream publisher signatures. Do not sign upstream or third-party binaries with the Foundation certificate; leave unsigned third-party files unsigned and list them in the release inventory.
4. Configure SignPath to enforce product name, version, source commit, release tag, and approved artifact paths. Reject artifacts with unknown files or paths outside the allowlist.
5. Require maintainer MFA, a code-reviewed release tag, a separate reviewer/approver, and manual approval of each signing request. Store the SignPath API token only as a GitHub Actions secret with submitter scope. Never store signing keys, tokens, PFX files, or passwords in Git.
6. Use SHA-256 file digests and RFC 3161 trusted timestamps for every signed file. Verify the resulting signature chain, timestamp, and file hashes before publishing.
7. Publish release notes, the matching source tag, the signed artifact, its SHA-256 checksum, and the binary inventory together. Retain the CI run, SignPath request/result, and verification log as release provenance.
8. Test the exact package hash on a clean Windows 11 VM with Smart App Control set to On (Enforcement). Record results and relevant Code Integrity events. A signing result alone is not a Smart App Control pass.

## Current implementation status

The local development workflow uses a user-scoped self-signed certificate and is not a release signer. The GitHub Actions workflow currently builds and uploads an unsigned candidate for onboarding review only. It does not submit a SignPath request, produce a production installer, or claim Smart App Control compatibility. The current packaging verifier requires every executable and PowerShell script to be trusted and timestamped; Foundation use requires a reviewed allowlist for project-owned files, a post-sign manifest finalizer, and a build order that does not alter signed file bytes.
