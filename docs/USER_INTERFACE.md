# Shelf user interface

Shelf is a browser workspace. The browser UI is the supported user-facing
interface; internal JSON requests may change with the application and are not
a versioned third-party SDK.

## Supported workflows

| Area | Input | Output or expected behaviour |
| --- | --- | --- |
| Home | Search text or URL; optional daily plan or note | Search/navigation controls and the plans for the selected date |
| Bookmarks | Website address, title and optional appearance/cover | A bookmark card that can be opened, edited, or reordered |
| Read Timer | Local time and optional display preferences | Clock, day progress and calendar; news may take time to load |
| Notebook | Text, formatting, links and supported media; add/select pages | Editable page content, word/character counts and saved local notes; export through the notebook controls |
| Settings | Display name, username, supported profile and appearance fields | Profile card and appearance settings; account-backed operations require login |
| Direct Conversations | Account-backed friendship or conversation actions | Signed-in users can manage conversations; guests are prompted to sign in |

A guest session can be used without an account for local workspace features.
Browser-managed storage can be unavailable or cleared by the browser/user;
keep a separate backup of important notes. Authenticated features require a
reachable configured backend. When networking fails, local fallback behaviour
may preserve the local copy, but server synchronization is not guaranteed.

## Browser navigation

Open the application root for the workspace. The public profile route is
`/u/<username>` where the username identifies a profile intended for public
display; access is subject to the application's configured backend and public
profile permissions. A missing or unavailable profile can show an error
rather than private account content. Use synthetic profiles for local tests.

## Local integration check

For development only, after setting up the local backend as described in the
[README](../README.md), the health endpoint at
`GET http://localhost:3001/api/health` returns JSON containing a status and
service name when reachable. A health response does not prove authentication,
database or production availability. Other internal application requests are
not a stable public API and must not be used to bypass the ordinary UI or
access other users' records.

## Verification and support

Use a fresh local browser origin and disposable test content. Record expected
and actual outcomes, browser version and affected revision in ordinary bug
reports. For security concerns, follow the private reporting instructions in
[SECURITY.md](../SECURITY.md) rather than posting exploit details publicly.
See [CONTRIBUTING.md](../CONTRIBUTING.md) for test and review procedures.
