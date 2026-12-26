# Type PWA-MOBILE — rules, measurements, markup

Read with `SKILL.md` section 8. The working reference is `examples/pwa-demo.html`: the citizen app and the merchant
app in it are type PWA-MOBILE. Class names below are the ones that file uses; inside the hrapp repository use the
`ah-*` class the component map gives for the same part, and tag the part as a design gap when the map has none.

## 1. Page and frame

| Item | Rule |
|---|---|
| Document | `<html lang="ar" dir="rtl">`, `<meta name="viewport" content="width=device-width, initial-scale=1">` |
| On a phone (under 1180 px) | the screen fills the width, max 480 px, no frame, no drawn status bar |
| On a wide screen | a 372 × 772 px frame, radius 32 px, inner scroll, a status bar drawn above the app bar |
| Several surfaces | under 1180 px one surface at a time, chosen by a three-button switcher that sticks to the top |
| Side gutter | 16 px inside the screen at every width |
| Units | logical properties (`inline-start`, `inline-end`) for every new spacing and position |

## 2. Shell anatomy, top to bottom

1. **Top band** in the brand colour: status bar (wide screen only) · app bar · optional greeting block.
2. **App bar**: menu button (44 × 44) at the start · title and one sub-line · bell button (44 × 44) at the end with the
   unread count as a badge. The bell's `aria-label` carries the count.
3. **Scroll area**: sections separated by one hairline. No card inside a card.
4. **Bottom area**: one primary action, full width, 52 px high, sticky to the bottom of the viewport on a phone. It
   shows the amount when the action has one. A destructive or secondary action is NOT sticky: it flows with the content
   (class `flow`), so it never covers what the user is reading.
5. **Drawer and scrim**, rendered only while open.

## 3. Home dashboard

Order of blocks:

1. Greeting: who is signed in, one line of context (members, cycle, branch).
2. **«الموعد القادم»**, lifted over the edge of the top band: calendar tile (month strip + day number) · one strong
   line · one grey line · one status chip · at most one button. Write one variant per state of the record:
   - before: the deadline to act, with the days left;
   - during: the appointment itself (day, time window, place) and a button to the code or the detail;
   - after: when the next cycle opens.
   Dates come from today's real date.
3. Progress of the current cycle: three named steps, filled as they complete, and the total.
4. The two latest notifications and a «عرض الكل» link.
5. Row links to the main screens: icon in a tinted square, title, one grey line, chevron.

Not on a home screen: a row of large number tiles, identical icon cards, a carousel.

## 4. Drawer

- Opens from the start side (the right in Arabic), 84 % of the width, max 300 px, over a scrim.
- Header in the brand colour: logo mark · name · one line of role · close button.
- One item per screen: icon, label, count badge where a count exists (unread, pending). The current screen carries
  `aria-current="page"`.
- Below the items: the dark-mode switch (`role="switch"`), then the product name.
- Closes on: an item, the scrim, the close button, Escape. Focus moves to the first item when it opens.
- The slide animation plays once, on open, 300 ms, ease-out. It does not replay when another surface re-renders.
- Every item opens a screen that exists. An item with nothing behind it is removed, not disabled.

## 5. Notifications

- Each event of the flow pushes one notification to every party it concerns (the citizen, the merchant, the back
  office), with a tone: information, success, warning.
- A row: tone icon in a circle · title · time · one or two lines of body. Unread rows carry a dot after the title.
- The list marks its rows read when the user leaves it, not when it opens.
- Seed two or three older notifications so the list is never empty on first open; make at least one unread.

## 6. Content patterns

| Need | Pattern | Not |
|---|---|---|
| Items with quantity and price | `.lines`: name + grey sub-line · quantity · amount, dashed separators | a table |
| Label and value | `.kv` definition list | two-column table |
| Records with a state | `.rows`: title + grey line · state chip or one button | cards |
| Choose one of a few | option rows, 60 px high, radio mark, state line under the name | a select |
| Choose one of two or three | segmented control | tabs |
| Numeric code | six slots + an on-screen keypad, both `dir="ltr"` | a text input that opens the OS keyboard |
| Stock or progress | the three-part bar: delivered · reserved (hatched) · available | a ring, a sparkline |
| Status | chip: colour + icon or dot + text | colour alone |

Latin tokens, ids, references and time ranges sit in `<bdi>`. Numbers use tabular figures.

## 7. Numbers that are checked

| Check | Value |
|---|---|
| Touch target | 44 px; nothing under 40 px |
| Phone widths | 320, 360, 375, 390 — no horizontal scroll |
| Body text contrast | 4.5:1 or more, both themes |
| Text on the brand band | white on the band must reach 4.5:1; darken the band, never lighten the text |
| Sticky bottom action | does not cover the last field or the last row |

## 8. Tablet and console on the same page

A back-office console shown beside the phones is type WEB (`references/web.md`). It follows its OWN width, not the
window's, through a container query on its pane:

| Width of the console | Layout |
|---|---|
| under 720 px | app bar + drawer, one column (a phone) |
| 720 px and more | fixed side rail (236 px, collapses to 72 px) + light top bar, one column of panels |
| 900 px and more | the same, panels in two columns |

## 9. What stays out of a mockup

Manifest, service worker, cache, install prompt, push, background sync. For that work read the PWA reference of the
`mobile-ux-workbench` skill and put it in its own wave.
