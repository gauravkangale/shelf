# Unreachable handlers: settings and shared-view checks

The former local Settings delete-account handler and notebook shared-import
handler had no call sites or exported references. Only those definitions,
properties and duplicate state exclusively used by them were removed. The
server account endpoint, actual ProfileSwitcher callbacks, shared-view route,
read-only behavior, page restoration and share functionality are unchanged.
No account deletion or real data operation was performed.

Use a disposable local frontend build and a fresh loopback origin with an
unreachable local backend, such as:

```sh
VITE_API_BASE_URL=http://127.0.0.1:49199 npm run build
fixture_dir="$(mktemp -d)"
cp -R dist/. "$fixture_dir/"
cp tests/browser/settings-shared.html "$fixture_dir/"
python3 -m http.server 49277 --bind 127.0.0.1 --directory "$fixture_dir"
```

Open `/settings-shared.html` and run its checks. It tests guest appearance
settings, display mode, existing path-style shared view and read-only editor,
preservation of synthetic local notebook content, restoration after exit,
and the account section using deliberately fake credentials. It checks that
Logout remains visible and the unreachable deletion handler had no UI control.
It does **not** invoke Logout, deletion, or any actual account request. Both the
baseline and candidate passed all 11 checks. The existing query-style share
URL did not navigate to the timer on the baseline; this test uses the already
supported path-style route, and that separate navigation discrepancy is not
changed here. The candidate also passed all 49 editor assertions and 32 Node
unit tests, full lint, focused security lint and frontend build.
