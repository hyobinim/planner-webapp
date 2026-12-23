# daycirclet — Google sign-in & personal sync (development)

This is an integration candidate, not a verified public production release.
The original index.html and main branch are unchanged.

## Architecture
Cloudflare Worker serves the static planner, exchanges Google OAuth PKCE codes through Supabase Auth, keeps session tokens in Secure HttpOnly cookies, and makes personal REST requests using the authenticated user's access token. No service-role or Google client secret belongs in GitHub. Supabase PostgreSQL holds one revisioned snapshot per account; RLS restricts access to the authenticated owner. A stale revision results in HTTP 409; conflicting day/setting edits are reviewed rather than silently overwritten. Each signed-in browser account uses its own localStorage prefix. Google login automatically activates sync (no per-device opt-in required); foreground sync checks every 30 seconds while online. First connection preserves an exact local backup, incoming writes checkpoint the previous browser values, and explicit conflict resolution preserves both snapshots. Missing local keys and stale cloud revisions fail closed. Device-specific notification permissions are not synced.

## Deployment (development only)
Create a Cloudflare Worker connected to this repo's develop branch.
Project name: daycirclet-sync-dev.
Build: node scripts/build-public.mjs
Deploy: npx wrangler deploy --config wrangler.public.jsonc
Preview builds off for now; Cloudflare Access off (Supabase Google sign-in is used).
Enable the production workers.dev route. In Supabase Auth > URL Configuration enter the actual Worker origin as Site URL and the exact origin + /api/auth/callback as an allowed redirect URL. This is separate from the Google Cloud callback configured with the Supabase domain.
Do not publish the Google OAuth consent configuration or promote main until signed-in tests and privacy review are complete.

Routes: / (entry), /app/ (Google account), /blank/ (no account), /demo/ (fictional university timetable). The visitor routes do not call sync APIs; their browser storage remains independent. Original HTML backups can be imported manually, not uploaded automatically.

## Release gates
- node --test tests/*.test.mjs (25 passing after automatic connection and UI fixes)
- Database migration applied in Planner-sync-dev; cross-account update returned 0 in a rolled-back SQL test.
- Real Google sign-in and logout on the deployment URL, actual two-device sync, account separation, conflicting edits, offline recovery, mobile notification/browser behavior and all original features need deployed browser testing.
- Check privacy policy, deletion/export flow, usage limits before public signups. Google OAuth is currently configured for testing.
- Existing local-only data must be backed up and manually imported into the intended account. Do not clear it.

## Cloudflare branch and configuration
The development Worker uses `develop` as its production branch in Cloudflare, not the repository default `main`. The default `wrangler.jsonc` and explicit `wrangler.public.jsonc` are aligned on this branch. If an earlier build on `main` failed, use a fresh push on `develop` rather than retrying the old build.

## Automatic sync update
On first sign-in, merge against an empty base rather than treating a new device as a deletion. Existing per-device metadata and account-scoped localStorage keys are preserved. Different-day edits merge automatically; conflicting same-day edits require explicit selection. Recoverable snapshots are downloadable in Settings. Live two-device verification is still required.
