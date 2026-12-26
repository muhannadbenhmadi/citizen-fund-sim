# Verification — what to run and what to report

Read with `SKILL.md` section 10.

## 1. Commands

```bash
# 1 — logic (demo prototype). Copy the pattern of examples/pwa-demo.logic-test.js for the new page.
node examples/pwa-demo.logic-test.js path/to/page.html

# 2–4 — page errors, icon references, horizontal scroll, touch targets; every surface, every menu item
python scripts/verify_mockup.py path/to/page.html

# the same in both themes, with screenshots for the one look
python scripts/verify_mockup.py path/to/page.html --dark --shots out/
```

`verify_mockup.py` exits 1 when any check fails and prints one line per failure. It needs `playwright` for Python
and a Chrome binary (`CHROME` environment variable, or `/usr/bin/google-chrome`, or Playwright's own Chromium).

It relies on three conventions of the reference page. Keep them, or pass no page that lacks them:

| Convention | Used for |
|---|---|
| surface switcher buttons `.roles [role="tab"]` | visiting each surface under 1180 px |
| menu buttons `[data-act="drawer"]`, drawer items `.drawer .dn button` | opening every screen of a phone surface |
| rail items `.rail .rn button` | opening every screen of a console |

A page with none of them is still checked at every width for errors, scroll and targets on its first view.

## 2. What the logic test must contain

- The whole cycle, with the expected figures derived by hand BEFORE the run (stock before and after, amount).
- Every refusal, each with its own reason code: wrong code, used code, wrong place, expired, locked, shortage,
  second request in one cycle, action out of order (pay before verify, hand over before pay, double pay).
- A release that returns the stock exactly to its previous state.
- One invariant over the whole state at the end (for example: available is never negative).
- Distinct numbers for distinct cases, so a wrong branch cannot pass by coincidence.

## 3. The one look

- Take every capture in one run, then open the images once.
- Wait about 600 ms after opening a drawer or switching a theme. A capture taken during the slide shows a clipped
  panel and reads as a layout bug.
- A full-page capture draws sticky elements where they sit in the first viewport, in the middle of the long image.
  That is the capture, not the page.
- Look at: the first viewport on a phone (is the product visible, or only tooling?), one open drawer, one dark
  capture, the widest layout.
- Fix what the look shows in one pass. Run the script again. Do not open a second round of images for small edits;
  say that the last edits were checked by measurement only.

## 4. Contrast

Measure on rendered colours, not on hex values in the source:

- ink on surface · muted text on surface · accent on surface · text on the accent button;
- secondary text on the brand band · each state colour on its soft background;
- both themes.

Body text and placeholders 4.5:1 or more; large headings 3:1 or more.

## 5. Report to the operator

Three short lists, in Arabic, plain words:

1. **نجح** — what was run and passed, with the widths.
2. **لم يُختبر** — real phone or tablet, touch, Safari, screen reader, and anything changed after the last look.
3. **بيانات من عندي** — every invented figure, date or record on the page.

Never write that a device was tested when only the script ran.
