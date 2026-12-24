# First source-release readiness (draft)

**Status: unpublished.** The notes and procedure prepare a future first tagged
source release. They do not authorize a tag, GitHub release, repository
visibility change, deployment or public security claim. The planned version
`0.1.0` is a proposal; approval and compatibility review are still required.
The frontend currently has a private package manifest version `0.0.0` and the
server manifest says `1.0.0`. Those internal values are not evidence of a Shelf
source release, and this documentation does not change them. There were no
remote tags when the source evidence below was collected.

## Verified source baseline

| Evidence | Result |
| --- | --- |
| Tested source revision | `71478d30c3d5bdec6fb4eaa6a28b72c74543f37e` |
| GitHub CI | Run 7, success — all four jobs passed ([workflow run](https://github.com/gauravkangale/shelf/actions/runs/51602151845)) |
| Regression tests and frontend build | 32 tests passed; build succeeded |
| Full ESLint | 0 errors, 0 warnings |
| Focused security lint | Passed |
| Dependency audit | High/critical CI gate passed; this does not prove absence of other issues or future advisories |
| Browser verification | 49 notebook checks and 11 settings/shared-view checks passed on the tested source. Earlier synthetic profile and chat handoff checks each passed 7 assertions; the relevant application code was unchanged in subsequent editor/settings review. |
| Deployment | No deployment was performed by these checks; the source revision has not been verified against the live app |

The CI workflow verifies the source and builds frontend assets; it does not
publish a release or deploy the app. The linked CI run is accessible to
repository collaborators while the repository remains private.

## Test procedures and scope

From a fresh checkout, using Node.js 24 and npm, run the commands in
[CONTRIBUTING.md](../CONTRIBUTING.md). For isolated browser testing, use fresh
loopback origins and only synthetic data, following the [notebook checks](EDITOR_REGRESSION.md),
[profile and chat checks](PROFILE_REGRESSION.md), and [settings/shared-view checks](SETTINGS_SHARED_REGRESSION.md).
Never use live accounts, credentials or production storage for tests.

Optional local measurement of **loaded unit-test modules only**:

```sh
node --test --experimental-test-coverage tests/*.test.js
```

On the baseline revision above the command passed all 32 tests, reporting
96.03% lines, 90.38% branches and 94.12% functions across the seven files it
actually reported (six application modules and the security-lint config).
There are 52 tracked JavaScript modules under `src/` and `server/`; unexecuted
modules, browser markup, service integration and complete production behaviour
are outside that coverage report. Do not present these percentages as overall
project coverage or proof that every major feature has automated tests.
Browser fixtures are repeatable locally, but not currently a CI browser job.

## Before a version is tagged

1. Obtain and record maintainer approval of the release content and proposed
   version; publication and production deployment are separate decisions. Keep
   the repository private until its visibility is explicitly cleared.
2. Review the complete exact candidate, all intended files, the first release's
   scope, third-party licenses and private-data exposure. Ensure no credentials,
   runtime configuration, database or personal records are included. Review
   historical exposure separately; a clean current tree does not prove clean
   history. Obtain an independent reviewer, especially for security-sensitive
   changes. Do not include sensitive findings in public notes before users can
   receive the relevant fix.
3. If the version is approved, update applicable package metadata and lockfiles
   together where appropriate, record any migration/compatibility details, and
   convert the [unreleased changelog](../CHANGELOG.md) into dated release notes.
   Re-run CI and all relevant local fixtures on the **exact final candidate**.
   Record the actual commit, the dates, results, coverage limitations and
   independent review; any changed commit needs verification again.
4. Verify the candidate is suitable for a source release without assuming a
   hosted installation matches it. Verify license and exact safe artifact
   contents, confirm no previous tag or release uses the chosen version, and
   verify the target repository visibility and approved audience. Only then,
   after explicit approval, create an annotated tag for that exact commit and
   optionally publish a matching source-only release with notes and checksums.
   Never mutate a released tag; later fixes use new version numbers.
5. If deployment is separately requested and approved, follow the hosting
   environment's release and rollback process. Validate configuration and test
   a disposable staging environment without production user data. Do not infer
   deployment from a Git tag, the CI run or a source archive. If no deployment
   was done, the release notes must say so.

## Remaining evidence gaps

A source-release draft is not an issued release. No formal version/tag,
publicly accessible source, public issue history, independent review record,
full-project coverage measurement, or production equivalence has been established
by this documentation pass. These are subject to appropriate approvals and
real evidence, not statements added to an assessment to increase its score.
