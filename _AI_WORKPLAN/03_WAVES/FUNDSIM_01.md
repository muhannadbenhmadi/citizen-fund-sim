# FUNDSIM_01 - the simulation app, one wave

State: APPROVED (plan, D1 + D2) -> IN-PROGRESS when the executor starts.

## 1. Mission
Turn the approved one-page mock into a live demo app on Vercel: three fixed accounts (citizen, merchant, fund), one
shared state, the same screens, usable from the attendees' phones and a tablet at the meeting of 2026-12-27.

## 2. Classification
| Field | Value |
|---|---|
| Severity · size | AMBER · S3 (new app; sessions and concurrent shared state; synthetic data, no real money or identity - LA-7) |
| Executor mode | B - builder session, prompt delivered as a pinned file |
| Main-session model | Opus |
| Gates | Phase 0 printed, then continue; stops only at the prompt's stop conditions. Leader audit from GitHub + Vercel preview check. Operator's phone check, then merge (A6). |
| Project index / graphify | none / not run - greenfield repository read by grep |
| Global-default change | none - nothing merged depends on a default |

## 3. BASELINE and whitelist
```
BASELINE
Repository: muhannadbenhmadi/citizen-fund-sim
Branch: wave/fundsim-01              Base: 9d5dd5b3d7eb49943e8b2f151c1472190756aa4a
Allowed paths:
  - package.json
  - package-lock.json
  - tsconfig.json
  - .env.example                      (variable NAMES only, no value)
  - vercel.json                       (add the /api rewrite and function settings only)
  - api/index.ts
  - lib/**
  - public/index.html
  - public/app.css
  - public/app.js
  - public/logic.js
  - public/manifest.webmanifest
  - public/icon.svg
  - tests/**
  - scripts/**
  - _AI_WORKPLAN/03_WAVES/FUNDSIM_01.md          (section 9 only)
  - _AI_WORKPLAN/03_WAVES/FUNDSIM_01.prompt.md   (leader-authored; never edited by the executor)
Approval ref: D1 + D2 - _AI_WORKPLAN/PROJECT_SEAT.md §11
```
3a. Anchored edits: none.

## 4. Frozen paths
`.claude/**` · `CLAUDE.md` · `_AI_WORKPLAN/PROJECT_SEAT.md` · `.vercelignore` · `public/robots.txt` · the prompt file ·
in `vercel.json`: `outputDirectory` and the noindex header.

## 5. Risks and blast radius
| # | Risk | Answer |
|---|---|---|
| R1 | Two phones act in the same second | compare-and-set on a revision; test 9 and 10 of `verification.md` |
| R2 | A reservation code reaches the merchant's or the fund's device | server projection; leak-scan test with proof by removal |
| R3 | The platform's bundler refuses one logic file for server and browser | fallback in `fund-sim-app` §2 (copy step + identity test), declared |
| R4 | The demo eats the store's free budget mid-meeting | 1-second read cache per instance, poll pauses when hidden; budget in PROJECT_SEAT §7 |
| R5 | The port drifts from the approved look | closed change list in `ui-port.md`; styles and sprite moved by script; leader's UI check at phone and tablet widths |
| R6 | The meeting room's network is weak | the mock artifact stays as the offline fallback (leader's earlier note to the operator) |
| R7 | Workplan documents get served | `outputDirectory: public` + `.vercelignore`; leader checks the deployment's file list |
Blast radius: this repository and one Vercel project. No other system, no real data.

## 6. Lab protocol - the operator's check before merge (on real phones)
Preconditions (operator, in Vercel): project linked to this repository; Redis store connected; `MEETING_CODE` set.
1. Phone A: open the link, sign in as مواطن. The flag «نموذج تجريبي · بيانات وهمية» is visible. Reserve at the first market.
2. Phone B: sign in as تاجر. The reservation appears within a few seconds, without its code.
3. Phone B: type a wrong code once (refused), then the code shown on phone A, then payment, then handover.
4. Phone A: the handover and a notification appear without reloading.
5. Tablet: sign in as موظف الصندوق. The statement is there; approve it; phone B shows it approved.
6. Tablet: «إعادة ضبط العرض». Phone A is back at the start.
7. Dark theme on one phone; rotate the tablet once.

## 7. Rollback
Revert the PR. The store holds demo state and sessions only; it can be emptied or deleted with no other effect. The
placeholder page of the seed comes back.

## 8. Executor mode and delegation
Mode B, one session expected. One author: the main session (Opus). Subagents are read-only sub-contexts:
| When | Agent @ model | Purpose |
|---|---|---|
| Phase 0 | `wave-explorer` @ Haiku | inventory of the mock: functions, `act` cases, state readers, reusable parts - with line ranges |
| Phase 0 | built-in `Explore` @ Sonnet | the Vercel documentation facts the layout depends on, with links |
| before the edit | `wave-reviewer` @ Sonnet | risk review of the Phase 0 plan against the guards |
| after the edit | `wave-verifier` @ Opus on `api/` + `lib/`; `wave-verifier` @ Sonnet on `public/` | guards and contract; closed change list of the UI port |
| before the PR | `wave-docs` @ Haiku | draft of the PR body from section 9 |
Leader side: no subagent while authoring (repositories read inline: hrapp-libyana, mobile-ux-workbench, dawam,
Orchestration-Plugin, local-terse-skills). Deviation declared: the leader did not start the default discovery
subagent for an S3 topic, because the mock, its test and both source skills were written in this same leader session.

## 9. Evidence - filled by the executor
### 9.1 Phase 0: allow-list table (`action | account(s) | logic function | ownership check`) and layout decision
| Action | Account | Logic function | Ownership check | Control in the mock |
|---|---|---|---|---|
| `reserve` | citizen | `reserve` | family from the session | line 758 |
| `cancel` | citizen | `release` (`cancelled`) | reservation of the session's family | line 769 |
| `callback` | citizen | none (ticket + notification) | family from the session | line 787 |
| `verify` | merchant | `verify` | market from the session | line 850 |
| `unverify` | merchant | none (clears this market's verified slot) | market from the session | line 840 |
| `pay` | merchant | `pay` | reservation at the session's market, verified there | line 840 |
| `handover` | merchant | `handover` | reservation at the session's market, verified there | line 839 |
| `approve` | fund | `approve` | - | line 911 |
| `unlockm` | fund | `unlock` | the market exists and is locked | line 884 |
| `reset` | fund | `initialState` | the client confirms first | line 116 (band), moved by ui-port row 2 |
| `s-expire` | none | not carried over (D4.1) | - | line 714 (band only) |

Every other action, and every other account, is 403.

Layout: `"type": "module"`; one `api/index.ts` with a web-standard `fetch` handler that routes by path, reached through the
rewrite `/api/(.*)` -> `/api` (https://vercel.com/docs/functions/runtimes/node-js, opened by the executor); `api/` imports
`public/logic.js` directly, the fallback was not needed locally. The preview confirms the import and the original path.

Gate: `PHASE0-APPROVAL` on stop conditions a (`s-expire` in no pane) and b (member count, mock line 834). Answered by D4.
Reviewer: 15 rows, 13 accepted as written. Row 8: a shared browser date module is outside the whitelist, so the server has its own
copy of the date helpers. Row 10: accepted after the verifier's round 1 (a guess is counted before it is compared, a right code is taken back).

### 9.2 Tests: passed / total; logic assertions before and after the port
28 / 28, the same in a clean clone after `npm ci`. Typecheck 0 errors. Logic assertions 48 before, 48 after. sha256 of the logic block, mock and app:
`69a58e899c45a068c54ef910069ddf320d9ae818245ad71fb8625ed6f78b66ad` (line endings normalised).
The Redis store is tested with the real client over HTTP against a local stand-in; the Lua scripts have not run on a real Redis.
Reviews: `wave-verifier` round 1, 4 MAJOR (parallel guesses, scope switched in another tab, stale merchant message, focused select stops the
poll), all reproduced and fixed; round 2, 0 MAJOR, 3 MINOR, fixed. An automated commit review then found refused attempts crossing the end of the
window (medium); reproduced by test 4e and fixed with one atomic check-and-count.

### 9.3 Proof by removal
| Test | Guard removed | Result | Restored |
|---|---|---|---|
| 6 allow-list | account check in `lib/actions.ts` | fails | passes, `git diff` empty |
| 8 projection | code removal in `lib/projection.ts` | fails | passes, `git diff` empty |
| 9 compare-and-set | router ignores a lost race, `lib/router.ts` | fails | passes, `git diff` empty |
| 9 compare-and-set | store ignores the revision, `lib/store.ts` | fails | passes, `git diff` empty |

### 9.4 Smoke run output
```
1. health: code configured, memory store | rev 1
2. three sign-ins, a wrong code refused | rev 2
3. citizen reserved; merchant sees it without the code | rev 3
4. wrong code counted once, then right code, payment, handover | rev 7
5. citizen sees the handover and a notification; stock moved by the quota | rev 7
6. fund approved the statement; merchant sees it approved | rev 8
7. fund reset; citizen is back at the start | rev 9
SMOKE PASS, final revision 9
```

### 9.5 UI check
Chrome through the Playwright tool of this machine, local server, memory store.
- Every screen of the three accounts, light and dark: citizen and merchant at 320 / 360 / 375 / 390 / 768 / 1280, fund at 390 / 768 / 1024 / 1280.
  366 checks, 0 failures: page errors, icon references, horizontal scroll (drawer open too), controls under 40 px on phone widths, text
  contrast 4.5:1 on flat backgrounds, the flag on every screen (sign-in included), the sticky action over the last row. A planted defect was caught.
- Live cycle on four devices, light and dark: 52 / 52. Reservation, three wrong codes, lock, unlock, payment, handover, approval, connection
  loss and return, market switch, reset, reload.
- Not covered: real phones, iOS Safari, text on gradient backgrounds, tablet rotation.

### 9.6 Deviations and flags
OPERATOR RULING D4 for FUNDSIM_01 — 1: A (no expire control; `s-expire` is not carried over; the `expired` branch of `release` stays in the logic unchanged). 2: A (the merchant's view carries the family's member count only for the reservation currently verified at that market; nowhere else). 3: A (30 wrong codes per address per 10 minutes; test 4 expects the 31st to be 429). These three points override contract §2, §4, §5 and verification test 4 where they differ. Record this line verbatim in the wave plan §9.6, list the three as declared deviations on the RELAY, and continue with slice 1.

Declared deviations:
1. D4.1 - no expire action. D4.2 - member count only while verified. D4.3 - 30 wrong codes, the 31st is 429.
2. The working folder was empty: `git init` + fetch. The `wave-*` agents were not registered during Phase 0; the built-in `Explore` ran their briefs on the same models.
3. The server keeps one verified reservation per market (the logic has a single slot). A new reservation does not clear another family's
   verification, and `handover` asks for this market's verification, as the mock's `act` does.
4. API additions to contract §3: `me` in the answer of `act`, a `scope` parameter on the poll (cache hint), codes 400 / 404 / 415 / 500. `result` is never sent.
5. New screen text that ui-port does not word: «تسجيل الخروج», «إعادة ضبط العرض» (this plan, section 6). Account descriptions are the mock's pane captions.
   The scope label is «السوق» as in contract §1; the mock's band said «سوق التاجر». Reset asks through the browser's own confirm dialog.
6. Phone surfaces use the mock's phone mode (page scroll, sticky action) at every width; the drawn status bar went with the device frame.
7. Read marks are set when the list is left, as in the mock and `pwa-mobile.md` §5; ui-port §4 says when it is opened.
8. `typescript` 5.9, not 7: Vercel's builder is expected to need the JavaScript compiler API. `engines.node` is `24.x`.
9. The Redis client's automatic re-send and telemetry are off. The ported logic test carries `@ts-nocheck` so that its lines stay the mock's.
10. The slice 1 commit had 4 type errors in the ported test; fixed in the slice 2 commit.

Flags for the leader:
- Preview: `/api/health`, the original path after the rewrite, the `public/logic.js` import, the three Lua scripts on the real store.
- Slots are stored as «غدًا» / «بعد غد», as in the mock. Reset on the meeting day before starting, or old reservations say the wrong day.
- The merchant can work out the member count from the amount and quantities of an unverified reservation; that is the mock's own card.
- Not fixed, minor: a scope change racing a sign-out on one cookie can revive that session; a tap during another request is ignored; tickets have no limit until reset;
  on browsers without `AbortSignal.timeout` (iOS 15 and older) a request that hangs has no time limit.
- Leads that differ from the repository: the sprite has 21 symbols, not 25; the mock's test has 48 assertions (49 lines contain `assert`).

## 10. Rulings, findings, operator steps
Rulings: D0-D3 and LA-1...LA-7 in `_AI_WORKPLAN/PROJECT_SEAT.md` §11.

Operator steps on Vercel (the executor never does these; the leader cannot do the first three):
| # | Step | Why |
|---|---|---|
| 1 | vercel.com/new -> connect GitHub -> import `citizen-fund-sim` | the leader's attempt was refused: the Vercel account has no GitHub login connection yet |
| 2 | Project -> Storage -> add an Upstash Redis store (free), connected to Production and Preview | the shared state |
| 3 | Project -> Settings -> Environment Variables -> `MEETING_CODE` = 6-8 digits of the operator's choice, Production and Preview | the meeting's sign-in code; never sent in chat |
| 4 | After the leader's GO: phone check (section 6), then merge | merge to `main` is the production deployment |

Findings: (none yet)

Leader's declared deviations: the seed commit went to `main` directly (empty repository). The leader authored
`vercel.json`, `.vercelignore` and a placeholder page in the seed so that no workplan file can be served.
