#!/usr/bin/env python3
"""Yjun Play — SWIPE BRICK BREAKER (classic basic edition) QA (/swipe/).

Checks the rebuilt ULTRA-CLEAN classic rules (Monthly23):
  6 cols x 8 playable rows (+1 headroom = 9-row field), turn number = HP of new top row,
  green ◎ → solid green dot drops straight to the floor & waits → slides to launcher & +1 ball,
  first returning ball becomes the next launcher X (firstLandX), score +1 → rows drop → new row,
  bottom row brick → GAME OVER, localStorage persists best + run snapshot.

  python3 scripts/verify_swipe.py                                   # built-in local server (public/)
  python3 scripts/verify_swipe.py --base https://buriburiyj.github.io/yjun-play/ --live \
      --mobile-shot downloads/yjun-swipe-basic-live.png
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


# ---------------------------------------------------------------------------- static
def static_checks():
    print("== 1. Static files / palette / classic rules / wiring")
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
    check("HUD: 최고기록/현재점수 + ↺ + 1× buttons only",
          all(x in h for x in ['id="bestScore"', 'id="scoreNow"', 'id="restartBtn"', 'id="speedBtn"',
                               'id="game"', 'id="overlay"', 'id="flyCtl"', 'id="recallBtn"', 'id="ffBtn"', 'id="againBtn"'])
          and "최고기록" in h and "현재점수" in h)
    check("GAME OVER overlay markup (최고기록 / 점수 / 다시 하기)",
          "GAME OVER" in h and 'id="overBest"' in h and 'id="overScore"' in h and "다시 하기" in h)

    clutter = ["coin-pill", "coinCount", "itemBar", "data-sheet", "모드 선택", "상점", "통계", "메뉴", "shop", "revive", "blitz", "laser"]
    check("no clutter left in index.html (no shop/modes/stats/menu/coin/itemBar)",
          all(x not in h for x in clutter), [x for x in clutter if x in h])
    js_clutter = ["yjun_swipe_v1", "rollItemType", "STAGES", "SKINS", "plus5", "clearRow", "revive", "blitz", "laser", "powerT", "combo"]
    check("no gimmicks left in swipe.js (no modes/stages/shop/items/coin/powerball)",
          all(x not in j for x in js_clutter), [x for x in js_clutter if x in j])
    check("no predicted green landing ring (landingX / predictLanding / landingRing removed)",
          all(x not in j for x in ["landingX", "predictLanding", "landingRing", "landingPreview"]))
    check("no old landing marker in markup/css", "landing" not in h.lower() and "landing" not in c.lower())

    check("css: [hidden] display:none!important", "[hidden]" in c and "display: none !important" in c)
    check("css: matte gray #808080 playfield + #101010 divider 3px", "#808080" in c and "#101010" in c and "height: 3px" in c)
    check("css: canvas/field touch-action none + user-select none", "touch-action: none" in c and "user-select: none" in c)
    check("css: zero gradients/glow/glass (no AI slop)",
          ("gradient" not in c.lower()) and ("glow" not in c.lower()) and ("backdrop-filter" not in c.lower()))

    check("js: palette anchors (#808080 field, #5aa9ff ball, #86f9b0 green, #ff8d9e high brick)",
          "#808080" in j and "#5aa9ff" in j and "#86f9b0" in j and "255, 141, 158" in j)
    check("js: 6 cols x 8 playable rows + 1 headroom = 9-row field",
          "var COLS = 6;" in j and "var ROWS = 8;" in j and "var TOTAL = 9;" in j)
    check("js: aim clamp 10°–170°", "MIN_ANG = 10 * DEG" in j and "MAX_ANG = 170 * DEG" in j)
    check("js: spawn density thresholds (score<100 1–4, 100–300 2–4, >300 2–5)",
          "hp < 100" in j and "hp <= 300" in j and "roll < 0.15 ? 1 : roll < 0.50 ? 2 : roll < 0.85 ? 3 : 4" in j
          and "2 + Math.floor(Math.random() * 3)" in j and "2 + Math.floor(Math.random() * 4)" in j)
    check("js: HP = 현재점수 spawn (makeRow(run.score))", "run.rows[0] = makeRow(run.score);" in j)
    check("js: green pickup drops straight down (drops) + gather slide + ball +1",
          "collectGreen" in j and "run.balls + greens" in j and "beginGather" in j)
    check("js: first returning ball sets firstLandX, rest slide to it",
          "run.firstLandX == null" in j and "run.landed.push" in j)
    check("js: anti-stuck horizontal nudge", "anti-stuck" in j and "b.lowVy" in j and "sp * 0.08" in j)
    check("js: localStorage key yjun_swipe_basic_v1 + best + run snapshot",
          "yjun_swipe_basic_v1" in j and "snapshotRun" in j and "store.best" in j)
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
    check("sw.js caches /swipe/ assets + cache bumped to v17", "/swipe/swipe.js" in sw and "yjun-play-v17" in sw)
    check("_headers has /swipe/* revalidate rule", "/swipe/*" in headers)
    i18n = (PUBLIC / "assets" / "i18n.js").read_text(encoding="utf-8")
    m = re.search(r"sw_card_desc:\s*\[(.*?)\]", i18n, re.S)
    sw_desc = m.group(1) if m else ""
    check("i18n sw_card_* keys present; desc matches the classic rules (no 3 modes/shop)",
          all(k in i18n for k in ["sw_card_badge", "sw_card_title", "sw_card_desc", "sw_card_cta"])
          and "3모드" not in sw_desc and "상점" not in sw_desc and "상점" not in hub.split('id="featuredSwipe"')[1][:900])


# ---------------------------------------------------------------------------- helpers
def wait_state(page, pred, timeout=15.0, poll=0.03):
    t0 = time.time()
    s = None
    while time.time() - t0 < timeout:
        s = page.evaluate("window.__swipe.state()")
        if pred(s):
            return s
        page.wait_for_timeout(int(poll * 1000))
    return None


def aim_drag(page, box, launcher_x, ly, tx, ty):
    """pointerdown above launcher → move to canvas point (tx, ty) relative to canvas."""
    ax, ay = box["x"] + launcher_x, box["y"] + ly
    page.mouse.move(ax + 2, ay - 70)
    page.mouse.down()
    page.mouse.move(box["x"] + tx, box["y"] + ty, steps=8)


def item_point(state):
    """center of the green item in the highest row that has one, else middle."""
    g = state["geom"]
    for r, row in enumerate(state["rows"]):
        if -1 in row:
            c = row.index(-1)
            return (c + 0.5) * g["cellW"], g["gridTop"] + (r + 0.5) * g["cellH"]
    return g["W"] / 2, g["gridTop"] + g["cellH"] / 2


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
    check("GET swipe/ → 200 html (title 스와이프 브릭 브레이커)", st == 200 and "스와이프 브릭 브레이커" in body, st)
    st, _, css_body = http_get(base, "swipe/swipe.css")
    check("GET swipe/swipe.css → 200", st == 200 and "#808080" in css_body, st)
    st, _, js_body = http_get(base, "swipe/swipe.js")
    check("GET swipe/swipe.js → 200 (classic build)", st == 200 and "__swipe" in js_body and "COLS = 6" in js_body, st)
    st, _, root_body = http_get(base, "")
    if args.live:
        check("live: swipe/ assets served with 200 from the public URL", st in (200, 301, 302), st)

    from playwright.sync_api import sync_playwright

    errors = []
    failed_req = []

    def bind(page, tag):
        page.on("console", lambda m: errors.append((tag, m.text)) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append((tag, "pageerror: " + str(e))))
        page.on("requestfailed", lambda r: failed_req.append((tag, r.url)))

    def overflow(page):
        return page.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth")

    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ================================================================ 3. mobile 390x844
        print("\n== 3. Playwright mobile iPhone 390x844")
        mctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR",
                                   user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")
        mp = mctx.new_page()
        bind(mp, "mobile")
        mp.goto(base + "swipe/", wait_until="networkidle")
        mp.evaluate("localStorage.clear()")
        mp.reload(wait_until="networkidle")
        mp.wait_for_timeout(300)

        check("title", "스와이프 브릭 브레이커" in mp.title(), mp.title())
        check("0 console/page errors on load", len(errors) == 0, errors[:3])
        check("0 horizontal overflow (390x844)", overflow(mp) <= 0, overflow(mp))
        check("0 vertical scroll (fits 844)", mp.evaluate("document.documentElement.scrollHeight - window.innerHeight") <= 0)

        hud_txt = mp.locator(".hud-scores").inner_text()
        check("HUD text: 최고기록 : N / 현재점수 : N", "최고기록 :" in hud_txt and "현재점수 :" in hud_txt, hud_txt)
        check("HUD has exactly 2 small buttons: ↺ and 1×",
              mp.locator("#hud button").count() == 2 and mp.locator("#restartBtn").inner_text().strip() == "↺"
              and mp.locator("#speedBtn").inner_text().strip() == "1×")
        check("no clutter DOM (no shop/mode/stats/menu buttons, itemBar, coin pill)",
              mp.evaluate("!document.querySelector('.coin-pill') && !document.getElementById('itemBar') && document.querySelectorAll('[data-sheet]').length === 0"))

        s = mp.evaluate("window.__swipe.state()")
        g = s["geom"]
        row0 = s["rows"][0]
        bricks0 = [v for v in row0 if v > 0]
        check("initial: aim phase, score 1, x1, no overlay", s["phase"] == "aim" and s["score"] == 1 and s["balls"] == 1 and not s["overlay"])
        check("turn-1 board: 1–4 bricks all HP 1 + exactly one green ◎ item",
              1 <= len(bricks0) <= 4 and all(v == 1 for v in bricks0) and row0.count(-1) == 1, row0)
        check("board rows below the first are empty at start", all(all(v == 0 for v in r) for r in s["rows"][1:]))
        check("6 columns: cellW = W/6 (65px @390)", abs(g["cellW"] - 390 / 6) < 0.01, g["cellW"])
        check("9-row field: H = 9 × cellH ≈ 389px, 8 playable rows + 1 headroom",
              abs(g["H"] - 9 * g["cellH"]) < 0.1 and abs(g["gridTop"] - g["cellH"]) < 0.01 and g["H"] > 380 and g["H"] < 400, (g["H"], g["cellH"]))
        lay = mp.evaluate("""(() => {
          const f = document.getElementById('field').getBoundingClientRect();
          const ds = [...document.querySelectorAll('.divider')].map(d => { const b = d.getBoundingClientRect(); const cs = getComputedStyle(d); return {top:b.top,bottom:b.bottom,h:b.height,bg:cs.backgroundColor}; });
          const hud = document.getElementById('hud').getBoundingClientRect();
          return {fieldTop:f.top, fieldBottom:f.bottom, fieldH:f.height, fieldW:f.width, dividers:ds, hudBottom:hud.bottom, hudTop:hud.top};
        })()""")
        dv = lay["dividers"]
        check("two crisp #101010 divider lines (3px) sit directly above & below the field",
              len(dv) == 2 and abs(dv[0]["bottom"] - lay["fieldTop"]) < 0.6 and abs(dv[1]["top"] - lay["fieldBottom"]) < 0.6
              and all(x["h"] == 3 and x["bg"] == "rgb(16, 16, 16)" for x in dv), dv)
        check("HUD at the top, field block centered below it within the screen",
              lay["hudTop"] <= 2 and lay["fieldTop"] > lay["hudBottom"] + 40 and 0.45 < (lay["fieldTop"] + lay["fieldBottom"]) / 2 / 844 < 0.62,
              (lay["fieldTop"], lay["fieldBottom"]))
        check("fly controls hidden while aiming (↓ / 1× not shown)", mp.locator("#flyCtl").is_hidden())
        check("no predicted landing ring state exposed (no landingX)", "landingX" not in json.dumps(s).replace("firstLandX", ""))

        box = mp.locator("#game").bounding_box()
        W, Ly = g["W"], g["Ly"]
        mp.screenshot(path=str(shots / "swipe-classic-01-initial.png"))

        # --- aim clamp 10°–170° ------------------------------------------------
        ax = s["launcherX"]
        aim_drag(mp, box, ax, Ly, W - 1, Ly - 8)   # almost horizontal right → clamp 10°
        mp.wait_for_timeout(80)
        s1 = mp.evaluate("window.__swipe.state()")
        check("aim clamps to 10° when dragged nearly horizontal (right)", s1["aim"] is not None and abs(s1["aim"] - 10) < 0.4, s1["aim"])
        mp.mouse.move(box["x"] + 1, box["y"] + Ly - 8, steps=6)   # far left → clamp 170°
        mp.wait_for_timeout(80)
        s2 = mp.evaluate("window.__swipe.state()")
        check("aim clamps to 170° on the other side", s2["aim"] is not None and abs(s2["aim"] - 170) < 0.4, s2["aim"])
        mp.mouse.move(box["x"] + W / 2, box["y"] + (Ly - 200), steps=6)   # straight up → 90°
        mp.wait_for_timeout(80)
        s3 = mp.evaluate("window.__swipe.state()")
        check("aim straight up = 90°", s3["aim"] is not None and abs(s3["aim"] - 90) < 1.5, s3["aim"])
        mp.mouse.move(box["x"] + W / 2, box["y"] + Ly + 30, steps=6)      # back below the floor → cancel
        mp.wait_for_timeout(80)
        s4 = mp.evaluate("window.__swipe.state()")
        check("dragging back below the floor cancels the aim (no aim line)", s4["aim"] is None and s4["aiming"] is True, s4["aim"])
        mp.mouse.up()
        mp.wait_for_timeout(120)
        s5 = mp.evaluate("window.__swipe.state()")
        check("releasing a cancelled aim does not fire (still aim, x1)", s5["phase"] == "aim" and s5["balls"] == 1)

        # --- right-click cancels aim --------------------------------------------
        aim_drag(mp, box, ax, Ly, W / 2, 8)
        mp.wait_for_timeout(60)
        mp.evaluate("document.getElementById('game').dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true}))")
        mp.wait_for_timeout(60)
        s6 = mp.evaluate("window.__swipe.state()")
        check("right-click (contextmenu) cancels aim cleanly", s6["aim"] is None and s6["aiming"] is False and s6["phase"] == "aim")
        mp.mouse.up()

        # ================================================================ 4. turn 1: green ◎ → dot → floor → +1 ball
        print("\n== 4. Turn 1 — aim at green ◎, watch dot drop to the floor, firstLandX, x1 → x2")
        s = mp.evaluate("window.__swipe.state()")
        tx, ty = item_point(s)
        aim_drag(mp, box, s["launcherX"], Ly, tx, ty)
        mp.wait_for_timeout(100)
        sa = mp.evaluate("window.__swipe.state()")
        import math
        exp_ang = math.degrees(math.atan2(Ly - ty, tx - s["launcherX"]))
        check("aim points at the green ◎ on the top row", sa["aim"] is not None and abs(sa["aim"] - exp_ang) < 3.0, (sa["aim"], exp_ang))
        mp.screenshot(path=str(shots / "swipe-classic-02-aim.png"))
        mp.mouse.up()

        st_fire = wait_state(mp, lambda q: q["phase"] == "firing", 1.5)
        check("release → firing starts, fly controls appear (↓ + 1×)", st_fire is not None and mp.locator("#flyCtl").is_visible())

        first_land = None
        drop_seen_landed = None
        midflight_done = False
        t0 = time.time()
        while time.time() - t0 < 12:
            q = mp.evaluate("window.__swipe.state()")
            if first_land is None and q["firstLandX"] is not None:
                first_land = q["firstLandX"]
            if q["drops"] and q["drops"][0]["landed"] and not midflight_done:
                drop_seen_landed = dict(q["drops"][0])
                if q["flying"] > 0 or q["queue"] > 0:
                    midflight_done = True
                    mp.screenshot(path=str(shots / "swipe-classic-03-midflight.png"))
                    if args.mobile_shot:
                        mp.screenshot(path=args.mobile_shot)
                    # the resting green dot: solid, on the bottom line, still at its column
                    check("green ◎ became a solid dot and dropped straight to the floor",
                          drop_seen_landed["landed"] and abs(drop_seen_landed["y"] - (g["floorY"] - g["dotR"])) < 0.6
                          and abs(drop_seen_landed["x"] - tx) < 0.6, (drop_seen_landed, tx))
                    check("dot rests quietly on the floor while blue balls are still flying", q["flying"] > 0 or q["queue"] > 0)
            if q["phase"] == "aim" and q["score"] == 2:
                break
            mp.wait_for_timeout(25)

        s_end = mp.evaluate("window.__swipe.state()")
        check("mid-flight screenshot captured (drop on floor + ball flying)", midflight_done)
        check("turn ends: score 1 → 2, phase aim", s_end["phase"] == "aim" and s_end["score"] == 2, (s_end["phase"], s_end["score"]))
        check("collected green dot added +1 ball (x1 → x2)", s_end["balls"] == 2, s_end["balls"])
        check("first returning ball set the new launcher X (launcherX == firstLandX)",
              first_land is not None and abs(s_end["launcherX"] - first_land) < 0.6, (first_land, s_end["launcherX"]))
        r0, r1 = s_end["rows"][0], s_end["rows"][1]
        b0 = [v for v in r0 if v > 0]
        check("new top row spawned with HP = 현재점수 (2) + one green ◎",
              1 <= len(b0) <= 4 and all(v == 2 for v in b0) and r0.count(-1) == 1, r0)
        check("old row shifted down one (rows[1] holds only HP1 remnants / green)", all(v in (0, -1, 1) for v in r1) and any(v == 1 for v in r1), r1)
        check("HUD shows 현재점수 : 2", "현재점수 : 2" in mp.locator(".hud-scores").inner_text(), mp.locator(".hud-scores").inner_text())
        check("fly controls hidden again in aim phase", mp.locator("#flyCtl").is_hidden())
        mp.wait_for_timeout(240)
        check("row drop animation finished (slide → 0 within ~0.13s)", mp.evaluate("window.__swipe.state().slide") == 0)
        mp.screenshot(path=str(shots / "swipe-classic-04-turn2.png"))

        # ================================================================ 5. persistence (refresh keeps run)
        print("\n== 5. Persistence across reload")
        saved = mp.evaluate("JSON.parse(localStorage.getItem('yjun_swipe_basic_v1'))")
        check("localStorage yjun_swipe_basic_v1 holds best + run snapshot",
              isinstance(saved, dict) and saved.get("best", 0) >= 2 and isinstance(saved.get("run"), dict) and saved["run"].get("score") == 2, saved and {k: v for k, v in saved.items() if k != "run"})
        snap_before = s_end
        mp.reload(wait_until="networkidle")
        mp.wait_for_timeout(300)
        rs = mp.evaluate("window.__swipe.state()")
        check("reload restores the run (score 2, x2, same launcher X, same rows)",
              rs["score"] == 2 and rs["balls"] == 2 and abs(rs["launcherX"] - snap_before["launcherX"]) < 0.01 and rs["rows"] == snap_before["rows"]
              and rs["phase"] == "aim" and not rs["overlay"], (rs["score"], rs["balls"], rs["launcherX"]))
        box = mp.locator("#game").bounding_box()

        # ================================================================ 6. 2× speed, queue countdown, recall ↓
        print("\n== 6. 2× speed, xN countdown, recall ↓")
        mp.locator("#speedBtn").click()
        mp.wait_for_timeout(60)
        check("1×/2× speed button toggles to 2×", mp.evaluate("window.__swipe.state().ff") == 2 and mp.locator("#speedBtn").inner_text().strip() == "2×")
        s = mp.evaluate("window.__swipe.state()")
        ax = s["launcherX"]
        aim_drag(mp, box, ax, Ly, ax, 6)   # straight up
        mp.wait_for_timeout(80)
        mp.mouse.up()
        q1 = wait_state(mp, lambda q: q["phase"] == "firing", 1.0)
        check("2-ball volley: first ball left, one still queued (queue 1 → counts down)",
              q1 is not None and q1["queue"] == 1 and q1["flying"] == 1, q1 and (q1["queue"], q1["flying"]))
        check("↓ recall button visible while firing", mp.locator("#recallBtn").is_visible())
        mp.evaluate("document.getElementById('recallBtn').click()")
        q2 = wait_state(mp, lambda q: q["phase"] == "gather" or q["phase"] == "aim", 1.0)
        check("↓ recall brings every ball home immediately", q2 is not None and q2["flying"] == 0 and q2["queue"] == 0, q2 and q2["phase"])
        q3 = wait_state(mp, lambda q: q["phase"] == "aim" and q["score"] == 3, 3.0)
        check("recall ends the turn: score 3, balls stay 2 (no green collected)", q3 is not None and q3["balls"] == 2, q3 and (q3["score"], q3["balls"]))
        check("recall keeps the launcher X (no returned ball → launcher stays)", q3 is not None and abs(q3["launcherX"] - ax) < 0.6)
        mp.locator("#speedBtn").click()
        mp.wait_for_timeout(60)
        check("speed button toggles back to 1×", mp.evaluate("window.__swipe.state().ff") == 1)

        # ================================================================ 7. ↺ restart
        print("\n== 7. ↺ restart button")
        best_before = mp.evaluate("window.__swipe.state().best")
        mp.locator("#restartBtn").click()
        mp.wait_for_timeout(150)
        s = mp.evaluate("window.__swipe.state()")
        check("↺ starts a fresh run: score 1, x1, aim phase, turn-1 bricks HP 1",
              s["phase"] == "aim" and s["score"] == 1 and s["balls"] == 1 and all(v == 1 for v in s["rows"][0] if v > 0)
              and s["rows"][0].count(-1) == 1 and not s["overlay"] and all(all(v == 0 for v in r) for r in s["rows"][1:]), s["rows"][0])
        check("↺ keeps 최고기록", s["best"] >= max(3, best_before) and f"최고기록 : {max(s['best'], 1)}" in mp.locator(".hud-scores").inner_text())

        # ================================================================ 8. multi-turn → GAME OVER (2× speed)
        print("\n== 8. Multi-turn play to GAME OVER")
        mp.locator("#speedBtn").click()   # 2× to speed up the loop
        over = None
        turns_played = 0
        t_all = time.time()
        while turns_played < 30 and time.time() - t_all < 120:
            q = mp.evaluate("window.__swipe.state()")
            if q["phase"] == "over":
                over = q
                break
            if q["phase"] != "aim":
                wait_state(mp, lambda z: z["phase"] in ("aim", "over"), 8)
                continue
            ax = q["launcherX"]
            aim_drag(mp, box, ax, Ly, ax, 6)
            mp.wait_for_timeout(60)
            mp.mouse.up()
            turns_played += 1
            nxt = wait_state(mp, lambda z: z["phase"] in ("aim", "over"), 25)
            if nxt is None:
                break
            if nxt["phase"] == "over":
                over = nxt
                break
        if over is None:
            over = mp.evaluate("window.__swipe.state()")
        check("dumb straight-up play hits GAME OVER when a brick reaches the bottom row",
              over["phase"] == "over" and over["overlay"] is True, (turns_played, over["phase"], over["score"]))
        if over["phase"] == "over":
            check("bottom (danger) row holds the brick that ended the run", any(v > 0 for v in over["rows"][7]), over["rows"][7])
            check("GAME OVER overlay visible with 최고기록 / 점수 / 다시 하기",
                  mp.locator("#overlay").is_visible() and "GAME OVER" in mp.locator("#overlay").inner_text()
                  and mp.locator("#overBest").inner_text().strip() == str(over["best"]) and mp.locator("#overScore").inner_text().strip() == str(over["score"])
                  and mp.locator("#againBtn").is_visible())
            mp.wait_for_timeout(120)
            mp.screenshot(path=str(shots / "swipe-classic-05-gameover.png"))
            check("game over cleared the saved run but kept best",
                  mp.evaluate("(() => { const o = JSON.parse(localStorage.getItem('yjun_swipe_basic_v1')||'{}'); return !o.run && o.best >= %d; })()" % over["best"]))
            mp.locator("#againBtn").click()
            mp.wait_for_timeout(150)
            ag = mp.evaluate("window.__swipe.state()")
            check("다시 하기 starts a clean run (score 1, x1, overlay hidden, best kept)",
                  ag["phase"] == "aim" and ag["score"] == 1 and ag["balls"] == 1 and not ag["overlay"] and ag["best"] >= over["score"],
                  (ag["phase"], ag["score"], ag["balls"], ag["best"]))
        check("0 console/page errors across mobile run", len(errors) == 0, errors[:4])
        check("0 failed network requests across mobile run", len(failed_req) == 0, failed_req[:4])
        mctx.close()

        # ================================================================ 9. desktop 1280x720
        print("\n== 9. Desktop 1280x720")
        dctx = browser.new_context(viewport={"width": 1280, "height": 720}, locale="ko-KR")
        dp = dctx.new_page()
        bind(dp, "desktop")
        dp.goto(base + "swipe/", wait_until="networkidle")
        dp.evaluate("localStorage.clear()")
        dp.reload(wait_until="networkidle")
        dp.wait_for_timeout(300)
        check("desktop: 0 horizontal overflow", overflow(dp) <= 0, overflow(dp))
        check("desktop: 0 vertical scroll", dp.evaluate("document.documentElement.scrollHeight - window.innerHeight") <= 0)
        dl = dp.evaluate("""(() => { const a = document.getElementById('app').getBoundingClientRect(); const f = document.getElementById('field').getBoundingClientRect(); return {appW:a.width, appLeft:a.left, appRight:a.right, fTop:f.top, fH:f.height, fW:f.width}; })()""")
        check("desktop: app capped at 480px centered, field = 480 wide × 9 rows",
              dl["appW"] <= 480.5 and abs((dl["appLeft"] + dl["appRight"]) / 2 - 640) < 1.5 and abs(dl["fW"] - dl["appW"]) < 1 and dl["fH"] > 400,
              dl)
        if args.desktop_shot:
            dp.screenshot(path=args.desktop_shot)
        else:
            dp.screenshot(path=str(shots / "swipe-classic-06-desktop.png"))
        check("desktop: 0 console errors", len([e for e in errors if e[0] == "desktop"]) == 0, [e for e in errors if e[0] == "desktop"][:3])
        dctx.close()
        browser.close()

    if httpd:
        httpd.shutdown()

    ok = sum(1 for r in results if r["ok"])
    print("\n== SUMMARY: %d/%d PASS" % (ok, len(results)))
    for r in results:
        if not r["ok"]:
            print("  FAILED: %s :: %s" % (r["name"], r["detail"]))
    sys.exit(0 if ok == len(results) else 1)


if __name__ == "__main__":
    main()
