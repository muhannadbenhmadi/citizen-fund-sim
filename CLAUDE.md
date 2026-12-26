# CLAUDE.md - citizen-fund-sim

A meeting demo of the citizen support fund cycle (phase 1: basic goods). People open one link on their phones, sign in
as one of three fixed accounts and act on one shared state. Synthetic data only. It is a demonstration, not the product.

## Authority order
1. This file
2. `_AI_WORKPLAN/PROJECT_SEAT.md`
3. `.claude/skills/wave-executor/SKILL.md`
4. The wave plan `_AI_WORKPLAN/03_WAVES/<WaveId>.md`
5. The pinned wave prompt `_AI_WORKPLAN/03_WAVES/<WaveId>.prompt.md`

A lower document may narrow a higher one, never widen it.

## Default mode
Analysis only. Application files change only inside a wave whose prompt file is pinned by the operator's run line.

## Rules
- The operator decides and merges. Work happens on `wave/*` or `docs/*` branches and reaches `main` through a Pull
  Request. Never push to `main`, never merge, never force-push.
- Synthetic data only: no real person, national number, phone, merchant or price presented as real. The flag
  «نموذج تجريبي · بيانات وهمية» is visible on every screen.
- No secret in the repository, in a log, in a PR or in chat: no meeting code, no store address or token. Report
  booleans only ("configured: yes / no").
- Fail closed: no meeting code configured means no sign-in; no store configured on Vercel means no state; an unknown
  session is refused; each account receives only its own projection of the state, filtered on the server.
- The UI is the approved mock, `.claude/skills/hrapp-screen-mockup/examples/pwa-demo.html`. Port it; do not redesign
  it. Arabic RTL, light and dark, phone for the citizen and the merchant, tablet for the fund.
- The cycle logic between `/*LOGIC-START*/` and `/*LOGIC-END*/` of the mock is tested and is the only source of the
  app's logic. A behaviour change needs an operator ruling.
- The lightest thing that works: no framework, no client build step, no package outside PROJECT_SEAT §Packages.
- Removal means commenting out, with one line naming the wave. Never delete code text.
- `.claude/**`, `CLAUDE.md`, `_AI_WORKPLAN/PROJECT_SEAT.md` and wave prompt files are leader-authored. An executor
  never edits them.
- Hosting is a Vercel project deployed from this repository. The project, its environment variables, its store and
  every deployment are operator or leader actions, never an executor's.
- Only `public/` is ever served. Workplan documents, skills and the mock stay out of every deployment
  (`vercel.json` output directory and `.vercelignore`).

## Skills and agents in this repository
| Path | Use |
|---|---|
| `.claude/skills/wave-executor/` | standing rules of an executor session |
| `.claude/skills/fund-sim-app/` | how this app is built: shape, contract, UI port, verification |
| `.claude/skills/hrapp-screen-mockup/` | the design skill that produced the mock; its `examples/pwa-demo.html` is the approved design |
| `.claude/skills/ponytail/` | the smallest change that fully solves the task |
| `.claude/agents/wave-*.md` | four read-only subagents: explorer (Haiku), reviewer (Sonnet), verifier (Sonnet), docs (Haiku) |
