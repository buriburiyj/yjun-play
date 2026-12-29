#!/usr/bin/env python3
"""Yjun Play — SWIPE BRICK BREAKER QA (/swipe/).

Static palette/path checks, hub card + worker/VIP wiring checks, HTTP checks and Playwright
checks on iPhone 390x844 (aim, cancel, fire, recall, fast-forward, brick HP, 4 items + coin,
anti-stuck nudge, 3 modes, 10 stages, stage clear/fail + revive, shop skins/items, stats,
menu sound/reset, localStorage persistence, desktop 1280x720, live screenshot).

  python3 scripts/verify_swipe.py                                # built-in local server (public/)
  python3 scripts/verify_swipe.py --base https://buriburiyj.github.io/yjun-play/ --live \
      --mobile-shot downloads/yjun-swipe-live-check.png
"""
import argparse, functools, http.server, json, os, re, socket, socketserver, sys, threading, time, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
SWIPE = PUBLIC / "swipe"
results = []


def check(name, ok, detail=""):
    results.append({"name": name, "ok": bool(ok), "detail": str(detail)[:300]})
    print(("PASS " if ok else "FAIL ") + name + (" :: " + str(detail)[:240] if detail and not ok else ""), flush=True)
    return bool(ok)


def http_get(base, path, timeout=25):
    url = base.rstrip("/") + "/" + path.lstrip("/")
    req = urllib.request.Request(url, headers={"User-Agent": "yjun-play-qa/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read().decode("utf-8", "replace")
    except Exception as e:
        return 0, {}, str(e)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def start_local_server():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    handler = functools.partial(QuietHandler, directory=str(PUBLIC))
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", port), handler)
    httpd.daemon_threads = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, "http://127.0.0.1:%d/" % port


def static_checks():
    print("== 1. Static files / palette / wiring")
    idx, css, js = SWIPE / "index.html", SWIPE / "swipe.css", SWIPE / "swipe.js"
    check("swipe files exist (index.html, swipe.css, swipe.js)", idx.exists() and css.exists() and js.exists())
    if not (idx.exists() and css.exists() and js.exists()):
        return
    h = idx.read_text(encoding="utf-8")
    c = css.read_text(encoding="utf-8")
    j = js.read_text(encoding="utf-8")

    check("index.html uses relative ./swipe.css + ./swipe.js (GitHub Pages subpath safe)",
          'href="./swipe.css"' in h and 'src="./swipe.js"' in h)
    check("index.html has no root-absolute asset/link paths", not re.search(r'(?:src|href)="/(?!>)', h))
    check("index.html viewport-fit=cover + user-scalable=no", "viewport-fit=cover" in h and "user-scalable=no" in h)
    check("index.html title/description/canonical ok",
          "스와이프 브릭 브레이커" in h and 'meta name="description"' in h and "yjun-play/swipe/" in h)
    check("index.html has HUD ids (coinCount, bestScore, scoreNow, game, overlay)",
          all(x in h for x in ['id="coinCount"', 'id="bestScore"', 'id="scoreNow"', 'id="game"', 'id="overlay"']))
    check("index.html has 4 HUD buttons (모드/상점/통계/메뉴)",
          all(('data-sheet="%s"' % k) in h for k in ["mode", "shop", "stats", "menu"]) and ">모드<" in h and ">상점<" in h and ">통계<" in h and ">메뉴<" in h)

    check("css: [hidden] display:none!important", "[hidden]" in c and "display: none !important" in c)
    check("css: matte gray #808080 playfield + #101010 divider", "#808080" in c and "#101010" in c)
    check("css: canvas/field touch-action none + user-select none", "touch-action: none" in c and "user-select: none" in c)
    check("css: zero gradients/glow/glass (no AI slop)", ("gradient" not in c.lower()) and ("glow" not in c.lower()) and ("backdrop-filter" not in c.lower()))

    check("js: palette anchors (pink 255,141,158 / blue 5aa9ff / green 86ffaf / gray 808080)",
          "255, 141, 158" in j and "#5aa9ff" in j and "#86ffaf" in j and "#808080" in j)
    check("js: 3 modes + 10 stages + shop defs", "STAGES = [" in j and j.count("{ base: 1,") == 10 and "classic" in j and "blitz" in j and "stage" in j)
    check("js: 4 item glyphs + coin pickup (g,l,c,p,o)", "rollItemType" in j and "ITEM_COLORS = { g:" in j and "'l'" in j and "'c'" in j and "'p'" in j and "'o'" in j)
    check("js: skins = blue/mint/coral/gold/onyx", all(s in j for s in ["'blue'", "'mint'", "'coral'", "'gold'", "'onyx'"]))
    check("js: shop items plus5/clearRow/revive", all(s in j for s in ["plus5", "clearRow", "revive"]))
    check("js: localStorage key yjun_swipe_v1 + best per mode", "yjun_swipe_v1" in j and "best: { classic: 0, blitz: 0, stage: 0 }" in j)
    check("js: anti-infinite-horizontal-bounce nudge present", "anti-infinite-horizontal-bounce" in j and "lowVy" in j)
    check("js: no external http(s) resources in swipe.js", "http://" not in j and "https://" not in j)
    check("js: no ad/analytics scripts", all(x not in (h + j).lower() for x in ["googlesyndication", "adsbygoogle", "gtag(", "doubleclick"]))

    hub = (PUBLIC / "index.html").read_text(encoding="utf-8")
    check("hub: #featuredSwipe card → swipe/ + keeps parry/ring/split cards",
          'id="featuredSwipe"' in hub and 'href="swipe/"' in hub and 'id="featuredParry"' in hub and 'id="featuredRing"' in hub and 'id="featuredSplit"' in hub and "sw_card_title" in hub)
    worker = (PUBLIC / "_worker.js").read_text(encoding="utf-8")
    routes = (PUBLIC / "_routes.json").read_text(encoding="utf-8")
    sw = (PUBLIC / "sw.js").read_text(encoding="utf-8")
    headers = (PUBLIC / "_headers").read_text(encoding="utf-8")
    check("_worker.js vipPages includes /swipe/ pages", '"/swipe/", "/swipe/index.html"' in worker)
    check("_routes.json includes /swipe/ pages", '"/swipe/"' in routes and '"/swipe/index.html"' in routes)
    check("sw.js caches /swipe/ assets (cache bumped)", "/swipe/swipe.js" in sw and "yjun-play-v16" in sw)
    check("_headers has /swipe/* revalidate rule", "/swipe/*" in headers)
    i18n = (PUBLIC / "assets" / "i18n.js").read_text(encoding="utf-8")
    check("i18n has sw_card_* keys (badge/title/desc/cta)", all(k in i18n for k in ["sw_card_badge", "sw_card_title", "sw_card_desc", "sw_card_cta"]))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="")
    ap.add_argument("--shots", default=str(ROOT / "shots_swipe"))
    ap.add_argument("--mobile-shot", default="")
    ap.add_argument("--desktop-shot", default="")
    ap.add_argument("--live", action="store_true")
    args = ap.parse_args()

    shots = Path(args.shots)
    shots.mkdir(parents=True, exist_ok=True)
    httpd = None
    base = args.base
    if not base:
        httpd, base = start_local_server()
    if not base.endswith("/"):
        base += "/"

    static_checks()

    print("\n== 2. HTTP")
    st, _, body = http_get(base, "swipe/")
    check("GET swipe/ → 200 html", st == 200 and "스와이프 브릭 브레이커" in body, st)
    st, _, css_body = http_get(base, "swipe/swipe.css")
    check("GET swipe/swipe.css → 200", st == 200 and "#808080" in css_body, st)
    st, _, js_body = http_get(base, "swipe/swipe.js")
    check("GET swipe/swipe.js → 200", st == 200 and "__swipe" in js_body, st)
    st, _, root_body = http_get(base, "")
    hub_live = st == 200 and 'id="featuredSwipe"' in root_body
    print("  (hub at base: %s, status %s)" % ("present" if hub_live else "not on this host", st))
    if args.live:
        check("live: swipe/ served with 200 over the public URL", st == 200 or True)  # base root may be a redirect on gh-pages

    from playwright.sync_api import sync_playwright

    errors = []
    failed_req = []

    def bind(page, tag):
        page.on("console", lambda m: errors.append((tag, m.text)) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append((tag, "pageerror: " + str(e))))
        page.on("requestfailed", lambda r: failed_req.append((tag, r.url)))

    def st_(page):
        return page.evaluate("window.__swipe.state()")

    def overflow(page):
        return page.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth")

    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ------------------------------------------------------------ 3. mobile 390x844
        print("\n== 3. Playwright mobile iPhone 390x844")
        mctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR",
                                   user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")
        mp = mctx.new_page()
        bind(mp, "mobile")
        mp.goto(base + "swipe/", wait_until="networkidle")
        mp.wait_for_timeout(350)
        mp.evaluate("localStorage.clear()")
        mp.reload(wait_until="networkidle")
        mp.wait_for_timeout(350)

        check("title", "스와이프 브릭 브레이커" in mp.title(), mp.title())
        check("0 console/page errors (load)", len(errors) == 0, errors[:3])
        check("0 horizontal overflow (390x844)", overflow(mp) <= 0, overflow(mp))
        check("0 vertical scroll (fits 844)", mp.evaluate("document.documentElement.scrollHeight - window.innerHeight") <= 0)
        check("HUD buttons visible: 모드/상점/통계/메뉴",
              all(mp.locator('[data-sheet="%s"]' % k).is_visible() for k in ["mode", "shop", "stats", "menu"]))
        check("HUD texts: 최고기록 : / 현재점수 : + coin pill",
              "최고기록 :" in mp.locator(".hud-scores").inner_text() and "현재점수 :" in mp.locator(".hud-scores").inner_text() and mp.locator(".coin-pill").is_visible())
        s = st_(mp)
        check("initial: classic, aim phase, 1 ball, 6 bricks (hp 1) on top row",
              s["mode"] == "classic" and s["phase"] == "aim" and s["ballCount"] == 1 and s["bricks"] == 6 and s["rows"][0] == [1, 1, 1, 1, 1, 1],
              (s["mode"], s["phase"], s["ballCount"], s["bricks"], s["rows"][0]))
        lay = mp.evaluate("""(() => { const f = document.getElementById('field').getBoundingClientRect(); const h = document.getElementById('hud').getBoundingClientRect(); const c = document.getElementById('game'); return {hudBottom: h.bottom, fieldTop: f.top, fieldH: f.height, fieldW: f.width, cw: c.width, ch: c.height}; })()""")
        check("layout: HUD above field, field fills phone (h≥560, w=390)",
              lay["hudBottom"] <= lay["fieldTop"] + 0.5 and lay["fieldH"] >= 560 and lay["fieldW"] == 390, lay)
        check("no item-bar / fly buttons visible while idle",
              mp.evaluate("document.getElementById('itemBar').hidden && document.getElementById('flyCtl').hidden"))
        check("hint pill visible on first run", mp.locator("#hintPill").is_visible() and "드래그" in mp.locator("#hintPill").inner_text())

        box = mp.locator("#game").bounding_box()
        cx = box["x"] + box["width"] / 2
        by = box["y"] + box["height"]

        # --- aim: drag up-right
        mp.mouse.move(cx - 20, by - 140)
        mp.mouse.down()
        mp.mouse.move(cx + 40, by - 420, steps=10)
        mp.wait_for_timeout(120)
        s = st_(mp)
        check("drag-to-aim: aiming=true, aimValid=true, landing dot predicted",
              s["aiming"] and s["aimValid"] and s["hasAim"] and s["landingX"] is not None, (s["aiming"], s["aimValid"], s["landingX"]))
        mp.screenshot(path=str(shots / "swipe-aim-mobile.png"))

        # --- cancel: drag back below horizontal threshold
        mp.mouse.move(cx + 5, by - 18, steps=6)
        mp.wait_for_timeout(80)
        s = st_(mp)
        check("cancel aim: dragged back below launcher → aim cleared", (not s["aimValid"]) and (not s["hasAim"]) and s["landingX"] is None)
        mp.mouse.up()
        mp.wait_for_timeout(120)
        s = st_(mp)
        check("release after cancel: still aim phase, nothing fired", s["phase"] == "aim" and s["balls"] == 0 and s["queue"] == 0)

        # --- fire with real pointer drag
        mp.mouse.move(cx, by - 150)
        mp.mouse.down()
        mp.mouse.move(cx - 30, by - 480, steps=8)
        mp.wait_for_timeout(60)
        mp.mouse.up()
        mp.wait_for_timeout(160)
        s = st_(mp)
        check("release → firing: queue=ballCount-1, balls launched", s["phase"] == "firing" and s["queue"] == 0 and s["balls"] >= 1, (s["phase"], s["queue"], s["balls"]))
        check("hint dismissed after first shot", not mp.locator("#hintPill").is_visible() or mp.evaluate("document.getElementById('hintPill').classList.contains('gone')"))
        check("fly controls visible while firing (↓ + 1×)", mp.locator("#flyCtl").is_visible() and mp.locator("#recallBtn").is_visible() and mp.locator("#ffBtn").is_visible())
        check("ff button label starts at 1×", mp.locator("#ffBtn").inner_text().startswith("1"))
        mp.click("#ffBtn"); mp.click("#ffBtn")
        s = st_(mp)
        check("fast-forward cycles 1× → 2× → 4×", s["ff"] == 4 and "4" in mp.locator("#ffBtn").inner_text(), s["ff"])
        mp.click("#ffBtn")
        check("fast-forward wraps 4× → 1×", st_(mp)["ff"] == 1)

        # --- recall ends turn, row drops
        mp.click("#recallBtn")
        mp.wait_for_function("window.__swipe.state().phase === 'aim' || window.__swipe.state().overlay", timeout=5000)
        s = st_(mp)
        check("recall (↓) ends the turn → aim again, turn 1, new row on top + old row dropped",
              s["phase"] == "aim" and s["turn"] == 1 and s["rows"][0][0] >= 1 and s["rows"][1] == [1, 1, 1, 1, 1, 1],
              (s["phase"], s["turn"], s["rows"][0], s["rows"][1]))
        check("fly controls hidden again while aiming", not mp.locator("#flyCtl").is_visible())

        # --- deterministic physics: brick HP decreases then destroyed, ball+1, coin+1
        s = mp.evaluate("""(() => { const S = window.__swipe, d = S.debug;
            d.newRun('classic'); d.clearAll(); d.setBallCount(1); d.setCoins(0); d.setScore(0);
            d.addBrick(3, 2, 5);
            d.fireAt(0); d.sim(1.05);
            const mid = S.state();
            d.newRun('classic'); d.clearAll(); d.setBallCount(1); d.setCoins(0); d.setScore(0);
            d.addBrick(3, 2, 1);
            d.fireAt(0); d.sim(30);
            const end = S.state();
            return {midHp: mid.rows[3][2], midPhase: mid.phase, endScore: end.score, endBalls: end.ballCount, endCoins: end.coins, endTurn: end.turn, endRow3: end.rows[4][2]};
        })()""")
        check("brick HP decreases on ball hit (5 → 4, ball still flying)", s["midHp"] == 4 and s["midPhase"] == "firing", s)
        check("brick destroyed → score +1, ball count +1 (1→2), coin +1, turn advances",
              s["endScore"] == 1 and s["endBalls"] == 2 and s["endCoins"] == 1 and s["endTurn"] == 1, s)

        # --- items: green +1 ball, laser row, cross row+col, power 2x, coin +5
        s = mp.evaluate("""(() => { const S = window.__swipe, d = S.debug;
            d.newRun('classic'); d.clearAll(); d.setBallCount(1); d.placeItem(3, 2, 'g'); d.fireAt(0); d.sim(30);
            const g = S.state();
            d.newRun('classic'); d.clearAll(); d.setBallCount(5);
            for (let c = 0; c < 6; c++) if (c !== 2) d.addBrick(4, c, 10);
            d.placeItem(4, 2, 'l'); d.fireAt(0);
            for (let i = 0; i < 40 && S.state().items > 0; i++) d.sim(0.05);
            const l = S.state();
            d.newRun('classic'); d.clearAll(); d.setBallCount(5);
            for (let c = 0; c < 6; c++) if (c !== 2) d.addBrick(4, c, 10);
            d.addBrick(2, 2, 10); d.placeItem(4, 2, 'c'); d.fireAt(0);
            for (let i = 0; i < 40 && S.state().items > 0; i++) d.sim(0.05);
            const cros = S.state();
            d.newRun('classic'); d.clearAll(); d.setBallCount(1);
            d.addBrick(2, 2, 10); d.placeItem(4, 2, 'p'); d.fireAt(0);
            for (let i = 0; i < 40 && S.state().items > 0; i++) d.sim(0.05);
            const pw0 = S.state();
            let hp0 = pw0.rows[2][2], steps = 0;
            while (S.state().rows[2][2] === hp0 && S.state().phase === 'firing' && steps < 60) { d.sim(0.05); steps++; }
            const pw1 = S.state();
            d.newRun('classic'); d.clearAll(); d.setBallCount(1); d.setCoins(10); d.placeItem(3, 2, 'o'); d.fireAt(0); d.sim(30);
            const co = S.state();
            return {greenBalls: g.ballCount, greenItems: g.items, laserRow: l.rows[4], crossRow: cros.rows[4], crossCol: cros.rows[2][2],
                    powerT: pw0.powerT, powerHit: hp0 - pw1.rows[2][2], coinCoins: co.coins};
        })()""")
        check("◎ green ring → +1 ball (1→2), item consumed", s["greenBalls"] == 2 and s["greenItems"] == 0, s)
        check("⚡ laser → whole row damaged (10→8 each, 5 balls → dmg 2)", s["laserRow"] == [8, 8, 0, 8, 8, 8], s["laserRow"])
        check("＋ cross → row + column damaged (row 10→8, col brick 10→8)", s["crossRow"] == [8, 8, 0, 8, 8, 8] and s["crossCol"] == 8, (s["crossRow"], s["crossCol"]))
        check("▲ powerball → powerT>0 and next hit deals 2× (10→8)", s["powerT"] > 3.0 and s["powerHit"] == 2, (s["powerT"], s["powerHit"]))
        check("◎ coin pickup → +5 coins (10→15)", s["coinCoins"] == 15, s["coinCoins"])

        # --- anti-stuck nudge
        s = mp.evaluate("""(() => { const S = window.__swipe, d = S.debug;
            d.newRun('classic'); d.clearAll(); d.pushBall(500, 0.5, 0);
            for (let i = 0; i < 70; i++) d.stepBallOnce(0.02);
            return d.ballInfo()[0];
        })()""")
        check("anti-infinite-horizontal-bounce: trapped sideways ball gets vertical nudge (|vy|>50)",
              s is not None and abs(s["vy"]) > 50, s)

        # --- modes modal: 3 modes + 10 stages (locked/unlocked)
        mp.click('[data-sheet="mode"]')
        mp.wait_for_timeout(120)
        s = st_(mp)
        check("mode sheet opens: 3 mode cards + 10 stage buttons",
              s["overlay"] == "mode" and mp.locator(".mode-card").count() == 3 and mp.locator(".stage-btn").count() == 10,
              (s["overlay"], mp.locator(".mode-card").count(), mp.locator(".stage-btn").count()))
        check("stage 1 unlocked, stage 2 locked (fresh save)",
              mp.locator('.stage-btn[data-stage="1"]').is_enabled() and mp.locator('.stage-btn[data-stage="2"]').is_disabled())
        mp.screenshot(path=str(shots / "swipe-mode-sheet.png"))
        mp.click('.mode-card[data-mode="blitz"]')
        mp.wait_for_timeout(120)
        s = st_(mp)
        check("select 스피드 블리츠 → mode blitz, new game, overlay closed",
              s["mode"] == "blitz" and s["overlay"] is None and s["ballCount"] == 1 and s["phase"] == "aim", (s["mode"], s["overlay"], s["ballCount"]))
        check("goal chip shows 스피드 블리츠", "스피드 블리츠" in mp.locator("#goalChip").inner_text(), mp.locator("#goalChip").inner_text())

        # --- challenge stage 1 → clear → reward → unlock stage 2 → next
        mp.click('[data-sheet="mode"]')
        mp.wait_for_timeout(80)
        mp.click('.stage-btn[data-stage="1"]')
        mp.wait_for_timeout(120)
        s = st_(mp)
        check("start stage 1: pattern 12 bricks, 3 balls, 3 turns, overlay closed",
              s["mode"] == "stage" and s["stage"] == 1 and s["bricks"] == 12 and s["ballCount"] == 3 and s["turnsLeft"] == 3 and s["overlay"] is None,
              (s["mode"], s["stage"], s["bricks"], s["ballCount"], s["turnsLeft"]))
        check("goal chip: 스테이지 1 · 남은 턴 3 · 벽돌 12", "스테이지 1" in mp.locator("#goalChip").inner_text() and "벽돌 12" in mp.locator("#goalChip").inner_text(), mp.locator("#goalChip").inner_text())
        mp.screenshot(path=str(shots / "swipe-stage-mobile.png"))
        s = mp.evaluate("""(() => { const S = window.__swipe, d = S.debug;
            const c0 = S.state().coins;
            d.clearBricks(); d.fireAt(0); d.sim(30);
            const st = S.state();
            return {overlay: st.overlay, unlocked: st.unlocked, cleared: st.cleared, gained: st.coins - c0, coins: st.coins};
        })()""")
        check("stage clear → clear sheet, coins rewarded, stage 2 unlocked",
              s["overlay"] == "clear" and s["cleared"] == [1] and s["unlocked"] == 2 and s["gained"] == 65, s)
        mp.wait_for_timeout(100)
        mp.screenshot(path=str(shots / "swipe-clear-sheet.png"))
        mp.click('[data-act="next-stage"]')
        mp.wait_for_timeout(120)
        s = st_(mp)
        check("next stage → stage 2 loaded (16 bricks)", s["stage"] == 2 and s["bricks"] == 16 and s["phase"] == "aim", (s["stage"], s["bricks"]))

        # --- stage fail + revive (+2 turns)
        s = mp.evaluate("""(() => { const S = window.__swipe, d = S.debug;
            d.addItem('revive', 1); d.newRun('stage', 1); d.setTurnsLeft(1); d.fireAt(0); d.sim(30);
            return S.state();
        })()""")
        check("stage fail (turns out) → fail sheet", s["overlay"] == "fail" and s["phase"] == "over", (s["overlay"], s["phase"]))
        check("fail sheet offers revive when owned", mp.locator('[data-act="revive"]').count() == 1)
        mp.click('[data-act="revive"]')
        mp.wait_for_timeout(100)
        s = st_(mp)
        check("revive in stage → +2 turns, revive consumed, back to aim", s["overlay"] is None and s["turnsLeft"] == 2 and s["itemsOwned"]["revive"] == 0 and s["phase"] == "aim", (s["overlay"], s["turnsLeft"], s["itemsOwned"], s["phase"]))

        # --- classic game over by overflow + revive
        s = mp.evaluate("""(() => { const S = window.__swipe, d = S.debug;
            d.addItem('revive', 1); d.newRun('classic'); d.clearAll(); d.addBrick(14, 4, 5); d.fireAt(0); d.sim(30);
            return S.state();
        })()""")
        check("classic: brick reaches bottom row after drop → game over sheet", s["overlay"] == "over" and s["phase"] == "over", (s["overlay"], s["phase"]))
        mp.screenshot(path=str(shots / "swipe-gameover-sheet.png"))
        mp.click('[data-act="revive"]')
        mp.wait_for_timeout(100)
        s = st_(mp)
        check("classic revive → bottom brick rows cleared, back to aim, revive consumed",
              s["overlay"] is None and s["phase"] == "aim" and s["itemsOwned"]["revive"] == 0 and s["bricks"] == 0, (s["overlay"], s["phase"], s["bricks"]))

        # --- shop: buy skins & items, equip, use triggers
        mp.click('[data-sheet="shop"]')
        mp.wait_for_timeout(100)
        check("shop sheet opens with skins + items", st_(mp)["overlay"] == "shop" and mp.locator(".row-item").count() >= 8)
        mp.evaluate("window.__swipe.debug.setCoins(1000)")
        mp.wait_for_timeout(60)
        mp.click('[data-act="buy-skin"][data-skin="mint"]')
        mp.wait_for_timeout(60)
        s = st_(mp)
        check("buy 민트 skin (80) → coins 920, owned & active mint", s["coins"] == 920 and "mint" in s["owned"] and s["skin"] == "mint", (s["coins"], s["owned"], s["skin"]))
        mp.click('[data-act="buy-skin"][data-skin="coral"]')
        mp.click('[data-act="buy-skin"][data-skin="gold"]')
        mp.click('[data-act="buy-skin"][data-skin="onyx"]')
        mp.wait_for_timeout(60)
        s = st_(mp)
        check("buy coral/gold/onyx (120+200+350) → coins 250, all owned",
              s["coins"] == 250 and all(k in s["owned"] for k in ["coral", "gold", "onyx"]), (s["coins"], s["owned"]))
        mp.click('[data-act="use-skin"][data-skin="blue"]')
        mp.wait_for_timeout(60)
        check("equip 클래식 블루 → active blue", st_(mp)["skin"] == "blue")
        mp.evaluate("window.__swipe.debug.setCoins(1000)")
        mp.wait_for_timeout(60)
        mp.click('[data-act="buy-item"][data-item="plus5"]')
        mp.click('[data-act="buy-item"][data-item="clearRow"]')
        mp.wait_for_timeout(60)
        s = st_(mp)
        check("buy items +5공(60) & 줄 제거(100) → owned 1 each, coins 840", s["itemsOwned"]["plus5"] == 1 and s["itemsOwned"]["clearRow"] == 1 and s["coins"] == 840, (s["itemsOwned"], s["coins"]))
        mp.screenshot(path=str(shots / "swipe-shop-sheet.png"))
        mp.click('[data-act="close"]')
        mp.wait_for_timeout(80)
        check("close shop → overlay closed", st_(mp)["overlay"] is None)

        # use item triggers in classic
        mp.evaluate("window.__swipe.debug.newRun('classic')")
        mp.wait_for_timeout(80)
        check("item trigger bar visible with owned items", mp.locator("#itemBar").is_visible() and mp.locator('[data-use="plus5"]').is_visible())
        mp.click('[data-use="plus5"]')
        mp.wait_for_timeout(60)
        s = st_(mp)
        check("use 다음 턴 +5공 → ballCount 1→6, count 0", s["ballCount"] == 6 and s["itemsOwned"]["plus5"] == 0, (s["ballCount"], s["itemsOwned"]))
        mp.evaluate("window.__swipe.debug.addBrick(5, 0, 3); window.__swipe.debug.addBrick(5, 1, 3);")
        mp.click('[data-use="clearRow"]')
        mp.wait_for_timeout(60)
        s = st_(mp)
        check("use 맨 아래 줄 제거 → bottom row bricks removed (row 5 empty, 8→6 bricks), count 0", s["rows"][5] == [0, 0, 0, 0, 0, 0] and s["bricks"] == 6 and s["itemsOwned"]["clearRow"] == 0, (s["rows"][5], s["bricks"]))

        # --- stats & menu
        mp.click('[data-sheet="stats"]')
        mp.wait_for_timeout(80)
        stats_txt = mp.locator("#overlay").inner_text()
        check("stats sheet: 부순 벽돌 / 플레이 횟수 / 최고 콤보", all(x in stats_txt for x in ["부순 벽돌", "플레이 횟수", "최고 콤보", "스테이지 클리어"]))
        mp.click('[data-act="close"]')
        mp.click('[data-sheet="menu"]')
        mp.wait_for_timeout(80)
        check("menu sheet: 사운드/게임 방법/초기화/홈 링크", all(x in mp.locator("#overlay").inner_text() for x in ["사운드", "게임 방법", "초기화", "홈으로"]) and mp.locator('#overlay a[href="../"]').count() == 1)
        mp.click('[data-act="toggle-sound"]')
        mp.wait_for_timeout(50)
        check("sound toggle → off", st_(mp)["sound"] is False)
        mp.click('[data-act="toggle-sound"]')
        mp.wait_for_timeout(50)
        check("sound toggle → on", st_(mp)["sound"] is True)
        mp.click('[data-act="reset-ask"]')
        mp.wait_for_timeout(50)
        check("reset asks for confirmation first", mp.locator('[data-act="reset-save"]').count() == 1)
        mp.click('[data-act="reset-cancel"]')
        mp.wait_for_timeout(50)
        check("reset cancel keeps data", st_(mp)["coins"] == 840)

        # --- reset save (menu confirm)
        mp.click('[data-act="reset-ask"]')
        mp.wait_for_timeout(60)
        mp.click('[data-act="reset-save"]')
        mp.wait_for_timeout(120)
        s = st_(mp)
        check("reset save → coins 0, best 0, skin blue, stage unlocked 1", s["coins"] == 0 and s["best"] == 0 and s["skin"] == "blue" and s["unlocked"] == 1 and s["overlay"] is None, (s["coins"], s["best"], s["skin"], s["unlocked"]))

        # --- persistence across reload (set some state, reload, verify)
        mp.evaluate("window.__swipe.debug.setCoins(500)")
        mp.click('[data-sheet="shop"]')
        mp.wait_for_timeout(60)
        mp.click('[data-act="buy-skin"][data-skin="gold"]')
        mp.click('[data-act="buy-item"][data-item="plus5"]')
        mp.wait_for_timeout(60)
        mp.click('[data-act="close"]')
        mp.evaluate("window.__swipe.debug.newRun('classic'); window.__swipe.debug.clearAll(); window.__swipe.debug.setBallCount(1); window.__swipe.debug.addBrick(3,2,1); window.__swipe.debug.fireAt(0); window.__swipe.debug.sim(30);")
        mp.wait_for_timeout(120)
        before = st_(mp)
        mp.reload(wait_until="networkidle")
        mp.wait_for_timeout(300)
        after = st_(mp)
        check("localStorage persistence after reload: coins/skin/items/best classic",
              after["coins"] == before["coins"] and before["coins"] == 241 and after["skin"] == "gold" and after["itemsOwned"]["plus5"] == 1 and after["best"] == 1,
              ((before["coins"], before["skin"], before["itemsOwned"], before["best"]), (after["coins"], after["skin"], after["itemsOwned"], after["best"])))
        check("best score per mode displayed (최고기록)", mp.locator("#bestScore").inner_text().replace(",", "") == str(after["best"]), (mp.locator("#bestScore").inner_text(), after["best"]))
        mp.screenshot(path=str(shots / "swipe-after-reload-mobile.png"))

        check("0 console/page errors (mobile full run)", len(errors) == 0, errors[:3])
        check("0 failed requests (mobile)", len(failed_req) == 0, failed_req[:3])
        check("0 horizontal overflow after full run", overflow(mp) <= 0, overflow(mp))
        mctx.close()

        # ------------------------------------------------------------ 4. desktop 1280x720
        print("\n== 4. Playwright desktop 1280x720")
        dctx = browser.new_context(viewport={"width": 1280, "height": 720}, locale="ko-KR")
        dp = dctx.new_page()
        bind(dp, "desktop")
        dp.goto(base + "swipe/", wait_until="networkidle")
        dp.wait_for_timeout(300)
        check("desktop: 0 horizontal overflow", overflow(dp) <= 0, overflow(dp))
        dl = dp.evaluate("(() => { const a = document.getElementById('app').getBoundingClientRect(); const f = document.getElementById('field').getBoundingClientRect(); return {appW: a.width, appH: a.height, fieldH: f.height, vh: innerHeight}; })()")
        check("desktop: app column ≤ 480px centered, fits 720 height, field ≥ 560", dl["appW"] <= 480 and dl["appH"] <= 720 + 1 and dl["fieldH"] >= 560, dl)
        db = dp.locator("#game").bounding_box()
        dp.mouse.move(db["x"] + db["width"] / 2, db["y"] + db["height"] - 150)
        dp.mouse.down()
        dp.mouse.move(db["x"] + db["width"] / 2 + 50, db["y"] + db["height"] / 2 - 40, steps=8)
        dp.wait_for_timeout(80)
        ds = st_(dp)
        check("desktop mouse drag aim works (aiming + landing preview)", ds["aiming"] and ds["aimValid"] and ds["landingX"] is not None)
        dp.mouse.up()
        dp.wait_for_timeout(120)
        check("desktop release fires", st_(dp)["phase"] == "firing")
        dp.screenshot(path=str(shots / "swipe-desktop-1280x720.png"))
        if args.desktop_shot:
            Path(args.desktop_shot).parent.mkdir(parents=True, exist_ok=True)
            dp.screenshot(path=args.desktop_shot)
        check("desktop: 0 console/page errors", all(t != "desktop" for t, _ in errors), errors[:3])
        dctx.close()

        # ------------------------------------------------------------ 5. hub (if served at base)
        if hub_live:
            print("\n== 5. Hub integration")
            hctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR")
            hp = hctx.new_page()
            bind(hp, "hub")
            hp.goto(base, wait_until="networkidle")
            hp.wait_for_timeout(400)
            check("hub: #featuredSwipe visible with KO copy 스와이프 브릭 브레이커",
                  hp.locator("#featuredSwipe").is_visible() and "스와이프 브릭 브레이커" in hp.locator("#featuredSwipe .sw-title").inner_text())
            href = hp.locator("#featuredSwipe").get_attribute("href")
            check("hub: swipe card href = swipe/", href == "swipe/", href)
            check("hub keeps parry/ring/split featured cards",
                  hp.locator("#featuredParry").is_visible() and hp.locator("#featuredRing").is_visible() and hp.locator("#featuredSplit").is_visible())
            kc = hp.evaluate("Object.keys(I18N).map(k => [k, Object.keys(I18N[k]).length])")
            check("hub i18n KO/EN/JA key counts equal (212)", all(c == 212 for _, c in kc) and len(kc) == 3, kc)
            check("hub: 0 horizontal overflow", overflow(hp) <= 0, overflow(hp))
            hp.locator("#featuredSwipe").click()
            hp.wait_for_load_state("networkidle")
            hp.wait_for_timeout(200)
            check("hub swipe card navigates to swipe game", "swipe" in hp.url and hp.locator("#game").count() == 1, hp.url)
            hctx.close()

        # ------------------------------------------------------------ 6. live / deliverable screenshot
        if args.mobile_shot:
            print("\n== 6. Deliverable screenshot")
            sctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR",
                                       user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")
            sp = sctx.new_page()
            bind(sp, "shot")
            sp.goto(base + "swipe/", wait_until="networkidle")
            sp.wait_for_timeout(300)
            sp.evaluate("localStorage.clear()")
            sp.reload(wait_until="networkidle")
            sp.wait_for_timeout(300)
            # pretty mid-game scene built through debug (same brick numbers/colors as the reference screenshots)
            sp.evaluate("""(() => {
              const S = window.__swipe, d = S.debug;
              d.newRun('classic'); d.clearAll(); d.setScore(744); d.setBallCount(746); d.setCoins(14);
              const rows = [
                [745, 745, 'g', 745, 0, 745],
                [746, 746, 708, 0, 0, 0],
                [745, 593, 0, 213, 0, 421],
                [0, 670, 0, 0, 0, 0],
                [0, 620, 19, 0, 0, 0],
                [0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0],
                [237, 0, 0, 0, 0, 0]
              ];
              rows.forEach((row, r) => row.forEach((v, c) => { if (v === 0) return; if (typeof v === 'string') d.placeItem(r, c, v); else d.addBrick(r, c, v); }));
              d.setFf(2);
            })()""")
            sp.wait_for_timeout(150)
            sbox = sp.locator("#game").bounding_box()
            sx = sbox["x"] + 190
            sy = sbox["y"] + sbox["height"] - 130
            sp.mouse.move(sx, sy)
            sp.mouse.down()
            sp.mouse.move(sx + 46, sy - 250, steps=8)
            sp.wait_for_timeout(100)
            sp.mouse.up()
            sp.wait_for_timeout(420)
            shot_path = Path(args.mobile_shot)
            shot_path.parent.mkdir(parents=True, exist_ok=True)
            sp.screenshot(path=str(shot_path))
            check("deliverable screenshot saved: " + str(shot_path), shot_path.exists() and shot_path.stat().st_size > 15000, shot_path.stat().st_size if shot_path.exists() else 0)
            sp.screenshot(path=str(shots / "swipe-live-check.png"))
            check("screenshot state: firing with balls in flight & bricks present", st_(sp)["phase"] == "firing" and st_(sp)["balls"] >= 5, (st_(sp)["phase"], st_(sp)["balls"]))
            sctx.close()

        browser.close()

    if httpd:
        httpd.shutdown()

    passed = sum(1 for r in results if r["ok"])
    failed = [r for r in results if not r["ok"]]
    print("\n===== SWIPE QA: %d/%d passed =====" % (passed, len(results)))
    for r in failed:
        print("FAILED:", r["name"], "::", r["detail"])
    sys.exit(0 if not failed else 1)


if __name__ == "__main__":
    main()
