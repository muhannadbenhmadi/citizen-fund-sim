# Contract - accounts, session, endpoints, actions, projection, store

Semantics are fixed here. Names of files and functions inside `lib/` are yours. Anything this file leaves open and the
mock does not answer is a question for the leader, not a guess.

## 1. Accounts - fixed in code, closed set of three
| id | Label on screen | Surface | Scope it may select | Default |
|---|---|---|---|---|
| `citizen` | مواطن (رب أسرة) | phone | one of the demo families `f1` `f2` `f3` | `f1` |
| `merchant` | تاجر (سوق) | phone | one of the demo markets `m1` `m2` `m3` | `m1` |
| `fund` | موظف الصندوق | tablet | everything | - |

Several people may sign in to the same account at once; they share that account's view. The scope switch is the mock's
presenter tool («الأسرة» / «السوق») moved into the drawer of the role, under a «أدوات العرض التجريبي» heading.

## 2. Sign-in and session
- The meeting code comes from the environment variable `MEETING_CODE`: digits only, 6 to 8 of them. Missing or
  malformed -> every sign-in answers `503 not_configured`. No default, no test value in code.
- Compare in constant time. A wrong code answers `401 bad_code` and says nothing else.
- Limit attempts: 10 wrong codes per client address per 10 minutes, counted in the store -> `429 too_many` with
  `retryAfterSec`. The address is hashed before it is stored.
- A session is a random 128-bit id kept in the store with `{account, scope, expiresAt}`; lifetime 12 hours. The cookie
  holds only the id: `HttpOnly; Secure; SameSite=Lax; Path=/`. No signing key, no data in the cookie. (`Secure` is
  dropped only by the local dev server.)
- Every POST requires `Content-Type: application/json` and an `Origin` equal to the request's own host.
- Sign-out deletes the session in the store and clears the cookie.

## 3. Endpoints - all served by the one function
| Method and path | Auth | Answer |
|---|---|---|
| `GET /api/health` | none | `{ok, store: "redis"\|"memory", codeConfigured: boolean, rev}` - booleans and a number, never a value |
| `POST /api/login` `{account, code}` | none | `200 {account, scope}` + cookie · `401 bad_code` · `429 too_many` · `503 not_configured` |
| `POST /api/logout` | session | `200 {ok:true}` |
| `GET /api/state?rev=<n>` | session | `200 {rev, unchanged:true}` when `n` is current, else `200 {rev, me:{account, scope}, view}` |
| `POST /api/scope` `{id}` | session | `200 {rev, me, view}` · `403 forbidden` when the id is outside the account's set |
| `POST /api/act` `{a, v}` | session | `200 {ok:true, rev, view, result?}` · `200 {ok:false, reason, rev, view}` (a business refusal is not an HTTP error) · `403 forbidden` · `409 busy` |

Errors are `{error: "<code>"}`. The Arabic sentence for each code lives in the client, next to the mock's existing
messages; the reason codes of the logic (`locked`, `unknown`, `used`, `expired`, `othermarket`, ...) keep the mock's wording.
Every response carries `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow`.

## 4. Actions
- The action names are the mock's `act(a, v)` cases that change the shared state. Cases that only change what one
  device shows (open a screen, open the drawer, choose a slot before reserving, theme, keypad digits) stay in the browser.
- **Allow-list, derived in Phase 0 and then frozen:** an action belongs to the account whose pane shows its control in
  the mock. Write the table `action | account(s) | logic function | ownership check` into the wave document and build
  the server's closed table from it. Expected, to be confirmed against the mock, not assumed: reserve / cancel /
  support ticket -> citizen; verify code / payment / handover -> merchant; approve settlement / unlock a locked market /
  release an expired reservation -> fund. A control that appears in two panes, or in none, is a Phase 0 question.
- `reset` (fund only) puts `initialState()` back and bumps the revision. The client asks for confirmation first.
- The mock's wrappers that add notifications (`doReserve`, `tryVerify`, `doPay`, `doHandover`, `doApprove`,
  `doRelease`) run on the server now, so every device receives them. Text unchanged.
- `now` and the random source are supplied by the server. Dates are shown in `Africa/Tripoli` whatever the device says.

## 5. Shared state and projection
- Shared: everything `initialState()` returns, plus the notifications and the support tickets (the mock keeps those two
  in its UI layer; they move to the server state). Not shared: the mock's `ui` object (screen, drawer, slot, theme).
- `view` is the state in the SAME SHAPE the mock's render functions already read, with the parts the account must not
  see removed. This is what keeps the render functions almost unchanged.

| Account | Kept | Removed |
|---|---|---|
| citizen (family F) | family F, its reservations with their codes, its history, its notifications and tickets; every market's stock figures (to choose where to reserve) | other families; other families' reservations, codes, notifications, tickets; the audit log; settlement statements |
| merchant (market M) | market M with its stock, failed-attempt counter and lock; reservations at M **without their codes**; M's settlement statements and notifications | every code; other markets' reservations and statements; families' private data beyond the masked label the mock shows; the audit log |
| fund | all markets, reservations **without codes**, settlements, the audit log, fund notifications, all tickets | every code |

The code check itself (`verify`) runs on the server against the full state. If a render function needs a field this
table removes, that is a finding: report it, do not widen the projection.

## 6. Store
- Interface: read `{state, rev}`; write `state` only if `rev` is still the one read (compare-and-set, atomic on the
  server side of the store); sessions and attempt counters with expiry.
- `act` = read -> apply the logic on a copy -> compare-and-set; on a lost race re-read and re-apply, at most 3 times,
  then `409 busy`. The logic's own guards decide the outcome on the fresh state.
- Memory store: for tests and the local dev server, selected only by `STORE=memory`. On Vercel (`VERCEL` is set) the
  memory store is refused.
- Redis store: `@upstash/redis` over REST. Environment names are injected by the Vercel Marketplace store; read the
  first pair present: `KV_REST_API_URL` + `KV_REST_API_TOKEN`, then `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`.
  Neither -> `503 not_configured`. The leader confirms the real names from the Vercel project; never print a value.
- Command budget (free plan: 500K commands a month): a state read is cached in the instance for at most 1 second;
  `GET /api/state` with a current `rev` costs no more than that cached read; a mutation always reads fresh. Sessions
  are cached in the instance for 60 seconds. Keys carry one prefix, e.g. `fundsim:`.
- First read with no state in the store seeds `initialState()`.

## 7. Client timing
Poll `GET /api/state?rev=` every 2.5 seconds while the page is visible; stop while hidden; once immediately on return.
An `unchanged` answer renders nothing. After the device's own action, render from the action's response at once.
