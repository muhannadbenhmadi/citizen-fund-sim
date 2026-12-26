# Type WEB — additions to SKILL.md sections 2 and 3

Sections 2 and 3 of `SKILL.md` are the rules of type WEB as an acceptance reference in the hrapp repository. This file
adds only what those sections do not cover.

## 1. Acceptance reference (unchanged)

- Desktop: `width=1366`, the five `hrapp-*` stylesheets inlined, `ah-*` classes only, state switcher, numbered markers,
  notes list. Nothing here changes that.
- Tablet in scope: only when the wave plan says so. Then add a second file at `width=1024` (landscape) or `width=768`
  (portrait). One file per width; do not make one file reflow.

## 2. Demo prototype of a console or dashboard

The reference is the fund console in `examples/pwa-demo.html`.

**Shell**

| Part | Rule |
|---|---|
| Side rail | at the start side, in the brand colour: logo and product name · one item per screen with icon, label and count · dark-mode switch · signed-in user. 236 px; the menu button collapses it to 72 px (icons only, labels kept in `aria-label`) |
| Top bar | light surface, hairline under it: menu button · screen title and a line of context (cycle, date) · bell |
| Content | panels on the page background. One level of panels; no panel inside a panel |
| Under 720 px | the rail is replaced by the drawer of `references/pwa-mobile.md` section 4 |

**Home of a console**

1. One strip of the four figures that matter, across the full width. Small label under each figure; no icon tiles.
2. Column A: «الموعد القادم» (the next scheduled operation, then the next two as rows) · «يحتاج إجراءً» (each row is
   one thing to do, with its button or its warning chip; an empty list says so).
3. Column B: progress per branch or market as the three-part bar · the three latest audit entries with a link to
   the full log.

**Other screens**: full-width panels. A wide table is allowed here; give it its own horizontal scroll region.

**Follow the surface, not the window.** The console pane is a named container (`container: fund / inline-size`) and
every layout rule of the console is a `@container` rule. The same markup is then correct on a tablet, in a frame on
a wide page, and on a phone.

**Frame on a wide page**: `flex: 1 1 900px; max-width: 1100px`, 772 px high. Under about 1700 px of window width it
wraps to its own row under the phones; the «next step» button scrolls it into view when its turn comes.
