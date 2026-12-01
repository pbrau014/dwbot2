# SignPath Foundation onboarding

This repository is prepared for an application to SignPath Foundation; it is not approved or signed by SignPath. A successful application, a public release, and a real Windows 11 Enforcement-mode test are still required.

## Eligibility checks to complete before applying

1. Keep the project and all components under an OSI-approved license. This checkout's `LICENSE` is now aligned to the public GitHub default branch's Apache-2.0 license; confirm the published branch and any embedded resources still match before applying.
2. Publish the complete project source and release/build scripts. Do not publish local databases, user/event records, API credentials, `.env` files, private keys, `.pfx` files, virtual environments, runtime caches, or generated build directories.
3. Review all dependencies, embedded documents, workbook macros, and model/data assets for redistribution rights. The current runtime lock explicitly records that the exact-build game schema has no declared license; the application stage excludes that game data. Keep it excluded unless rights are established.
4. Publish a code-signing policy, product/version metadata, project ownership and maintenance contacts, and a privacy policy that identifies the app's components and data flows.
5. Publish at least one release in the exact form intended for signing and provide its provenance. SignPath reviews project reputation and can decline an application.

## Apply and configure SignPath

1. Create or use the project's public GitHub organization/repository and select the exact source branch that will be maintained. Review the public tree and license before pushing.
2. Apply through [SignPath Foundation](https://signpath.org/). Provide the public repository URL, OSI license, release artifact, maintenance history, project contacts, privacy policy, and a concise description of the product. Do not claim that SAC has passed before a clean enforcement-mode test.
3. After approval, install the SignPath GitHub App for the repository and create the project, artifact configuration, and signing policy in SignPath.
4. Configure the artifact selection to sign only project-owned files. Preserve valid upstream vendor signatures and leave unsigned third-party components unsigned. The existing generic `sign-binaries.ps1` signs all unsigned PE/PowerShell candidates and is for local/paid-certificate signing; do not use it as the Foundation policy without replacing its selection logic.
5. Add repository variables `SIGNPATH_ORGANIZATION_ID`, `SIGNPATH_PROJECT_SLUG`, `SIGNPATH_SIGNING_POLICY_SLUG`, and `SIGNPATH_ARTIFACT_CONFIGURATION_SLUG`. Add `SIGNPATH_API_TOKEN` as an Actions secret with only submitter permissions. Enable MFA for maintainers and require a reviewed, manually approved release signing request.
6. Use GitHub-hosted Windows runners and the SignPath GitHub action. Keep build and signing provenance tied to the public repository, commit, workflow run, and immutable release tag. Pin third-party Actions to reviewed commit SHAs before production use.
7. Confirm the exact output artifact and signature files, verify SHA-256 signatures and trusted timestamping, and publish a signed release with matching source tag and release notes.
8. Install that exact signed release on a clean Windows 11 VM with Smart App Control set to **On (Enforcement)**. Record the VM build, SAC status, package SHA-256, results, and Code Integrity events in `SMART_APP_CONTROL_TEST.md`.

## Current workflow boundary

`.github/workflows/release-signpath.yml` runs source checks and stages an unsigned candidate artifact. It does not submit a signing request or produce a signed installer until SignPath approves the project and the repository variables/secret and artifact policy are configured. The installer packaging currently expects all executable and PowerShell files to be trusted and timestamped; the Foundation's third-party signing restrictions require a dedicated project-owned-file policy and post-sign manifest finalization before this can become an automated signed installer pipeline.

## Important trust limits

SignPath Foundation's certificate identifies SignPath Foundation as the publisher. Foundation approval is not guaranteed, and a valid signature alone does not guarantee Smart App Control acceptance. SmartScreen reputation and Smart App Control are different controls. Test the exact final artifact on a clean Enforcement-mode Windows 11 VM.
