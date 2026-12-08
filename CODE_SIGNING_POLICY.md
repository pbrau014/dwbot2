# Code signing policy

## Status

DWBOT has applied for free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/). The application is pending approval; this policy does not represent an assertion of Foundation acceptance, certificate issuance, or a production signature.

The authoritative source repository is [pbrau014/dwbot2](https://github.com/pbrau014/dwbot2). Official public distributions, when approved, will be available from [GitHub Releases](https://github.com/pbrau014/dwbot2/releases). Development and unsigned review artifacts are not public production releases.

## Responsibilities

The repository owner is [pbrau014](https://github.com/pbrau014). The owner is responsible for confirming the authorized authors, reviewers, and release approvers before production signing. The proposed initial assignment is the repository owner for each role; actual SignPath memberships and permissions must be confirmed before any production request. Additional members may be assigned only by the owner.

Authors maintain source code and build configuration. Reviewers review changes from contributors without direct commit authority, including dependency changes and build configuration. Approvers manually authorize each signing request after review of the exact source revision and build artifacts. All authorized team members must use multi-factor authentication on GitHub and SignPath. These are requirements, not a claim that every account has already been checked.

## Release controls

Production signing is restricted to first-party DWBOT artifacts built from the reviewed clean revision using verifiable build provenance. Existing upstream publisher signatures are preserved; unsigned upstream components are not signed as DWBOT's own binaries. The production artifact configuration must enforce consistent product and release version metadata where supported. Signing requests require manual approval by an authorized approver.

Before publication the maintainer must confirm the dependency and license obligations, independent archive and manifest hashes, trusted timestamped signatures, and clean-machine acceptance. No development certificate is suitable for public distribution. A valid signature is not a guarantee that software is free of vulnerabilities or that Windows Smart App Control will accept all components.

## Privacy and reporting

See the [privacy notice](PRIVACY.md), including the application's local storage and network behavior. Third-party terms and privacy information are linked there.

Report signing-policy concerns to the repository owner through GitHub without including private data, and report suspected misuse of a Foundation signature using the reporting procedure in the [Foundation terms](https://signpath.org/terms). The project must cooperate with any investigation.
