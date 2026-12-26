---
name: fund-sim-app
description: How the citizen-fund-sim demo app is built and changed - a no-framework TypeScript API on Vercel with one shared live state, three fixed accounts and the approved phone / tablet UI ported from the mock. Load it for any wave that touches api/, lib/, public/, tests/ or scripts/ of this repository. It grants no scope.
---

<!-- Leader-authored, seed commit of citizen-fund-sim (2026-12-26). An executor never edits this file. -->

# fund-sim-app - the build method of this repository

A meeting demo, not the product: people open one link on their phones, sign in as one of three fixed accounts, and
act on ONE shared state - a citizen reserves on one phone, the merchant sees it on another, the fund approves on a
tablet. Synthetic data only. Light and fast decide every choice: no framework, no client build step, one function.

This skill is the method. The wave prompt is the scope. Where they differ, the prompt wins and you declare it.

## 1. The three sources - never rewrite what already exists
| Source | Where | How it enters the app |
|---|---|---|
| Cycle logic (tested, ~40 assertions) | the mock, between `/*LOGIC-START*/` and `/*LOGIC-END*/` | **byte for byte**, by a script, into ONE module that both the server and the browser load. Only `export` lines are added after the block. |
| Look and markup (approved by the operator over seven versions) | the mock: 3 `<style>` blocks, the icon sprite, the render functions | moved, not redesigned: styles and sprite by script; render functions adapted only where they read state |
| Demo data | `initialState()` inside the logic block | unchanged |

The mock is `.claude/skills/hrapp-screen-mockup/examples/pwa-demo.html` (1082 lines, 98,916 bytes). Its map, at the seed
commit: head 1-9 · style 10-37 · sprite 40-62 · style 64-104 · presenter band 105-121 · style 122-401 · stage 402-422 ·
script 423-1079 (logic 424-578, UI layer 579-1079). Re-locate by pattern; line numbers are leads.

## 2. Shape of the app
```
public/            static files, served as they are (no build step)
  index.html       shell: head, sprite, sign-in screen, one role surface
  app.css          the mock's styles, moved
  app.js           UI layer: render functions + poll + act (ES module)
  logic.js         THE logic module (ES module): browser uses its read helpers, server runs its mutations
api/index.ts       the ONE function; every /api/* request is rewritten to it
lib/               server code: accounts, session, store, projection, actions, router (framework-free handlers)
tests/             node:test files
scripts/           dev-server (same handlers, memory store), smoke run, the split script
```
- **One logic file, two readers.** `api/` imports `public/logic.js`; the browser loads the same file. If the platform's
  bundler refuses that import, keep the single source in `lib/` and add a copy step plus a test that the two files are
  byte-identical - and declare it.
- **Handlers are framework-free**: `(request) -> response` plain objects. `api/index.ts` and `scripts/dev-server` are
  thin adapters over the same router. Everything is testable without Vercel.
- **The server is the authority.** The browser never mutates state; it sends an action and renders what comes back.

## 3. Order of work (each step ends with its own check)
1. **Split** the mock by script (no retyping): logic block -> `public/logic.js`; styles -> `public/app.css`; sprite and
   stage -> `public/index.html`; UI layer -> `public/app.js`. Check: logic bytes between the markers equal the mock's
   (hash both).
2. **Logic test first**: port the mock's logic test to `node:test` against `public/logic.js`. Same assertions, same
   numbers (family 1: 18 / 24 / 12 / 24, total 183.00). It must pass before anything else is written.
3. **Server**, in this order: store (memory, then Redis) -> session and sign-in -> role allow-list and ownership ->
   projection -> actions and their notifications -> router. Contract: `references/contract.md`. A test per guard.
4. **Client**: sign-in screen, one surface per account, poll, act. Rules: `references/ui-port.md`.
5. **Prove**: `references/verification.md` - types, tests, proof by removal, the three-account smoke run, the UI check.

## 4. Guards (PROJECT_SEAT §Guards) - each has a test that fails when the guard is removed
1. No meeting code configured -> sign-in refuses. No default code anywhere.
2. No store configured while running on Vercel -> the API refuses. Never a silent memory fallback there.
3. No valid session -> 401 for everything except health and sign-in.
4. Role allow-list: a closed table `action -> accounts`. An action missing from the table is refused.
5. Ownership: a citizen acts only on the selected family's reservation; a merchant only at the selected market.
6. Projection: a response holds a reservation code only for the family that owns it; a citizen's response holds no
   other family's data; only the fund sees the audit log.
7. Writes are compare-and-set on a revision. A lost race is retried on fresh state or refused; never applied stale.
8. The flag «نموذج تجريبي · بيانات وهمية» is on every screen, the sign-in screen included; the site says noindex.

## 5. What this app never has
A framework or a bundler; a service worker; a websocket; a database schema; real names, numbers, phones or merchants;
a secret in the repository; a second copy of the cycle logic; a redesign of a screen the operator approved.

## References
- `references/contract.md` - accounts, session, endpoints, actions, projection, store, environment names. Read at step 3.
- `references/ui-port.md` - what moves unchanged, what changes, the sign-in screen, poll and render rules. Read at step 4.
- `references/verification.md` - commands, the tests that must exist, the smoke run, what to report. Read at step 5.
