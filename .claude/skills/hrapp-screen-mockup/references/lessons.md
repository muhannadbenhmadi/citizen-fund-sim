# Lessons from the first PWA-MOBILE demo (2026-12-26)

One working day, one page, seven versions. Each row is a mistake that reached the operator, or was caught just
before, and the rule it produced. The rules are already in `SKILL.md` and the other references; this file is why.

| # | What happened | Rule |
|---|---|---|
| 1 | Version 1 drew two phone apps as desktop panels full of tables. Operator: «UI\UX سيئة». | The type decides the shell. A phone screen has an app bar, lists and one bottom action. Tables belong to type WEB. |
| 2 | Cards inside cards, coloured side stripes on messages, generic look. | Craft floor, `demo-prototype.md` section 8. Check it on the built page. |
| 3 | The presenter strip filled the whole first screen of a phone; the product started below the fold. | Demo tooling is collapsible and starts collapsed on a phone. Switchers and reset live in a tools drawer. |
| 4 | A sticky footer holding «إلغاء الحجز» covered the code the user had come to see. | Only the primary action sticks. Secondary and destructive actions flow with the content. |
| 5 | Operator: «يجب أن يظهر كأنه المنتج النهائي»: a home page for every role, the next appointment, notifications, a drawer. | These four are the default of type PWA-MOBILE, not extras. Every drawer item opens a real screen. |
| 6 | A drawer captured during its slide looked clipped and broken. | Wait 600 ms before capturing anything animated. |
| 7 | Operator: «أين التغيير بين وضع dark و light». The page only followed the device. | A visible theme switch, in the strip and in every drawer; the choice is stored. |
| 8 | Operator: «وضع dark لماع أكثر من اللزوم». Saturated green ground, bright cyan accent, white buttons. | Dark is neutral near-black with a muted accent. Every bright fill has its own token with a dark value. |
| 9 | The new theme button brought back horizontal scroll at 390 px, then again at 320 px after the first fix. Found by the script, not by eye. | Run the width check after EVERY change. Header rows wrap; labels hide on narrow widths, icons stay. |
| 10 | Operator: «واجهة الصندوق غالباً tablet mode». The console had been a narrow column beside the phones. | A console follows its own width through a container query: rail from 720 px, two columns from 900 px, drawer below. One column in portrait: two columns at 736 px broke text word by word. |
| 11 | Operator: «الأيقونات متداولة جداً». | Draw the icon set from the logo's geometry with one tone block; keep universal controls familiar. Review the whole set once before publishing. |
| 12 | The palette of a named site was needed; a text fetch returned no colours. | Read computed styles in a browser tool. Darken the band until white text reaches 4.5:1. Take colours only. |
| 13 | The operator asked to rebuild directly, so the questions stage was skipped. | Build, and state the assumptions and every invented figure in the delivery message. |
| 14 | Opening stock implied dozens of reservations the demo did not model; counters would have read 0. | One documented base number per branch, added to the modelled records, so every surface agrees. |
| 15 | The screens were rebuilt five times; the cycle logic was written once. | Keep logic between the LOGIC markers with its Node test. Redesign render functions only. |
| 16 | A label was missing its currency and wrapped onto a second line in a three-column strip. | Check short labels at the narrowest column; put the unit in the label when the figure has no room for it. |

## Operator preferences seen in this work

- Short Arabic messages; one line per decision, for example «1. ب || 2. … || 3. أ».
- Options lettered, the recommended one marked ⭐.
- Build first when asked to, then report what passed, what was not tested and what was invented.
- Details decide whether a demo is accepted: real dates, agreeing figures, a logo, a status bar, own icons.
