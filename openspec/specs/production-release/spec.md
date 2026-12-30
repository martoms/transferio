# Production release governance

## Purpose

Make each production web release and hotfix versioned, auditable and reproducible without releasing unreviewed development work.

## Requirements

### Requirement: Production version and changelog
Every pull request that delivers changes to the production `master` branch (including hotfixes) SHALL carry a new semantic version in the web package metadata and a matching changelog entry. A hotfix SHALL increment the patch component unless its scope requires another SemVer increment. Record the effective released scope and known limitations, regenerate and verify the dependency lockfile when its inputs change, and keep unrelated development features out of scoped hotfixes.

#### Scenario: Prepare a production patch
- **WHEN** a backward-compatible production fix or hotfix is prepared
- **THEN** the review contains the next unused patch version and a matching dated changelog entry describing the changes it actually contains
- **AND** the version, dependency metadata and release scope are checked together

#### Scenario: Develop-only changes
- **WHEN** code changes are merged only into `develop` or a debug/preview build is produced
- **THEN** they SHALL NOT create a production tag, GitHub Release, or production deployment
- **AND** synchronizing an already released version/changelog back to develop SHALL NOT mint a second version or release for the same hotfix

### Requirement: Verified production release identity
A production PR SHALL pass required checks and applicable approval, and its deployment SHALL be verified. Each released version SHALL have exactly one matching Git tag `v<version>` on the verified production merge commit and a matching GitHub Release. Existing tags SHALL NOT be moved or reused. Verify the tag and publication before reporting success.

#### Scenario: Successful protected production merge
- **WHEN** a production PR passes all required checks, is merged, and its intended deployment is verified healthy
- **THEN** the approved release tag and GitHub Release identify that exact master commit and matching version/changelog
- **AND** the maintainer records the PR, deployment and release links and synchronizes the web version metadata to develop without promoting unrelated code

#### Scenario: Failed deployment or partial publication
- **WHEN** a production check, deployment verification, tag creation or GitHub Release publication fails
- **THEN** stop the remaining publication steps, report the exact incomplete state and retry only the missing step after correcting the cause
- **AND** never bypass branch protections, overwrite an existing tag or issue a duplicate release to hide an error

### Requirement: Independent platform release boundaries
Web releases SHALL NOT silently change Android app versions, sign or publish Android packages, or publish Windows installers. Each platform's artifacts, versioning and approval remain separately scoped.

#### Scenario: Web-only hotfix
- **WHEN** a web production hotfix is released
- **THEN** its web metadata and GitHub Release describe only the web changes
- **AND** the Android and desktop release channels remain unchanged unless explicitly included and separately verified
