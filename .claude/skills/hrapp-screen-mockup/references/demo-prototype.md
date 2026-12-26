# Purpose: demo prototype — structure and details

Read with `SKILL.md` section 9. The reference implementation is `examples/pwa-demo.html` (one file, about 95 KB, no
build step, no library). Copy its structure; replace its content.

## 1. Before writing

Settle these four in one message. If the operator asked to build directly, state your answers as assumptions in the
reply that delivers the page.

1. The cycle the demo must show, as 4–6 named steps, and who performs each.
2. The surfaces: which phone apps, which console.
3. The guards worth showing as refusals.
4. The palette reference, if the operator names one.

## 2. Page anatomy

```
presenter strip            outside the product; collapsible; collapsed on phones
role switcher              under 1180 px only: one surface at a time
stage
  pane · phone frame       type PWA-MOBILE
  pane · phone frame       type PWA-MOBILE
  pane · tablet / console  type WEB, follows its own width
```

**Presenter strip** — the only place where demo tooling lives.

| Part | Rule |
|---|---|
| Chip | «نموذج تجريبي · بيانات وهمية». Visible when the strip is collapsed too |
| Theme switch | sun or moon icon with its label; icon only under 640 px |
| Step track | the steps of the cycle; done, current, to do |
| Hint | one line: who acts next and what; one grey line: why it matters |
| Next-step button | performs the next step through the same code path a tap would use, then shows the surface where it happened |
| Tools drawer | switch the sample record · switch the sample branch or outlet · reset · one button per refusal scenario |

## 3. Code structure

```
<script>
/*LOGIC-START*/   constants, initialState(), pure functions: reserve, verify, pay, handover, release, approve, stage
/*LOGIC-END*/     no document, no window, no Date.now inside; time and randomness are passed in
if (typeof document !== 'undefined') {
  fresh()         initialState() + UI state + seeded notifications
  shell()         status bar, app bar, scroll area, bottom area, drawer — one function for every surface
  renderX()       one per surface; builds one HTML string and sets innerHTML
  doReserve() …   one wrapper per logic call: calls it, sets UI state, pushes notifications
  nextStep()      reads stage(), calls the wrapper of that step
  act(a, v)       the single dispatcher; ends with render()
  listeners       one click listener on document using data-act / data-v; change for selects; Escape for the drawer
}
</script>
```

Rules that kept the reference stable through five redesigns:

- The logic block never reads UI state other than what is passed to it, and was not edited once while the screens
  were rebuilt. Redesign the render functions; leave the logic and its test alone.
- A step button and a tap call the same wrapper. The guided demo can never show something a user could not do.
- A refusal returns a reason code; the UI maps the code to an Arabic sentence that names the recovery.
- UI-only fields added later (appointment slot, notifications, tickets) are attached in the UI layer, not in the
  logic block, so the logic test stays valid.

## 4. Synthetic data that holds together

- Names: «الأسرة التجريبية 1», «السوق التجريبي 2». Never a real person, shop, phone or id. Masked values are invented.
- Quantities and examples come from the proposal document when it has them; say so on the page or in the reply.
- Totals on one surface equal the sum of what another surface shows. When the opening figures imply activity that
  the demo does not model (other families' reservations), keep one documented base number per branch and add the
  modelled records to it.
- Appointments and deadlines are computed from today's date. Month and weekday names are Arabic strings in the file.
- Prices, past cycles, schedules: allowed, and listed as invented when the page is delivered.

## 5. Theme

- All colours are tokens in `:root`. The dark set is written twice: under
  `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) … }` and under `:root[data-theme="dark"]`.
- A visible switch sets `data-theme` on `<html>` and stores the choice in `localStorage` inside `try/catch`.
- Dark is calm: a neutral near-black with a slight bias toward the brand hue, a muted accent, a faint band gradient.
  No pure white fill anywhere: the next-step button, the badge, the logo square and the QR background each have their
  own token with a dark value.
- State colours (success, warning, error) are separate from the accent and keep their meaning in both themes.

## 6. Palette from a reference site

1. Open the site in a browser tool and read computed styles: backgrounds weighted by area, text colours weighted by
   length, gradients, borders. A text fetch does not return colours.
2. Take the band gradient, the page background, the ink, the muted text and the hairline.
3. Check white text on the band. If it is under 4.5:1, darken the lighter end of the gradient.
4. Take colours only. No logo, name, wordmark or page layout of the reference.

## 7. Icons drawn for the product

- 24 px grid, stroke 1.75, round caps and joins, squared corners with small radii.
- One soft tone block per icon: `fill="currentColor" stroke="none" opacity=".32"` written as attributes on the shape.
- Take the geometry from the logo. In the reference the logo is three stepped bars, so the stock icon is three bars
  with different fills, the menu is three lines of stepped length, the home roof is stepped.
- Draw for Arabic: lines of text and stepped bars start from the right.
- Controls with a fixed meaning (check, close, back, warning, backspace) keep their familiar shape.
- All symbols live in one inline `<svg><defs>` sprite and are used with `<use href="#i-name">`.
- Look at the whole set once, large and at 22 px, light and dark, before publishing.

## 8. Craft floor

Checked on the built page, not intended:

- No card inside a card. No coloured side stripe on a note or a row. No label line above a heading.
- No emoji as icons. No row of big-number tiles as the page structure. No gradient text.
- One authored motion (the drawer slide, or the bar that settles after a hand-over), ease-out, off under
  `prefers-reduced-motion`.
- Selection colour, caret colour, focus ring and thin scrollbars are themed from the tokens.
- Controls say what they do: «احجز الحصة», «تأكيد تسليم الحصة». Errors say what happened and what to do next.

## 9. The page as a published artifact

- No `alert`, `confirm`, `prompt`, download or print. Dialogs are built into the page.
- Fonts from Google Fonts only; no other network request.
- When `window.claude.hot` exists, register `snapshot(() => state)` and start from `ready()`, so a new version does
  not reset a demo in progress. Validate the restored object before using it.
- A `<meta name="claude:search">` line after the title: what the page is, in two to four sentences, no private name.
- The page stays private. The leader does not change who can see it.
