---
name: hrapp-screen-mockup
description: "Produce a mockup of a screen BEFORE it is built, in one of two types: WEB (a desktop or tablet screen, assembled inside this repository from its central hrapp-* stylesheets) or PWA-MOBILE (a phone app screen or flow with an app bar, a side drawer, a home dashboard and notifications). Each type serves one of two purposes: an inert acceptance reference that the operator approves and the executor builds the Razor view to match, or an interactive demo prototype for a proposal or a client meeting. Load it when a wave creates a new screen or re-lays an existing one, when a prompt lists it, or when the operator asks for a mockup, an HTML mock, a PWA or mobile prototype, a tablet console, or a demo of a product that is not built yet. It grants no scope."
---

<!-- Added on branch docs/hrapp-leaveaccr-00-design-plan (2026-12-04). New file under .claude/skills/<name>/, leader-authored.
     Ruling: operator, 2026-12-04 Africa/Tripoli — _AI_WORKPLAN/03_WAVES/HRAPP_LEAVEACCR_00_DESIGN_PLAN.md §9 L-30 and
     _AI_WORKPLAN/03_WAVES/HRAPP_LEAVEACCR_00_DESIGN_PLAN_A1_MOCKUP.md §1 L-31. -->
<!-- Extended 2026-12-26, operator request in chat: «ادمجها … ليكون لها نوعان نوع PWA mobile و نوع ويب». Leader-authored.
     Sections 1–7 are kept line for line. New: the description above, the paragraph «Two types, two purposes»,
     section 0, sections 8–11, and the folders references/, scripts/ and examples/. -->

# hrapp screen mockup — agree on the screen before it is built

A new screen is agreed on a mockup first. The operator sees the screen, with its states and its Arabic text, on his
phone, and says «معتمد» or asks for changes. Only then does a wave write the view. This file is a procedure. It is
not an authority and it widens nothing.

**Two types, two purposes.** Section 0 picks them. Sections 1–7 were written for type WEB used as an acceptance
reference inside an hrapp wave; they bind that case unchanged. Sections 8–11 add type PWA-MOBILE and the
demo-prototype purpose.

**Order of authority.** `CLAUDE.md` → the wave prompt → `.claude/skills/wave-executor/SKILL.md` → `_DESIGN/README.md` →
`.claude/skills/hrapp-design-implement/SKILL.md` → this file.

**Who does what.**

| Role | Does | Never |
|---|---|---|
| Leader (Cowork / claude.ai session) | builds and publishes the mockup, records the approval, saves the approved copy on the wave branch | writes a view, a stylesheet or any application file |
| Operator | approves or asks for changes; the only approver | — |
| Executor (Claude Code) | builds the view to match the approved copy; reports differences | edits the mockup; treats it as proof that the screen works |

---

## 0. Pick the type and the purpose first

**Type** — what kind of screen it is.

| Type | The screen is | Viewport and shell | Rules |
|---|---|---|---|
| **WEB** | a desktop or tablet page of the application | fixed `width=1366` for an acceptance reference; fluid, with a tablet layout, for a demo | sections 2–3, `references/web.md` |
| **PWA-MOBILE** | a phone screen or flow of a mobile web app, installable or not | `width=device-width`, checked from 320 to 390 px; app bar, side drawer, home dashboard, bottom action | section 8, `references/pwa-mobile.md` |

**Purpose** — what the mockup is for.

| Purpose | Use it when | Script allowed | Sections that bind |
|---|---|---|---|
| **Acceptance reference** | a wave will build this screen in this repository | the state switcher and the theme toggle only | 1–7 in full · 8 for type PWA-MOBILE · 10 |
| **Demo prototype** | a proposal, a client meeting, a product that has no code yet | a working flow over synthetic data | 3 except its script line and its viewport line · 4.1, 4.3, 4.5 · 7 · 8 · 9 · 10 |

- One page may carry both types, each in its own frame: for example two phone apps and one tablet console. Each frame
  follows its own type.
- The wave plan or the operator names the type and the purpose. When neither does, ask in ONE decision row: lettered
  options, the recommended one marked ⭐. A bare «موك» for a screen of a wave means WEB + acceptance reference, as
  before this extension.
- A demo prototype never becomes an acceptance reference by itself. A wave that will build one of its screens gets its
  own acceptance mockup of that screen, cut from the demo, with markers and a notes list (section 3).

---

## 1. When a mockup is required

| Wave | Mockup |
|---|---|
| adds a new view under `Views/**` | **required**, one per screen |
| changes the sections, the columns or the flow of an existing screen | **required** for that screen |
| converts an existing screen to the design system with the same layout | not required (`hrapp-design-implement` alone) |
| GREEN-FAST (wording, a stylesheet declaration, a doc line) | not required |
| bug fix with no visible layout change | not required |

In doubt, the leader asks the operator in one decision row. A wave plan names each screen that needs a mockup; the
mockup approval comes before the implementation approval of that wave and never replaces it.

---

## 2. What the leader reads (at the wave's Base)

1. The wave plan: what the screen is for, its fields and columns, its states, who may open it.
2. `_DESIGN/README.md` §3 (numbers, dates, bidi) and §5 (branch scope, lock, approval, permission patterns).
3. `.claude/skills/hrapp-design-implement/reference/component-map.md` — the `ah-*` class of each component. Every row
   is a LEAD: open the cited rule before relying on it. `reference/canvas-component-spec.md` only for a component the
   map marks MISSING.
4. The central stylesheets, to inline them: `wwwroot/css/hrapp-tokens.css`, `hrapp-components.css`, `hrapp-shell.css`,
   `hrapp-icons.css`, `hrapp-dark.css`. Their order is the order of the `<link>` elements in the layout, tokens last.
5. One already-converted view of the same module, as the markup pattern.
6. `_DESIGN/icons/icon-map.json` and the sprite, for icon names.

When the session can hold a clone of the repository, assemble the page on disk so the stylesheet bytes do not pass
through the conversation. Otherwise fetch the files through the GitHub tools.

---

## 3. How the mockup is built

One self-contained HTML file per screen.

**It uses the project's own rules, not a look-alike.**

- `<html lang="ar" dir="rtl">`, `<body class="ah-shell-body">`, the theme switched by `data-theme` exactly as the
  application does.
- The five `hrapp-*` stylesheets are inlined verbatim, each in its own `<style>` block with a comment naming the file
  and the Base SHA it was read at. Bootstrap RTL may be loaded from `cdn.jsdelivr.net` at the version the repository
  ships under `wwwroot/lib`; nothing else is loaded from the network.
- Only `ah-*` classes that exist. No new rule, no colour literal, no inline `style=` for looks.
- One block marked `/* MOCKUP-ONLY */` is allowed for the mockup's own chrome: the state switcher, the theme toggle,
  the numbered markers and the notes list. Nothing in that block styles the screen itself.
- A component the screen needs and the map marks MISSING is drawn plainly and tagged on the page
  «مكوّن غير موجود — يحتاج قرار». It is listed as a design gap (`<WaveId>-S<n>`). It is never improvised silently.

**It shows the whole screen, not the happy path.**

- A list screen: loaded, empty, error, no-permission. A form: the validation-error state. A locked state where the
  screen can be locked. A switcher in the mockup chrome moves between them.
- Branch scope is displayed as the real screens display it. Locked = visible, disabled, with the reason. Status =
  colour + icon or dot + text.
- `<bdi>` around every Latin token, numeric cells `ah-num`, dates `DD/MM/YYYY`.
- Real professional Arabic text. No lorem ipsum, no transliteration, no emoji.

**It carries the decisions.**

- Every element that embodies a rule gets a numbered marker, and the notes list under the screen says which rule:
  the id from the wave plan and one line of text. A reviewer reads the notes and knows what he is approving.
- An open question is a marker too, tagged «سؤال مفتوح», with its options.

**It is inert and holds no real data.**

- Synthetic data only: «موظف 1», «موظف 2», plausible figures. No real name, employee number, salary, phone, e-mail,
  host or configuration value.
- No request, no storage, no form that posts. The only script is the state switcher and the theme toggle.
- `<meta name="viewport" content="width=1366">`, so a phone shows the desktop layout scaled instead of reflowing it.
  A 390 px variant only when the wave plan puts mobile in scope.

**Limit to state on the page.** The legacy stylesheets the layout still loads are not inlined. The mockup is an
agreement on layout, content, states and wording. It is not a pixel reference: the built screen, seen in the lab, is.

---

## 4. Publishing and approval

1. Publish the file as a private page with the session's artifact tool, titled
   `hrapp mockup — <WaveId> — <screen>`. A session without an artifact tool sends the HTML file to the operator.
2. Give the operator one table: the decisions the mockup embodies (marker, rule id) and the open questions.
3. A change request republishes the same page as a new version. Versions are labelled `v1`, `v2`, …
4. The approval is recorded verbatim in the wave document §10 as a `D<n>` row naming the screen, the version and the
   commit of the saved copy. Silence is not approval.
5. The leader does not change who can see the page.

---

## 5. The approved copy in the repository

```
_AI_WORKPLAN/03_WAVES/<WaveId>_mockup/<screen-slug>.html     the published HTML, unchanged
_AI_WORKPLAN/03_WAVES/<WaveId>_mockup/README.md              approval line verbatim · version · Base SHA of the inlined
                                                             stylesheets · the numbered decisions · the design gaps
```

The leader pushes both to the wave branch. They are listed in the BASELINE Allowed paths as leader-authored. The
secret-scan of the wave covers them like any other file.

---

## 6. What the wave prompt says, and what the executor does

**Prompt.** `## SKILLS` carries `hrapp-screen-mockup · .claude/skills/hrapp-screen-mockup/SKILL.md · required` beside
`hrapp-design-implement` and `local-lab-observation`. Each numbered decision of the mockup is one acceptance row.

**Executor.**

1. Read the approved copy and its README before any edit. Do not edit either.
2. Build the view with the same `ah-*` classes, in the same order, following `hrapp-design-implement` §3.
3. Reach on screen every state the mockup shows (`local-lab-observation`), light and dark.
4. Put a differences table in the PR: `# | element | mockup | built | reason`. A difference with no reason is a
   finding. "No differences" is written as a row, not left out.
5. Flag, never fix by yourself:
   - a state that needs data the view does not receive (it would need a Controller change with its own acceptance row);
   - a central stylesheet rule that changed since the mockup's Base SHA and changes this screen;
   - anything the mockup shows that a server rule forbids. The server rule wins.

---

## 7. What a mockup never is

- Not a design-system change. A new token or a new shared class is a design decision: `GATE — <WaveId>/DESIGN-GAP`,
  canvas and `_DESIGN/` first.
- Not evidence. Standing Lab Observation still binds the wave.
- Not an authorization or a branch-scope decision. It displays what the server decides.
- Not a place for real data, and not a public page.

---

## 8. Type PWA-MOBILE

Everything in section 3 holds except its viewport line: the page carries
`<meta name="viewport" content="width=device-width, initial-scale=1">` and the phone layout is the real layout, not a
desktop scaled down. Measurements, markup and the tablet variant: `references/pwa-mobile.md`. In short:

- **Shell.** An app bar with a menu button, the screen title and a bell showing the unread count; a scroll area; one
  primary action fixed to the bottom; a side drawer that opens from the start side (the right, in Arabic) over a scrim.
- **Home.** Every app opens on a home dashboard. Its first block is «الموعد القادم»: a calendar tile, one strong line,
  one status chip and one button. It changes with the state of the record: before, during, after.
- **Navigation.** The drawer lists the screens of the app. Every item opens a real screen; no item is a dead end.
- **Notifications.** Each event of the flow adds a notification for every party it concerns. The bell count is the
  unread count; opening the list and leaving it marks them read.
- **Lists, not tables.** Rows, key–value lists and option rows. A table belongs to type WEB.
- **Touch.** Targets of 44 px and never under 40, a 16 px side gutter, no horizontal scroll at 320, 360, 375 and
  390 px, no clipped text.
- **On a wide screen** the phone screen sits in a 372 px frame with a status bar. On a real phone there is no frame and
  no drawn status bar.
- **Inside this repository** the tokens and every `ah-*` class come from the central stylesheets exactly as section 3
  says. A mobile component the map marks MISSING is tagged «مكوّن غير موجود — يحتاج قرار» and listed as a design gap.
- A mockup shows a PWA; it does not make one. Manifest, service worker, offline cache and push belong to a separate,
  explicitly scoped wave.

---

## 9. Purpose: demo prototype

For this purpose only, two lines of section 3 are replaced: the page may run a working flow, and its state lives in
one in-memory object. The rest of section 3 holds: synthetic data, no request, no real name, professional Arabic.
Structure and the reference implementation: `references/demo-prototype.md` and `examples/pwa-demo.html`.

- **It says what it is.** A chip «نموذج تجريبي · بيانات وهمية» stays visible outside the product frames at all times. No
  logo, name or wordmark of a real organisation. A palette may follow a site the operator names: read it from the
  rendered site, never guess it.
- **Presenter strip, outside the product.** The chip, a theme switch, the steps of the cycle, one line saying who acts
  next, one button that performs the next step, and a tools drawer (switch the sample record, reset, rejection
  scenarios). It collapses, and it starts collapsed on a phone. Nothing of it appears inside a product frame.
- **One state, several surfaces.** The same state object feeds every frame, so an action in one app shows in the
  others at once.
- **Logic is separate and tested.** Pure functions between `/*LOGIC-START*/` and `/*LOGIC-END*/`, with no DOM access.
  A Node test runs the whole cycle and every refusal before the page is published (section 10).
- **Refusals are part of the demo.** Every guard the product promises has a scenario button that triggers it.
- **Details carry the demo.** Today's real date in appointments, figures that agree between surfaces, a light and a
  dark theme with a visible switch, an icon set drawn for the product.
- **Say what is invented.** The reply that delivers the page lists every figure, date and record that was made up.

---

## 10. Check before the operator sees it

| # | Check | How |
|---|---|---|
| 1 | logic (demo prototype) | a Node test over the logic block: the full cycle and each refusal. Pattern: `examples/pwa-demo.logic-test.js` |
| 2 | the script parses, no page error, every icon reference resolves | `python scripts/verify_mockup.py <page.html>` |
| 3 | no horizontal scroll | same script: 320, 360, 390, 768, 1024 and 1366 px; every surface and every menu item; light and dark |
| 4 | touch targets | same script: nothing interactive under 40 px on a phone width |
| 5 | one look | `--shots <folder>`: open the images once. The script waits for animations before each capture |
| 6 | contrast | measured on rendered colours, both themes; body text 4.5:1 or more |

- Run checks 2–4 again after EVERY change, however small. One new button in a header is enough to bring horizontal
  scroll back on a phone.
- What was not run is written «NOT TESTED»: a real phone or tablet, touch, Safari, a screen reader. A static check is
  never reported as a device test.
- The script needs Python with Playwright and a Chrome binary. A session without them reports checks 2–6 as NOT TESTED.

Details: `references/verification.md`.

---

## 11. Where type PWA-MOBILE and the demo purpose come from

First used on 2026-12-26 for a proposal demo with three surfaces: two phone apps and one tablet console. The page is
kept as `examples/pwa-demo.html`. What went wrong on the way, and the rule each mistake produced, is in
`references/lessons.md`. Read that file before the first PWA-MOBILE mockup or the first demo prototype of a session.
