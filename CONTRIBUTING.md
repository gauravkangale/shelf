# Contributing to Shelf

Thank you for helping improve Shelf Books. This guide outlines the contribution
and review process. The [README](README.md) describes the application and local
development setup.

## Discuss changes

- Use an issue to report ordinary bugs, discuss enhancements, or propose
  substantial architectural changes. Include reproducible steps with synthetic
  data, expected and actual behaviour, and your Node.js/browser versions.
- **Report vulnerabilities privately** using [SECURITY.md](SECURITY.md); do not
  file public security reports or test against other users or production.
- Discuss substantial changes with the maintainer before starting. Keep changes
  focused, and avoid unrelated formatting, generated output or dependency edits.

## Develop and verify

Use Node.js 24 LTS and npm. From a fresh checkout:

```sh
npm ci --ignore-scripts
npm ci --prefix server --ignore-scripts
npm test
node --check server/index.js
npm run build
npm run lint
npm audit
npm audit --prefix server
```

The regression tests exercise utility and storage behaviour with in-process
fixtures; a live database, authentication secret or production deployment is not
needed for these commands. For interactive local development, configure a new
`server/.env` using the README and a freshly generated 32-byte (or longer)
cryptographically random JWT signing secret. Never use a production account,
database, API key or existing personal data for testing.

New features should include automated tests for normal and boundary behaviour
where practical. A bug fix should include a regression test that would fail
before the fix when feasible. If a manual test is necessary, record the steps,
environment, expected result and actual result in the pull request. Include
relevant tests when changing authentication, access control, cache isolation
or browser storage.

ESLint currently has existing debt, including React Hook rule violations. Keep
the lint job visible, do not silence or skip failing checks, and do not introduce
new findings. Report pre-existing failures explicitly in the pull request.
Dependency audits report known published advisories and are not a guarantee of
security; review moderate findings as well as the high/critical CI gate. Avoid
forced dependency updates without compatibility testing.

## Submit and review

1. Create a branch from current main, make focused commits, and link the related
   issue in a pull request.
2. Explain the reason for the change, the implementation, any risks and checks
   run. Provide screenshots for UI changes made with synthetic data. If AI tools
   helped, review the work yourself and disclose their use.
3. Request maintainer or contributor review. Aim for an independent reviewer,
   especially for security-sensitive code, rather than relying on automated
   checks alone. Address review feedback before merging.
4. Fix failing checks introduced by the change and document existing failures.
   Do not claim an approval or a CI pass that has not occurred.

The workflow in `.github/workflows/ci.yml` runs tests, syntax checks, frontend
build, lint and dependency audits without production credentials. It does not
deploy to Firebase, start the backend or exercise a live database.

## Source and data policy

Shelf is licensed under the [MIT License](LICENSE). Ensure contributions can
be distributed under that license and identify third-party material and its
license. Do not commit environment files, databases, credentials, private
notes, live user records, generated build artifacts or local cache files.
Use synthetic fixtures in tests.
