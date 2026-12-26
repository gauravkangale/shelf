# Shelf on a free Render web service

Keep the current Firebase Hosting frontend and existing Neon PostgreSQL database. Render Free sleeps after inactivity and has no persistent filesystem. It is not suitable for an uptime SLA. Do not use a free Render Postgres database for long-term records.

The backend now stores reading state in PostgreSQL, keyed by the immutable authenticated user ID. Accessible legacy files are imported only when an account has no existing database reading record. The migration cannot recover files that were lost or are inaccessible on the old Railway host; the old volume must be recovered or backed up separately when available. The database and app data must not be reset to work around a migration error.

Configuration: Root directory `server`, build `npm ci --omit=dev --ignore-scripts`, start `node index.js`, health check `/api/health`. Choose Free only. Required environment keys are `NODE_ENV=production`, `DATABASE_URL`, and `JWT_SECRET`. Existing `GOOGLE_CLIENT_ID` and `RESEND_API_KEY` are needed for Google and email sign-in respectively. Configure these in the protected hosting dashboard, never in Git, build output or chat. Use the existing authorized database; do not create a replacement or overwrite records. Confirm the old authentication signing key or explicitly plan session expiration.

Once the service is healthy with database storage (not local fallback), build the frontend using its exact HTTPS endpoint as `VITE_API_BASE_URL`, verify login.html references that endpoint as well, and deploy only Shelf's Firebase Hosting site. Keep the previous release available. A no-fee service may have a cold start, and shared rate limits need a database or trusted gateway if scaling beyond one process.

Before any production migration: independently validate Neon project identity, backup and restore path, and check existing schema and data ownership in staging. Do not transfer credentials or data outside the authorized project.
