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
### 9.2 Tests: passed / total; logic assertions before and after the port
### 9.3 Proof by removal
### 9.4 Smoke run output
### 9.5 UI check
### 9.6 Deviations and flags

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
