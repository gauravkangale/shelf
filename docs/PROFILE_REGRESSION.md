# Isolated public-profile lifecycle test

The browser fixture uses the actual frontend and a loopback-only test server
with fixed synthetic borrower records and a deliberately fake credential. It
never sends requests to the real backend or accesses live account data. Use a
new unused port and a fresh disposable origin for each run; do not copy the
fixture into production assets.

For example:

```sh
VITE_API_BASE_URL=http://127.0.0.1:49266 npm run build
fixture_dir="$(mktemp -d)"
cp -R dist/. "$fixture_dir/"
cp tests/browser/profile-lifecycle.html "$fixture_dir/"
python3 tests/browser/profile-fixture.py "$fixture_dir" --port 49266
```

Open `http://127.0.0.1:49266/profile-lifecycle.html` and click **Run synthetic
profile checks**. The test checks the initial loading state, guest profile,
guest login action, missing-profile response, server failure, authenticated
profile action and synthetic add-friend request. All seven checks passed on
the request-lifecycle candidate. Stop the server when finished. The fake
credential and user are removed by the fixture after its checks; no actual
login or friend request occurs.

The fetch effect is keyed to the requested profile and authorization token.
Loading is derived from the completed request identity, and cleanup aborts
outstanding requests. This test does not cover actual backend authorization,
all friendship states, live accounts, or rapid same-component route changes.
