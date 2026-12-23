# daycirclet — product landing concepts
Three independently accessible concepts on the same development Worker:
- /a/ — Lavender/Purple: translucent lavender layers and floating glass.
- /b/ — Blue: bright cobalt and cool blue glass.
- /d/ — Midnight: deep navy, glowing orbits and translucent cards.
- / — concept chooser and account entry.
Each contains fictional university schedule illustrations, interactive feature demonstrations, links to the real guest demo (/demo/) and blank planner (/blank/). Landing interactions never write planner data.
Scroll and horizontal swipe trigger viewport-entry animations, including re-entry. System reduced-motion preferences are respected with an explicit motion option when needed.
Marketing pages render one account CTA server-side using the existing verified cookie session. Authenticated users open /app/; others initiate existing Google login. No snapshot access is performed by the landing pages.
The original planner, guest and signed-in app generation, sync client, and database schema are unchanged. Existing app animation settings are preserved.
Build: node scripts/build-public.mjs
Tests: node --test tests/*.test.mjs (29 passing locally).
Physical iOS/Android visual tests and live deployment verification remain separate release gates.

## Account navigation and expanded product narrative
- The marketing pages explain the Google account login, optional guest routes, account separation and sync. The origin story contrasts memo-based scheduling with a visual timeline, and development details and planned calendar imports are separate from implemented features.
- Use same-origin referrer policy on app/marketing responses so native same-origin form POSTs retain the Origin header; cross-origin/null Origin requests remain rejected. See https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy#effect_on_the_origin_header.
- Signed-in visitors see a small alternative-account action. The existing Google PKCE flow requests an account chooser. Canceling preserves the old session; successful callbacks replace the current browser session. Account data is never copied between Google identities.
- Logout requests revoke the local session and expire the browser cookies without deleting either local or cloud planner data. A pending sync is allowed to finish before switching, with a bounded wait and retry message; cached pages recheck the current session.
- 33 local automated tests passed. Real browser logout/re-login and a second authorized Google account must still be validated on the deployed development Worker. Google OAuth testing restrictions still apply.

- Reuse the exact original planner notification PNG across marketing branding, device illustrations, notification previews and browser icons. The build extracts it from the unchanged original HTML.
- The sync status badge has independently centered check and label elements.
- The current-plan comparison waits until almost the full panel is visible before triggering its entrance; it resets only after leaving the viewport enough to avoid repeated triggers during animation.

## Reference-led visual refresh
- A: lavender light ribbons, main tablet, companion phone and translucent floating schedule cards.
- B: cobalt blue, a luminous orbital clock and tilted main phone, companion phone and glass feature cards.
- D: midnight navy, violet/cyan ribbons and a two-device composition.
- All three use responsive HTML/CSS illustrations (not a flattened design image), viewport-entry motion and horizontal swipe demos. Examples are fictional university schedules, separate from private user data.
- Expanded external AI plan-import explanation, outfit/meal/memo input and output, and briefing versus schedule-notification examples. Clearly distinguish supported browser notifications from future background push.
- Existing application, backend, data model and login behavior remain unchanged by this refresh.

## Cinematic feature film
- 13 viewport-triggered independent live planner scenes use the same public planner source, seeded fictional university records, and document-local memory storage. No actual account or server synchronization is included in the demo frame. Native system notifications are disabled within the showcase; the actual app's built-in preview is used.
- Replay, pause, and direct interactions are available. D uses a dedicated generated orbit asset, abstract neon light, starfields, animated luminous rings and centered feature stations; A and B have distinct lighter and cobalt compositions. Motion is on by default for this expressly animated product presentation, and a visible toggle disables it.
- Real application routes, source, database and login remain unchanged. The dedicated public /showcase/ asset route serves only the isolated simulation.

### Mobile film demonstrations
A/B/D use 16 separate inline, muted MP4 recordings of real planner actions with isolated example data. A simulated typing keyboard, tap targets, and captions show the interactions, not a live keyboard. Posters remain visible if playback is blocked; the full interactive demo remains separate. Visibility-based playback pauses offscreen media. The account app and storage are not modified by the recordings.
Regenerate with `node scripts/record-showcase.cjs` in an environment with Playwright, Chromium and FFmpeg; then run `node scripts/build-public.mjs` and `node --test tests/showcase.test.mjs`.

### Fairy glass concepts and responsive product imagery

A uses lavender bubbles and B uses blue glass orbs throughout, while D retains the independent midnight neon direction. Hero imagery and responsive device comparison use captures of the real guest planner with fictional data; feature stills use recorded real UI. Demonstration frames have a consistent width per viewport. The device comparison precedes future plans.

The original HTML and the hosted app use the existing daycirclet mark and lowercase brand. The hosted app additionally exposes a web app manifest with 192px/512px icons and standalone display; a signed-in launch opens the planner. No offline service worker, notification capability, storage keys, or sync behavior is changed.
