#!/usr/bin/env python3
"""Check a mockup page in a headless browser.

Checks, at each width and in each requested theme:
  - no page error while loading and while every screen is opened;
  - every <use href="#id"> resolves to an element of the page;
  - no horizontal scroll, on every surface and after every menu item;
  - on phone widths: no visible button, select or summary under 40 px high.

Usage:
  python verify_mockup.py page.html [--widths 320,360,390,768,1024,1366] [--dark] [--shots DIR]

Exit code 1 when a check fails. Read-only: the page file is never modified.
Needs: pip install playwright, and a Chrome binary (CHROME env, /usr/bin/google-chrome, or `playwright install chromium`).
"""
import argparse
import asyncio
import os
import pathlib
import sys

OVERFLOW = "document.documentElement.scrollWidth - document.documentElement.clientWidth"
SMALL = """[...document.querySelectorAll('button,select,summary,a[href]')]
  .filter(e => e.offsetParent && !e.closest('[aria-hidden="true"]'))
  .map(e => [(e.getAttribute('aria-label') || e.textContent.trim()).slice(0, 24), Math.round(e.getBoundingClientRect().height)])
  .filter(x => x[1] < 40)"""
UNRESOLVED = """[...document.querySelectorAll('use')].map(u => u.getAttribute('href') || u.getAttribute('xlink:href'))
  .filter(h => h && h[0] === '#' && !document.getElementById(h.slice(1)))"""


async def run(args):
    from playwright.async_api import async_playwright

    page_url = pathlib.Path(args.page).resolve().as_uri()
    widths = [int(w) for w in args.widths.split(",")]
    schemes = ["light", "dark"] if args.dark else ["light"]
    shots = pathlib.Path(args.shots) if args.shots else None
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
    failures, visited = [], 0

    async with async_playwright() as p:
        chrome = os.environ.get("CHROME") or ("/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None)
        browser = await p.chromium.launch(executable_path=chrome, args=["--no-sandbox"]) if chrome else await p.chromium.launch()
        for scheme in schemes:
            for w in widths:
                ctx = await browser.new_context(viewport={"width": w, "height": 844 if w < 700 else 800}, color_scheme=scheme)
                pg = await ctx.new_page()
                where = f"{scheme} {w}px"
                pg.on("pageerror", lambda e, where=where: failures.append(f"{where}: page error: {e}"))
                await pg.goto(page_url)
                await pg.wait_for_timeout(150)

                async def check(label):
                    nonlocal visited
                    visited += 1
                    over = await pg.evaluate(OVERFLOW)
                    if over > 0:
                        failures.append(f"{where}: horizontal scroll of {over}px at {label}")
                    if w <= 480:
                        for name, h in await pg.evaluate(SMALL):
                            failures.append(f"{where}: target «{name}» is {h}px high at {label}")

                for ref in await pg.evaluate(UNRESOLVED):
                    failures.append(f"{where}: icon reference {ref} does not resolve")
                await check("first view")
                if shots:
                    await pg.screenshot(path=str(shots / f"{scheme}-{w}-first.jpg"), type="jpeg", quality=74, full_page=True)

                tabs = pg.locator('.roles [role="tab"]')
                n_tabs = await tabs.count()
                if n_tabs and not await tabs.first.is_visible():
                    n_tabs = 0
                surfaces = list(range(n_tabs)) or [None]
                for s in surfaces:
                    if s is not None:
                        await tabs.nth(s).click()
                        await check(f"surface {s + 1}")
                    # console rails: click every item
                    rail = pg.locator(".rail .rn button")
                    for i in range(await rail.count()):
                        if await rail.nth(i).is_visible():
                            await rail.nth(i).click()
                            await check(f"surface {s}, rail item {i + 1}")
                    # phone drawers: open, click item i, repeat
                    menus = pg.locator('[data-act="drawer"][aria-label]')
                    for m in range(await menus.count()):
                        if not await menus.nth(m).is_visible():
                            continue
                        await menus.nth(m).click()
                        await pg.wait_for_timeout(350)
                        items = await pg.locator(".drawer .dn button").count()
                        if shots and items and m == 0 and (s in (None, 0)):
                            await pg.wait_for_timeout(300)
                            await pg.screenshot(path=str(shots / f"{scheme}-{w}-drawer.jpg"), type="jpeg", quality=74)
                        if not items:
                            continue  # the menu button collapsed a rail instead of opening a drawer
                        await pg.locator(".drawer .dn button").first.click()
                        await check(f"surface {s}, menu {m + 1}, item 1")
                        for i in range(1, items):
                            await menus.nth(m).click()
                            await pg.wait_for_timeout(120)
                            await pg.locator(".drawer .dn button").nth(i).click()
                            await check(f"surface {s}, menu {m + 1}, item {i + 1}")
                await ctx.close()
        await browser.close()

    print(f"views checked: {visited} · widths: {widths} · themes: {schemes}")
    if failures:
        seen = []
        for f in failures:
            if f not in seen:
                seen.append(f)
        print(f"FAIL — {len(seen)} finding(s):")
        for f in seen:
            print("  -", f)
        return 1
    print("PASS — no page error, no unresolved icon, no horizontal scroll, no target under 40px")
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("page")
    ap.add_argument("--widths", default="320,360,390,768,1024,1366")
    ap.add_argument("--dark", action="store_true", help="also run with the dark colour scheme")
    ap.add_argument("--shots", help="folder for screenshots (first view per width, one open drawer)")
    args = ap.parse_args()
    if not pathlib.Path(args.page).is_file():
        print("page not found:", args.page)
        return 2
    try:
        return asyncio.run(run(args))
    except ImportError:
        print("NOT TESTED — playwright is not installed (pip install playwright)")
        return 2


if __name__ == "__main__":
    sys.exit(main())
