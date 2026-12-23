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
