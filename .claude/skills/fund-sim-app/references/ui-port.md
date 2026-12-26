# UI port - from the one-page mock to one surface per account

The operator approved this look over seven versions and said the detail matters for the presentation. The port moves
it. A visible difference from the mock that this file does not name is a defect.

Design rules that produced the mock, to read before touching markup or styles:
`.claude/skills/hrapp-screen-mockup/references/pwa-mobile.md` (shell, drawer, dashboard, numbers that are checked)
and `.../references/lessons.md` (sixteen mistakes already made once).

## 1. Moves unchanged
- The three `<style>` blocks -> `public/app.css`, in their order. Tokens, both themes, container queries, fonts.
- The icon sprite (25 symbols) and the logo.
- `shell`, `drawer`, `rail`, `notifList`, `renderCitizen`, `renderMerchant`, `renderFund`, `drawQR` and their helpers:
  same markup, same classes, same Arabic text. They read `view` where they read the mock's state.
- The theme switch and its storage key; the drawer; the bell and its badge; the tablet rail and its collapse.
- `data-act` / `data-v` delegation and the single `act` dispatcher: local cases stay local, shared cases call the API.

## 2. Changes - the closed list
| # | Mock | App |
|---|---|---|
| 1 | Three surfaces side by side with a role tab switcher | ONE surface: the signed-in account's. The other two are not in the DOM. |
| 2 | Presenter band: guided «نفّذ الخطوة», scenario list, family and market selects, reset | Removed, except: the flag (rule 3), the family / market select -> the role's drawer under «أدوات العرض التجريبي», reset -> the fund's rail or drawer with a confirmation |
| 3 | Flag inside the band | A one-line strip above the app bar: «نموذج تجريبي · بيانات وهمية». Always visible, both themes, sign-in screen included. It never takes more than one line on a 320 px screen. |
| 4 | Phone surfaces drawn inside a device frame | On a phone the surface fills the viewport (`100dvh`, safe-area insets). From 720 px up, a phone account's surface stays a centred column no wider than the mock's frame. |
| 5 | Fund console in a fixed-height pane | Fills the viewport. Its container queries already decide rail and columns: under 720 px drawer, from 720 px rail, from 900 px two columns. |
| 6 | State mutated in the page | Action sent to the API; render from the answer; a refusal shows the mock's own message for that reason |
| 7 | - | Sign-in screen (section 3), sign-out entry at the end of every drawer / rail, a quiet «انقطع الاتصال، نعيد المحاولة» line when a poll fails |
| 8 | `claude.hot` snapshot code, `meta name="claude:search"` | Removed (comment out in `app.js`; the meta line is not carried over) |

## 3. Sign-in screen - composed only from parts the mock already has
- The flag strip, the logo, the product name as in the mock's app bar, one line: «اختر الحساب ثم أدخل رمز الاجتماع».
- Three account rows built like the mock's list rows: icon from the sprite, label, one-line description, a selected state.
- The code is typed on the mock's keypad component (the one on the merchant's handover screen), with the same boxes.
  The digits are never put in the URL, in storage or in a log.
- One primary action «دخول», disabled until an account is chosen and the code has 6 to 8 digits.
- Messages: wrong code «الرمز غير صحيح»; too many attempts «محاولات كثيرة، حاول بعد قليل»; not configured
  «النموذج غير مهيأ بعد». Nothing that tells which part was wrong beyond that.
- No new colour, radius, shadow, font size or icon. If a part is missing, ask; do not draw one.

## 4. Poll and render rules
- Render only when the revision changed or the device's own UI state changed. Never rebuild on an `unchanged` answer.
- A rebuild keeps: the open screen, the drawer state, the scroll position of the content area, and the value and
  caret of a focused field (the support ticket text, the keypad entry).
- The notification badge comes from the view; opening the list marks as read on this device only.
- Two devices on the same account must show the same thing within one poll after either acts.

## 5. Page head
`lang="ar" dir="rtl"`; viewport with `viewport-fit=cover`; `theme-color` for both schemes from the tokens; robots
`noindex, nofollow`; the two font families exactly as the mock loads them; a title in Arabic. A web manifest with
`display: standalone` and one SVG icon made from the logo is allowed. No service worker.

## 6. Checked numbers (from pwa-mobile.md section 7 - they bind here too)
No horizontal scroll at 320, 360, 375, 390, 768 and 1024 px, in both themes, on every screen and with the drawer
open. No control under 40 px high on phone widths. Text contrast 4.5:1 or more in both themes. The sticky bottom
action never covers the last row.
