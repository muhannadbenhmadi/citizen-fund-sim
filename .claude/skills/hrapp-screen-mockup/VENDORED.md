# VENDORED - hrapp-screen-mockup (merged skill, two types: WEB and PWA-MOBILE)

| Field | Value |
|---|---|
| Source | the merged skill packaged on 2026-12-26 from `muhannadbenhmadi/hrapp-libyana` `.claude/skills/hrapp-screen-mockup` @ `215ca26` plus the PWA-MOBILE work of that day |
| Files | copied unmodified: `SKILL.md`, `references/*`, `scripts/verify_mockup.py`, `examples/*` |
| Vendored by | the seed commit of citizen-fund-sim (2026-12-26) |

In this repository:
- `examples/pwa-demo.html` is **the approved design** of the app and the only source of its cycle logic. It is
  read-only. `examples/pwa-demo.logic-test.js` is the test the app's logic test is ported from.
- `references/pwa-mobile.md`, `references/lessons.md` and `references/verification.md` are the design rules a wave
  reads. Sections 1-7 of `SKILL.md` describe the WEB type of another repository and do not apply here.
- The design work behind the mock used `muhannadbenhmadi/mobile-ux-workbench` (and the Impeccable references it
  vendors). They are not copied here (2.8 MB); a wave may list them as optional when they are installed on the machine.
