# Shelf hardening review

This branch keeps the existing frontend appearance. The changes protect existing data, enforce account boundaries and correct authentication and persistence logic.

## Verified changes

- Startup no longer drops existing user, friendship, book, note or session tables. A configured production database must initialize successfully; a failed connection never silently becomes a local database.
- Local persistence loads existing records before initialization writes and uses atomic, private-permission files.
- Password login uses the same signed token format as other login routes. Password reset and password changes invalidate earlier account tokens; individual logout revokes only the logged-out token. Unauthenticated legacy password setting is rejected.
- OTPs have keyed digests at rest, validated purpose, limited attempts, an expiry and an atomic single-use update. Failed delivery clears that exact issued code. OAuth requires a verified email. The profile endpoint does not expose password hashes or codes; changing the sign-in email requires a verification workflow.
- Notes are owned by their account when updated; new note IDs are random, including support for older numeric IDs. Preferences merge instead of overwriting unrelated settings, and private profiles are blocked from public lookup.
- Reading records use immutable account ID filenames, with validation, atomic writes and a one-time migration from existing safe username filenames. Invalid reading progress is rejected. Existing persisted books follow account renames.
- Database full-access policies are limited to the server's database role, and direct unrestricted profile reads are removed.

## Before deployment

1. Back up the production PostgreSQL database and the existing `shelf-books` persistent volume. Restore into isolated staging and run the application's startup once. Do not point the review branch at the live database until the migration is reviewed.
2. Confirm that old usernames map to the correct existing accounts before the one-time file migration. Orphaned, unsafe or ambiguous legacy names cannot be attributed safely; preserve and reconcile them manually. Confirm existing books, notes, sign-in, OAuth, and profile changes from staging.
3. If deploying more than one backend process, move rate-limit state to a shared store or enforce equivalent limits at a trusted gateway. Process-local limits are not distributed and reset when the process restarts.
4. Ensure the server role is the intended database role and no unintended database grants exist; validate database policy changes in staging. Verify real email delivery, OAuth and existing user sessions with authorized test accounts.
5. Deploy backend and frontend together. Existing outstanding OTP codes must be requested again after deploying (older plaintext OTP values are not accepted). Existing JWTs without a version are accepted only while the account version remains zero. Offline logout can clear the browser session but cannot revoke an unreachable server session.
6. Historical credential cleanup is separate. No production data, credentials, Git history or GitHub repository visibility have been changed.

## Validation

- `npm test`: 44 tests, including a real loopback API using synthetic accounts in an isolated temporary data directory.
- `npm run lint`, `npm run lint:security`, and `npm run build` pass.
- The five hardening tests also pass against a PostgreSQL-compatible PGlite adapter, which initializes the existing legacy schema with a nonempty sessions table and exercises the actual SQL. For an optional local run, point `SHELF_TEST_PGLITE_PATH` at an independently installed PGlite package. The adapter does not make network calls. Production Neon, Resend and Google services were not accessed.
- Runtime npm dependency audits for frontend and backend reported zero known advisories when checked.
