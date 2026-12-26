# Verification - what to run, what must exist, what to report

Evidence is something you ran in this session. A written step that was not run is reported as `not run - <reason>`.

## 1. Commands (define them as npm scripts; state the count of tests in the RELAY)
| Script | Does | Passes when |
|---|---|---|
| `npm run typecheck` | `tsc --noEmit` over `api/`, `lib/`, `tests/`, `scripts/` | 0 errors |
| `npm test` | every `tests/*.test.ts` with `node:test` | all pass; total stated |
| `npm run dev` | local server over the same router, `STORE=memory`, code from the environment | serves `public/` and `/api/*` on loopback only |
| `npm run smoke` | section 3 against the running local server | prints PASS and the final revision |

Test values: the meeting code used by tests and the smoke run is set by the test or the npm script through the
environment for that process only. It is never a default in `lib/`, never the operator's real code.

## 2. Tests that must exist (one behaviour each; names are yours)
| # | Behaviour | Derived expectation |
|---|---|---|
| 1 | Logic, ported from the mock's test | same assertions and numbers as the mock's test file; count stated before and after the port |
| 2 | Logic file is the mock's block | hash of the bytes between the markers equals the mock's |
| 3 | Sign-in: right code, wrong code, malformed configuration, missing configuration | 200 / 401 / 503 / 503 |
| 4 | Attempt limit | the 11th wrong code within the window is 429; a right code after the window works |
| 5 | Session: none, unknown id, expired, signed out | 401 each |
| 6 | Allow-list: every action x every account | exactly the Phase 0 table; every other pair is 403; an unknown action is 403 |
| 7 | Ownership | citizen on another family's reservation 403; merchant at another market 403 |
| 8 | Projection leak scan | after a reservation exists, serialise each account's view: the code string appears only in the owning family's view; another family's id appears in no citizen view; the log appears only in the fund's |
| 9 | Compare-and-set | two actions started on the same revision for the last unit of stock: exactly one `ok:true`; availability never negative |
| 10 | Retry | a store double that fails the first write: the action still succeeds once, on fresh state |
| 11 | Memory store refused when `VERCEL` is set; missing store names refused | 503 |
| 12 | Reset | fund only; state equals `initialState()`; revision increases |
| 13 | Notifications | each shared action adds the mock's notification for the right audience |

**Proof by removal** - at least for tests 6, 8 and 9: disable the guard, run the one test, see it fail, restore the
file, show `git diff` empty. Report each in the RELAY.

## 3. Smoke run - the meeting in miniature, over HTTP, three cookie jars
1. Health says `codeConfigured: true`, store `memory`.
2. Three sign-ins: citizen, merchant, fund. A fourth with a wrong code is refused.
3. Citizen reserves at the merchant's market. The merchant's next state shows the reservation, and no code in its body.
4. Merchant sends a wrong code once (refused, counter 1), then the right one, then payment, then handover.
5. Citizen's state shows the handover and a notification. Stock figures moved by exactly the reserved quantities.
6. Fund's state shows the settlement statement; fund approves; merchant's state shows it approved.
7. Fund resets; the citizen's state is the initial one again.
Print one line per step with the revision. Expected values are written in the script before it runs, not copied from a run.

## 4. UI check
Use the browser automation this machine already has; install nothing global and add no package for it. If there is
none, report `UI check: not run - no browser tooling` and list the screens for the operator's phone check instead.
When it can run, against the local server, signed in as each account, light and dark, widths 320 / 360 / 390 for the
phone accounts and 768 / 1024 for the fund: no page error; every `<use>` resolves; no horizontal scroll on any screen
or with the drawer open; no control under 40 px on phone widths; the flag visible on every screen. The checks of
`.claude/skills/hrapp-screen-mockup/scripts/verify_mockup.py` are the model (it takes a file path; the app needs a URL
and a sign-in, so adapt the idea, do not edit that file). Look at one screenshot per account yourself before reporting.

## 5. What the leader checks after the PR (do not pre-empt it, do not claim it)
The Vercel preview build and its runtime log, `/api/health` on the preview, the same tests in a clean clone, the UI
at phone and tablet widths, and a secret scan of the diff. The operator then checks on real phones before merging.

## 6. Report
PR body: mission; files; the Phase 0 allow-list table; what was NOT changed; test counts; proof-by-removal rows; smoke
output; UI check result or the screen list; deviations; rollback (revert the PR; the store keeps only demo state).
