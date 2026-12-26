# PROJECT_SEAT - citizen-fund-sim

Leader-authored. Facts of this repository for the wave leader and for executors. An executor never edits this file.

## 1. Repository
| Field | Value |
|---|---|
| Repo | `muhannadbenhmadi/citizen-fund-sim` (private) |
| Default branch / PR target | `main` |
| Task branches | `wave/<slug>` (implementation), `docs/<slug>` (documents only) |
| Purpose | Meeting demo of the citizen support fund cycle: three fixed accounts, one shared live state, phones and a tablet |
| Data | Synthetic only |
| Operator | Muhannad Ben Hmadi - decides, merges, owns the Vercel account |
| Leader | Claude (claude.ai / Cowork), `cowork-wave-leader-s5` |
| Executor | Claude Code on the operator's machine, `.claude/skills/wave-executor` |

## 2. Stack and layout
- Server: TypeScript, Node, ONE Vercel Function (`api/index.ts`), framework-free handlers in `lib/`.
- Client: static files in `public/` - plain HTML, CSS and ES-module JavaScript. No framework, no bundler, no build step.
- Logic: one ES module (`public/logic.js`) holding the mock's tested block byte for byte; the server imports it, the
  browser loads it.
- State: one JSON document with a revision in a Redis store (Vercel Marketplace, Upstash), compare-and-set writes.
  Memory store for tests and local runs only.
- Layout and method: `.claude/skills/fund-sim-app/SKILL.md`.

## 3. Build and test (§Build)
| Command | Meaning |
|---|---|
| `npm ci` | install |
| `npm run typecheck` | `tsc --noEmit`, 0 errors |
| `npm test` | `node:test` suite; the RELAY states passed / total |
| `npm run dev` | local server on loopback, `STORE=memory`, code from the process environment |
| `npm run smoke` | three-account cycle over HTTP against the local server |
There is no production build command: Vercel serves `public/` and compiles `api/`.

## 4. Packages (§Packages) - closed list
| Kind | Package |
|---|---|
| runtime | `@upstash/redis` |
| dev | `typescript`, `tsx`, `@types/node` |
Anything else needs an operator ruling (`GATE .../SCOPE-AMENDMENT`).

## 5. Governance (§Governance) - frozen / leader-only paths
`.claude/**` · `CLAUDE.md` · `_AI_WORKPLAN/PROJECT_SEAT.md` · `_AI_WORKPLAN/03_WAVES/*.prompt.md` ·
`.claude/skills/hrapp-screen-mockup/examples/*` (the approved design and its test) · `.vercelignore`.
`vercel.json`: an executor may add the `/api` rewrite and function settings; `outputDirectory` and the noindex header stay.

## 6. Guards (§Guards) - never weakened; each has a test that fails when it is removed
1. No meeting code configured -> sign-in refuses; no default code in code.
2. On Vercel, no store configured -> the API refuses; no memory fallback.
3. No valid session -> 401 (health and sign-in excepted).
4. Role allow-list: closed table `action -> accounts`.
5. Ownership: citizen within the selected family, merchant within the selected market.
6. Projection: a reservation code only in its own family's response; no other family in a citizen's response; the
   audit log only for the fund.
7. Compare-and-set writes; a lost race is retried on fresh state or refused.
8. The demo flag on every screen; noindex on every response.

Secret-scan regex for every diff: `password|passwd|secret|api[_-]?key|token|connectionstring|server=|data source=|user id=|MEETING_CODE\s*[:=]\s*["']?\d|KV_REST_API_TOKEN\s*[:=]|UPSTASH_REDIS_REST_TOKEN\s*[:=]|redis(s)?://`
Every hit is explained (a variable NAME is expected; a VALUE is a stop).

## 7. Hosting and environment (names only - never a value in any record)
| Item | Value |
|---|---|
| Platform | Vercel, team `muhaymin1`, plan Hobby |
| Project | (filled by the leader when the project is linked) |
| Deploys | Git integration: `main` -> production, other branches -> preview (previews are behind Vercel sign-in) |
| Served | `public/` only (`vercel.json` `outputDirectory`) |
| `MEETING_CODE` | set by the operator in the Vercel project; 6-8 digits |
| Store names | injected by the Marketplace store; expected `KV_REST_API_URL` + `KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`; the leader confirms the names from the project |
| Store budget | free plan: 500K commands a month (Upstash pricing page, read 2026-12-26) |

## 8. Language
Workplan documents, prompts, commits and PR bodies: English. Screen text: Arabic (RTL). Operator channel: Arabic,
short, options lettered with one star (D-LANG, from the operator's standing preference).

## 9. Skills (§Skills) - wave kind -> rows of the prompt's `## SKILLS` table
| Skill | Path | App wave (api / lib / public) | Docs-only wave |
|---|---|---|---|
| wave-executor | `.claude/skills/wave-executor/SKILL.md` | required, at start | required |
| fund-sim-app | `.claude/skills/fund-sim-app/SKILL.md` (+ its three references, each at its step) | required | - |
| hrapp-screen-mockup | `.claude/skills/hrapp-screen-mockup/` - `references/pwa-mobile.md`, `references/lessons.md`, `references/verification.md` only | required for any `public/` change | - |
| ponytail | `.claude/skills/ponytail/SKILL.md`, level `full` | required, before the edit | - |
| mobile-ux-workbench, impeccable | installed on the machine, if present (not tracked here) | optional, for a NEW screen only | - |

Skills looked at and not adopted (2026-12-26): `ponytail-review` / `ponytail-audit` (a second report format; the
verifier covers it), `local-terse-skills` caveman family (the executor already answers in fixed blocks),
`offline-wave-harness`, `local-lab-observation`, `ui-rtl-darkmode-review`, `smoke-closure` and the `*-wave-planner`
skills (written for the ASP.NET Core HR system), Orchestration-Plugin `wave-*` skills (a second orchestrator;
its four agents ARE adopted under `.claude/agents/`).

## 10. Delegation and models
| Role | Agent | Model |
|---|---|---|
| Main session - the only writer | - | Opus for an app wave; Sonnet for a docs-only or display-only wave |
| Discovery (inventories) | `wave-explorer` | Haiku |
| Architecture and risk, before the edit | `wave-reviewer` | Sonnet |
| Verification, after the edit | `wave-verifier` | Sonnet; Opus when the diff touches §6 |
| Drafts (PR body, report) | `wave-docs` | Haiku |
Local or free-tier models (L2 / L3): none approved. §AI-Providers: empty.

## 11. Rulings registry
| Id | Date | Gate | Operator's words (verbatim) | Selected |
|---|---|---|---|---|
| D0 | 2026-12-26 | request | «هل يمكننا كتابة تطيبق محاكاه بثلاثة حسابات مثبتة في الكود من TS أو Python "الاخف و الاسرع" وضعه في موقع فيرسال  لعرضها من هواتف المجتمعين» | a simulation app, three fixed accounts, on Vercel, for the attendees' phones |
| D1 | 2026-12-26 17:50 | A2 plan | «تم ربط فيرسال + كما اوصيت +كلود كود للتنفيذ موجة واحدة كون له مهارة و و استخدم المهارات التي استخدمتها في التصميم ابحث عت اي مهارات تستفيد بها https://github.com/muhannadbenhmadi/ أو من مهارات المشاريع الموجودة افتح مستودع جديد للمشروع» | the leader's recommendations: TypeScript; 1.a shared live state with a small store; 2.a account names in code + one meeting code kept in Vercel settings; Claude Code executes in ONE wave; a project skill; the design skills reused; a new repository |
| D2 | 2026-12-26 17:51 | A2 plan | «لا تنسى تفويض النماذج + و السيافات الفرعية» | the prompt states a model per role and uses subagents (sub-contexts) |
| D3 | 2026-12-26 18:02 | - | «تم تكوين المستودع https://github.com/muhannadbenhmadi/citizen-fund-sim» | the operator created the repository |

Design rulings carried from the mock work of the same day (verbatim): colours «الالوان يجب ان تكون مثل https://hakomitna.ly/» ·
dashboards «صفحة صفحة رئيسية dashboard للجميع وخاصة للمواطن  الموعد القادم +اشعارات يجب ان يضهر المmok كانه المنتج النهائي التفاصيل مهمة جدا للعرض +قائمة درج جانبية» ·
dark theme «وضع dark لماع اكثر من اللزوم» · fund surface «واجههة الصندوق غالبا ما تكون tablet mode» ·
icons «الايقونات متداولة جدا الا نضع ايقونات خاصة بنا؟».

Leader assumptions - not rulings; the operator can change any of them in one line:
| Id | Assumption |
|---|---|
| LA-1 | The meeting code is 6-8 digits, typed on the mock's keypad. |
| LA-2 | The citizen account can switch between the three demo families and the merchant between the three demo markets (the mock's presenter tools, moved into the drawer). |
| LA-3 | The fund account has a reset of the demo state. |
| LA-4 | Sessions live in the store for 12 hours; the cookie holds a random id only. |
| LA-5 | Devices poll every 2.5 seconds; no websocket. |
| LA-6 | The logic stays plain JavaScript (the tested block, unchanged); TypeScript is the server around it. |
| LA-7 | Wave class AMBER (synthetic data, no real money or identity), main session on Opus because of sessions and concurrent state. |

## 12. Not in this repository
Project index (graphify map): none - a repository of this size is read by grep. Knowledge vault: none.
§Fast-Lane: absent (no GREEN-FAST lane). Executor bootstrap: `.claude/skills/wave-executor/SKILL.md`, tracked, lean
core adapted from Dawam.

## 13. Seed
The first commit went directly to `main` because an empty repository has no base for a Pull Request. It holds
governance, skills, agents, the approved mock, `vercel.json`, `.vercelignore` and a placeholder page - no app code.
Every later change goes through a `wave/*` or `docs/*` branch and a PR.
