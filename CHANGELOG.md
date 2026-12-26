# Changelog

This file records planned source-release notes. There are no formal versioned
Shelf releases yet. Version 0.1.0 is prepared for release review. The entries
below describe reviewed source changes, not a claim that a hosted installation
has been updated.

## 0.1.0 — release candidate (unpublished)

- **Reliability:** isolate account-specific cached responses and local storage;
  preserve backup notes when IndexedDB is unavailable or a write aborts.
- **Notebook:** preserve live selection through rerenders, group without
  duplicating content, synchronize group dragging, retain lock state after
  reload, and keep image selection and resize outlines aligned with the image.
  Maintain clipboard-independent local text formatting, find/replace, and
  persisted note titles. Allocate distinct new block identifiers at insertion.
- **Profiles and conversation handoffs:** key profile loading to the current
  request, cancel stale fetches, handle missing/unavailable profiles, and recover
  a valid pending chat target without a redundant render.
- **Quality and documentation:** full ESLint and focused security lint checks,
  automated utility/authentication regression tests, isolated browser fixtures,
  contribution, security-reporting and interface guidance, and dependency-audit
  CI. Remove two unreachable local handler definitions without changing the
  existing Settings controls or shared-view behaviour.
- **Security-related maintenance:** improve authentication configuration and
  randomness, and check dependency advisories. These notes do not certify a
  deployed service or disclose sensitive implementation details.

### Compatibility and known limitations

- Node.js 24 and npm are used for the tested local build and CI. A configured
  backend is needed for account-backed functionality; use disposable development
  credentials and data. No production migration or deployment is included.
- Existing local notes and element identifiers remain readable in the tested
  cases. Preserve independent backups; browser storage is not a guaranteed
  durable backup. Shared read-only notebook view and local restoration were
  verified on the supported path-style route. A pre-existing query-style share
  URL navigation discrepancy is documented in the isolated regression notes.
- The tests verify defined workflows, not every browser, live account operation,
  or all possible failure and security conditions. Further review is required
  before release.

See [release readiness](docs/RELEASE_READINESS.md) for exact evidence and the
separate approval and verification steps required for publication.
