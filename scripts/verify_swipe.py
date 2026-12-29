#!/usr/bin/env python3
"""Yjun Play — SWIPE BRICK BREAKER QA (/swipe/) — classic Monthly23 rules + FREE SPEED/POWER upgrade.

Classic rules (must stay rock-solid):
  6 cols x 8 playable rows (+1 headroom = 9-row field), turn number = HP of new top row,
  green ◎ → solid green dot drops straight to the floor & waits → slides to launcher & +1 ball,
  first returning ball becomes the next launcher X (firstLandX), score +1 → rows drop → new row,
  bottom row brick → GAME OVER, localStorage persists best + run snapshot.

Free, no-ad upgrade:
  SPEED 1× / 2× / 3× — cycles on the HUD button, persists across turns/reload, 240Hz substeps (no tunnelling at 3×),
  POWER 공×2 / PWR  — 2 damage per hit on a single bounce, orange #ff7043 balls,
  sharp bricks (corner 2.5px, 4px gap, dark ink #3f3f44), 70ms hit flash + 0.94 scale punch,
  6–8 flat square break shards (~260ms), Web Audio tick/pop/crunch + 🔇/🔊 mute toggle.

  python3 scripts/verify_swipe.py                                   # built-in local server (public/)
  python3 scripts/verify_swipe.py --base https://buriburiyj.github.io/yjun-play/ --live \
      --power-shot downloads/yjun-swipe-power-live.png
"""
import argparse, functools, http.server, json, math, os, re, socket, socketserver, sys, threading, time, urllib.request, urllib.error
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
    print("== 1. Static files / palette / classic rules / free SPEED·POWER upgrade")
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
    check("HUD: 최고기록/현재점수 + ↺ + 1× + PWR + 🔊 buttons offered",
          all(x in h for x in ['id="bestScore"', 'id="scoreNow"', 'id="restartBtn"', 'id="speedBtn"', 'id="powerBtn"',
                               'id="muteBtn"', 'id="game"', 'id="overlay"', 'id="flyCtl"', 'id="recallBtn"', 'id="ffBtn"',
                               'id="againBtn"'])
          and "최고기록" in h and "현재점수" in h and ">PWR<" in h and "🔊" in h)
    check("GAME OVER overlay markup (최고기록 / 점수 / 다시 하기)",
          "GAME OVER" in h and 'id="overBest"' in h and 'id="overScore"' in h and "다시 하기" in h)

    clutter = ["coin-pill", "coinCount", "itemBar", "data-sheet", "모드 선택", "상점", "통계", "메뉴", "shop", "revive", "blitz", "laser"]
    check("no clutter left in index.html (no shop/modes/stats/menu/coin/itemBar)", all(x not in h for x in clutter),
          [x for x in clutter if x in h])
    js_clutter = ["yjun_swipe_v1", "rollItemType", "STAGES", "SKINS", "plus5", "clearRow", "revive", "blitz", "laser", "coin"]
    check("no shop/modes/stages gimmicks left in swipe.js", all(x not in j for x in js_clutter),
          [x for x in js_clutter if x in j])
    check("no predicted green landing ring (landingX / predictLanding / landingRing removed)",
          all(x not in j for x in ["landingX", "predictLanding", "landingRing", "landingPreview"]))
    check("no old landing marker in markup/css", "landing" not in h.lower() and "landing" not in c.lower())

    check("css: [hidden] display:none!important", "[hidden]" in c and "display: none !important" in c)
    check("css: matte gray #808080 playfield + #101010 divider 3px", "#808080" in c and "#101010" in c and "height: 3px" in c)
    check("css: canvas/field touch-action none + user-select none", "touch-action: none" in c and "user-select: none" in c)
    check("css: zero gradients/glow/glass (no AI slop)",
          ("gradient" not in c.lower()) and ("glow" not in c.lower()) and ("backdrop-filter" not in c.lower()))
    check("css: tight 4-button HUD row (flex) + active .sq-btn.on toggle state", "#hud" in c and "justify-content: space-between" in c and ".sq-btn.on" in c)

    check("js: palette anchors (#808080 field, #5aa9ff ball, #ff7043 power ball, #86f9b0 green, #ff8d9e high brick)",
          "var FIELD_BG = '#808080'" in j and "var BLUE = '#5aa9ff'" in j and "var POWER_BALL = '#ff7043'" in j
          and "var GREEN = '#86f9b0'" in j and "255, 141, 158" in j)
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

    # ---- free SPEED / POWER
    check("SPEED: cycles 1× → 2× → 3× → 1× on one button (free, no ad gate)",
          "SPEED === 1 ? 2 : (SPEED === 2 ? 3 : 1)" in j and "id=\"speedBtn\"" in h and "speedBtn.textContent = SPEED + '×'" in j)
    check("SPEED: scales sim + stream cadence via dt = raw * SPEED",
          "var dt = raw * SPEED;" in j and "run.streamT += dt;" in j)
    check("SPEED: crisp 240Hz substeps capped at 60 (no tunnelling at 3×)",
          "var MAXS = 1 / 240;" in j and "Math.min(60, Math.max(1, Math.ceil(dt / MAXS)))" in j)
    check("SPEED: persisted in localStorage (store.speed, loaded back)",
          "store.speed = SPEED;" in j and "store.speed = (o.speed === 2 || o.speed === 3) ? o.speed : 1;" in j and "SPEED = store.speed;" in j)
    check("POWER: 2 damage per hit with 0 floor (dmg = POWER ? 2 : 1)",
          "var dmg = POWER ? 2 : 1;" in j and "if (after < 0) after = 0;" in j and "run.rows[hit.r][hit.c] = after;" in j)
    check("POWER: orange #ff7043 balls when ON, blue when OFF (ballColor)",
          "function ballColor() { return POWER ? POWER_BALL : BLUE; }" in j and "ctx.fillStyle = ballColor();" in j)
    check("POWER: button label PWR / 공×2 + persisted (store.power)",
          "powerBtn.textContent = POWER ? '공×2' : 'PWR';" in j and "store.power = POWER;" in j and "store.power = o.power === true;" in j)
    check("POWER is 100% free: no purchase / ad / timer gating code",
          all(x not in j.lower() for x in ["purchase", "removeads", "paywall", "adbreak", "rewarded", "adunit", "showad"]))

    # ---- sharp bricks + game feel
    check("bricks: crisp sharp tiles (corner radius 2.5px, 4px gap, darker ink #3f3f44)",
          "var BRICK_R = 2.5;" in j and "var GAP = 2;" in j and "var NUM_INK = '#3f3f44';" in j)
    check("bricks: brick colour = flat #ff8d9e → #ffbe9e → #ffd2a7 ramp + 1px inner bottom shade",
          "255, 210, 167" in j and "255, 190, 158" in j and "255, 141, 158" in j and "rgba(0, 0, 0, 0.12)" in j)
    check("hit flash: ~70ms cream flash + scale punch 1.0 → 0.94 → 1.0",
          "var FLASH_MS = 70;" in j and "var PUNCH_MS = 120;" in j and "1 - 0.06 * Math.sin" in j and "rgba(255, 246, 232, " in j)
    check("break burst: 6–8 flat square shards in brick colour, ~260ms with gravity",
          "var SHARD_MS = 260;" in j and "6 + Math.floor(Math.random() * 3)" in j
          and "p.vy += 980 * dt;" in j and "ctx.fillRect(-sh.s / 2, -sh.s / 2, sh.s, sh.s);" in j and "spawnShards(hit.r, hit.c, brickColor(before));" in j)
    check("sound: Web Audio tick (pitch climbs with streak) + pop + crunch, unlocked on gesture",
          "window.AudioContext || window.webkitAudioContext" in j and "createOscillator" in j and "createBiquadFilter" in j
          and "sfx('hit', run.streak)" in j and "sfx('break')" in j and "sfx('pop')" in j and "if (!MUTED) audio();" in j)
    check("sound: tiny mute toggle 🔊/🔇 persisted (store.muted)",
          "🔊" in j and "🔇" in j and "store.muted = MUTED;" in j and "store.muted = o.muted === true;" in j and "MUTED = store.muted;" in j)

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
    check("sw.js caches /swipe/ assets + cache bumped to v18", "/swipe/swipe.js" in sw and "yjun-play-v18" in sw)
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


def fire_at(page, box, st, tx, ty):
    aim_drag(page, box, st["launcherX"], st["geom"]["Ly"], tx, ty)
    page.wait_for_timeout(70)
    page.mouse.up()


def item_point(state):
    """center of the green item in the highest row that has one, else middle."""
    g = state["geom"]
    for r, row in enumerate(state["rows"]):
        if -1 in row:
            c = row.index(-1)
            return (c + 0.5) * g["cellW"], g["gridTop"] + (r + 0.5) * g["cellH"]
    return g["W"] / 2, g["gridTop"] + g["cellH"] / 2


def pick_brick(state, row_idx=0, hp=None):
    g = state["geom"]
    row = state["rows"][row_idx]
    for c, v in enumerate(row):
        if v > 0 and (hp is None or v == hp):
            return {"r": row_idx, "c": c, "x": (c + 0.5) * g["cellW"], "y": g["gridTop"] + (row_idx + 0.5) * g["cellH"], "hp": v}
    return None


def clear_los(state, target):
    """True when the straight shot from the launcher to the target brick's centre meets no other brick first."""
    g = state["geom"]
    ax, ay = state["launcherX"], g["Ly"]
    tx, ty = target["x"], target["y"]
    gap, R = g["gap"], g["R"]
    for r in range(8):
        for c in range(6):
            v = state["rows"][r][c]
            if v <= 0:
                continue
            if r == target["r"] and c == target["c"]:
                continue
            pad = 0 if r == target["r"] else R
            x0 = c * g["cellW"] + gap - pad
            x1 = (c + 1) * g["cellW"] - gap + pad
            y0 = g["gridTop"] + r * g["cellH"] + gap - pad
            y1 = g["gridTop"] + (r + 1) * g["cellH"] - gap + pad
            for i in range(1, 400):
                t = i / 400.0
                px = ax + (tx - ax) * t
                py = ay + (ty - ay) * t
                if py < ty + g["cellH"] * 0.30:
                    break
                if x0 <= px <= x1 and y0 <= py <= y1:
                    return False
    return True


def pick_clear_brick(state, want_hp=None):
    """Frontmost (lowest-row) brick with a clear line of fire from the launcher."""
    g = state["geom"]
    for r in range(7, -1, -1):
        for c, v in enumerate(state["rows"][r]):
            if v <= 0 or (want_hp is not None and v != want_hp):
                continue
            t = {"r": r, "c": c, "x": (c + 0.5) * g["cellW"], "y": g["gridTop"] + (r + 0.5) * g["cellH"], "hp": v}
            if clear_los(state, t):
                return t
    return None


def prepare_hp2_clear(page, box, attempts=10):
    """Fresh run → turn 1 collects the green ◎ (x2 balls, score 2) → return a state whose top-row HP-2 brick has clear line of fire."""
    for _ in range(attempts):
        page.locator("#restartBtn").click()
        page.wait_for_timeout(180)
        st = page.evaluate("window.__swipe.state()")
        tx, ty = item_point(st)
        fire_at(page, box, st, tx, ty)
        e1 = wait_state(page, lambda q: q["phase"] == "aim" and q["score"] == 2, 14.0, poll=0.02)
        if e1 is None:
            continue
        page.wait_for_timeout(220)
        st = page.evaluate("window.__swipe.state()")
        t = pick_clear_brick(st, want_hp=2)
        if t is not None:
            return st, t, e1
    return None, None, None


def canvas_pixel(page, x, y):
    return page.evaluate("""([x, y]) => {
        const c = document.getElementById('game');
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const d = c.getContext('2d').getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data;
        return [d[0], d[1], d[2]];
    }""", [x, y])


def wait_hit(page, r, c, timeout=6.0):
    """poll fast for the first hit record on brick (r, c) in the current volley."""
    t0 = time.time()
    while time.time() - t0 < timeout:
        s = page.evaluate("window.__swipe.state()")
        hs = [x for x in s["hits"] if x["r"] == r and x["c"] == c]
        if hs:
            return s, hs
        page.wait_for_timeout(8)
    return None, []


def end_volley(page, next_score, timeout=14.0):
    """recall right away if still firing, then wait for the next aim phase."""
    st = page.evaluate("window.__swipe.state()")
    if st["phase"] == "firing":
        page.evaluate("document.getElementById('recallBtn').click()")
    return wait_state(page, lambda q: q["phase"] == "aim" and q["score"] == next_score, timeout, poll=0.02)


def set_speed(page, target):
    for _ in range(4):
        if page.evaluate("window.__swipe.state().speed") == target:
            return True
        page.locator("#speedBtn").click()
        page.wait_for_timeout(70)
    return page.evaluate("window.__swipe.state().speed") == target


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="")
    ap.add_argument("--shots", default=str(ROOT / "shots_swipe"))
    ap.add_argument("--mobile-shot", default="")
    ap.add_argument("--power-shot", default="")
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
    check("GET swipe/swipe.js → 200 (upgraded build: SPEED·POWER + sharp bricks)",
          st == 200 and "__swipe" in js_body and "COLS = 6" in js_body and "POWER_BALL" in js_body and "powerBtn" in body, st)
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
        print("\n== 3. Playwright mobile iPhone 390x844 — load, HUD, layout")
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
        btn_txts = [mp.locator("#hud button").nth(i).inner_text().strip() for i in range(mp.locator("#hud button").count())]
        check("HUD has exactly 4 tight buttons: ↺ / 1× / PWR / 🔊",
              btn_txts == ["↺", "1×", "PWR", "🔊"], btn_txts)
        bb = mp.evaluate("""(() => [...document.querySelectorAll('#hud button')].map(b => { const r = b.getBoundingClientRect(); return {l:r.left, r:r.right, t:r.top, b:r.bottom, w:r.width, h:r.height}; }))()""")
        check("HUD buttons are compact (36px tall) and all fit on-screen",
              all(x["h"] >= 30 and x["h"] <= 40 and x["l"] >= 0 and x["r"] <= 390 and x["w"] >= 30 for x in bb)
              and all(bb[i]["r"] <= bb[i + 1]["l"] for i in range(len(bb) - 1)), bb)
        check("no clutter DOM (no shop/mode/stats/menu buttons, itemBar, coin pill)",
              mp.evaluate("!document.querySelector('.coin-pill') && !document.getElementById('itemBar') && document.querySelectorAll('[data-sheet]').length === 0"))

        s = mp.evaluate("window.__swipe.state()")
        g = s["geom"]
        row0 = s["rows"][0]
        bricks0 = [v for v in row0 if v > 0]
        check("initial: aim phase, score 1, x1, no overlay, SPEED 1×, POWER off, unmuted",
              s["phase"] == "aim" and s["score"] == 1 and s["balls"] == 1 and not s["overlay"]
              and s["speed"] == 1 and s["ff"] == 1 and s["power"] is False and s["muted"] is False and s["ballColor"] == "#5aa9ff",
              (s["phase"], s["score"], s["speed"], s["power"], s["muted"]))
        check("turn-1 board: 1–4 bricks all HP 1 + exactly one green ◎ item",
              1 <= len(bricks0) <= 4 and all(v == 1 for v in bricks0) and row0.count(-1) == 1, row0)
        check("board rows below the first are empty at start", all(all(v == 0 for v in r) for r in s["rows"][1:]))
        check("6 columns: cellW = W/6 (65px @390)", abs(g["cellW"] - 390 / 6) < 0.01, g["cellW"])
        check("9-row field: H = 9 × cellH ≈ 389px, 8 playable rows + 1 headroom",
              abs(g["H"] - 9 * g["cellH"]) < 0.1 and abs(g["gridTop"] - g["cellH"]) < 0.01 and 380 < g["H"] < 400, (g["H"], g["cellH"]))
        check("sharp bricks: 2.5px corner radius + 2px inset (4px tight gap between tiles)",
              abs(g["brickR"] - 2.5) < 1e-6 and abs(g["gap"] - 2) < 1e-6, (g["brickR"], g["gap"]))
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
        px = canvas_pixel(mp, s["launcherX"], Ly)
        check("ball painted flat blue #5aa9ff (90,169,255) while POWER is OFF", px == [90, 169, 255], px)
        mp.screenshot(path=str(shots / "swipe-up-01-initial.png"))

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
        exp_ang = math.degrees(math.atan2(Ly - ty, tx - s["launcherX"]))
        check("aim points at the green ◎ on the top row", sa["aim"] is not None and abs(sa["aim"] - exp_ang) < 3.0, (sa["aim"], exp_ang))
        mp.screenshot(path=str(shots / "swipe-up-02-aim.png"))
        mp.mouse.up()

        st_fire = wait_state(mp, lambda q: q["phase"] == "firing", 1.5)
        check("release → firing starts, fly controls appear (↓ + speed button)", st_fire is not None and mp.locator("#flyCtl").is_visible())
        check("Web Audio unlocked by the pointer gesture (AudioContext exists, no error)",
              st_fire is not None and mp.evaluate("window.__swipe.state().audio") in ("running", "suspended"),
              st_fire and st_fire.get("audio"))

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
                    mp.screenshot(path=str(shots / "swipe-up-03-midflight.png"))
                    if args.mobile_shot:
                        mp.screenshot(path=args.mobile_shot)
                    check("green ◎ became a solid dot and dropped straight to the floor",
                          drop_seen_landed["landed"] and abs(drop_seen_landed["y"] - (g["floorY"] - g["dotR"])) < 0.6
                          and abs(drop_seen_landed["x"] - tx) < 0.6, (drop_seen_landed, tx))
                    check("dot rests quietly on the floor while balls are still flying", q["flying"] > 0 or q["queue"] > 0)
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
        mp.screenshot(path=str(shots / "swipe-up-04-turn2.png"))

        # ================================================================ 5. persistence (refresh keeps run)
        print("\n== 5. Persistence across reload")
        saved = mp.evaluate("JSON.parse(localStorage.getItem('yjun_swipe_basic_v1'))")
        check("localStorage yjun_swipe_basic_v1 holds best + run snapshot + toggle defaults (speed 1, power off, unmuted)",
              isinstance(saved, dict) and saved.get("best", 0) >= 2 and isinstance(saved.get("run"), dict) and saved["run"].get("score") == 2
              and saved.get("speed") == 1 and saved.get("power") is False and saved.get("muted") is False,
              saved and {k: v for k, v in saved.items() if k != "run"})
        snap_before = s_end
        mp.reload(wait_until="networkidle")
        mp.wait_for_timeout(300)
        rs = mp.evaluate("window.__swipe.state()")
        check("reload restores the run (score 2, x2, same launcher X, same rows)",
              rs["score"] == 2 and rs["balls"] == 2 and abs(rs["launcherX"] - snap_before["launcherX"]) < 0.01 and rs["rows"] == snap_before["rows"]
              and rs["phase"] == "aim" and not rs["overlay"], (rs["score"], rs["balls"], rs["launcherX"]))
        box = mp.locator("#game").bounding_box()

        # ================================================================ 6. SPEED 1× → 2× → 3× + queue + recall ↓
        print("\n== 6. SPEED 1× → 2× → 3× (free, persists across turns/reload), queue countdown, recall ↓, no tunnelling at 3×")
        mp.locator("#speedBtn").click()
        mp.wait_for_timeout(70)
        s2x = mp.evaluate("window.__swipe.state()")
        check("SPEED button cycles 1× → 2× (state.speed 2, ff 2, label 2×)",
              s2x["speed"] == 2 and s2x["ff"] == 2 and mp.locator("#speedBtn").inner_text().strip() == "2×"
              and mp.evaluate("JSON.parse(localStorage.getItem('yjun_swipe_basic_v1')).speed") == 2,
              (s2x["speed"], mp.locator("#speedBtn").inner_text()))
        s = mp.evaluate("window.__swipe.state()")
        ax = s["launcherX"]
        aim_drag(mp, box, ax, Ly, ax, 6)   # straight up
        mp.wait_for_timeout(70)
        mp.mouse.up()
        q1 = wait_state(mp, lambda q: q["phase"] == "firing", 1.0)
        check("2× 2-ball volley: first ball left, one still queued (queue 1 → counts down)",
              q1 is not None and q1["queue"] == 1 and q1["flying"] == 1, q1 and (q1["queue"], q1["flying"]))
        check("↓ recall button visible while firing", mp.locator("#recallBtn").is_visible())
        check("in-flight speed button mirrors SPEED (2×)", mp.locator("#ffBtn").inner_text().strip() == "2×")
        mp.evaluate("document.getElementById('recallBtn').click()")
        q2 = wait_state(mp, lambda q: q["phase"] == "gather" or q["phase"] == "aim", 1.0)
        check("↓ recall brings every ball home immediately", q2 is not None and q2["flying"] == 0 and q2["queue"] == 0, q2 and q2["phase"])
        q3 = wait_state(mp, lambda q: q["phase"] == "aim" and q["score"] == 3, 3.0)
        check("recall ends the turn: score 3, balls stay 2 (no green collected)", q3 is not None and q3["balls"] == 2, q3 and (q3["score"], q3["balls"]))
        check("recall keeps the launcher X (no returned ball → launcher stays)", q3 is not None and abs(q3["launcherX"] - ax) < 0.6)
        check("SPEED 2× persists across the turn (state + button + localStorage)",
              q3 is not None and q3["speed"] == 2 and mp.locator("#speedBtn").inner_text().strip() == "2×"
              and mp.evaluate("JSON.parse(localStorage.getItem('yjun_swipe_basic_v1')).speed") == 2)

        mp.locator("#speedBtn").click()   # 2× → 3×
        mp.wait_for_timeout(70)
        s3x = mp.evaluate("window.__swipe.state()")
        check("SPEED button cycles 2× → 3× (state.speed 3, label 3×, localStorage 3)",
              s3x["speed"] == 3 and mp.locator("#speedBtn").inner_text().strip() == "3×"
              and mp.evaluate("JSON.parse(localStorage.getItem('yjun_swipe_basic_v1')).speed") == 3,
              (s3x["speed"], mp.locator("#speedBtn").inner_text()))
        s = mp.evaluate("window.__swipe.state()")
        ax = s["launcherX"]
        aim_drag(mp, box, ax, Ly, ax, 6)
        mp.wait_for_timeout(60)
        mp.mouse.up()
        q3f = wait_state(mp, lambda q: q["phase"] == "firing", 1.0)
        sub_max_px, sub_max_n, saw_flying = 0.0, 0, False
        t0 = time.time()
        while time.time() - t0 < 2.0 and q3f is not None:
            cur = mp.evaluate("window.__swipe.state()")
            if cur["phase"] != "firing":
                break
            sub_max_px = max(sub_max_px, cur["subPx"])
            sub_max_n = max(sub_max_n, cur["substeps"])
            if cur["flying"] > 0 or cur["landed"] > 0:
                saw_flying = True
            mp.wait_for_timeout(12)
        check("3× volley runs in 240Hz substeps — largest single substep < ball radius R (no tunnelling)",
              saw_flying and sub_max_px > 0 and sub_max_px < g["R"] and sub_max_n >= 1,
              (sub_max_px, sub_max_n, g["R"]))
        q4 = end_volley(mp, 4, 10.0)
        check("3× turn completes normally (score 4, aim) and SPEED 3× persists across the turn",
              q4 is not None and q4["speed"] == 3 and mp.locator("#speedBtn").inner_text().strip() == "3×", q4 and (q4["score"], q4["speed"]))
        mp.reload(wait_until="networkidle")
        mp.wait_for_timeout(300)
        r3 = mp.evaluate("window.__swipe.state()")
        check("reload keeps SPEED 3× + its run (score 4, speed 3, label 3×)",
              r3["score"] == 4 and r3["speed"] == 3 and mp.locator("#speedBtn").inner_text().strip() == "3×", (r3["score"], r3["speed"]))
        mp.locator("#speedBtn").click()   # 3× → 1×
        mp.wait_for_timeout(70)
        check("SPEED button cycles 3× → 1× (wraps)", mp.evaluate("window.__swipe.state().speed") == 1
              and mp.locator("#speedBtn").inner_text().strip() == "1×")
        box = mp.locator("#game").bounding_box()

        # ================================================================ 7a. ↺ restart keeps toggles + best
        print("\n== 7a. ↺ restart keeps best + toggles")
        best_before = mp.evaluate("window.__swipe.state().best")
        mp.locator("#restartBtn").click()
        mp.wait_for_timeout(180)
        s = mp.evaluate("window.__swipe.state()")
        check("↺ starts a fresh run: score 1, x1, aim, turn-1 bricks HP 1 + one green, no overlay",
              s["phase"] == "aim" and s["score"] == 1 and s["balls"] == 1 and all(v == 1 for v in s["rows"][0] if v > 0)
              and s["rows"][0].count(-1) == 1 and not s["overlay"] and all(all(v == 0 for v in r) for r in s["rows"][1:]), s["rows"][0])
        check("↺ keeps 최고기록", s["best"] >= max(4, best_before) and f"최고기록 : {max(s['best'], 1)}" in mp.locator(".hud-scores").inner_text())

        # ================================================================ 7b. POWER OFF → 1 damage baseline
        print("\n== 7b. POWER OFF baseline — one bounce removes exactly 1 HP")
        s = mp.evaluate("window.__swipe.state()")
        target = pick_brick(s, 0, hp=1)
        fire_at(mp, box, s, target["x"], target["y"])
        sh, hh = wait_hit(mp, 0, target["c"])
        check("POWER OFF turn-1 hit: dmg 1, HP 1 → 0 (brick breaks, never below 0)",
              sh is not None and hh[0]["dmg"] == 1 and hh[0]["before"] == 1 and hh[0]["after"] == 0 and sh["rows"][0][target["c"]] == 0,
              hh[:1])
        check("POWER OFF: ball stays flat blue #5aa9ff during flight",
              sh is not None and sh["ballColor"] == "#5aa9ff", sh and sh["ballColor"])
        e1 = end_volley(mp, 2)
        check("turn 1 ends → score 2, top row HP 2", e1 is not None and all(v == 2 for v in e1["rows"][0] if v > 0) and e1["rows"][0].count(-1) == 1, e1 and e1["rows"][0])

        # turn 2: a clear shot at a top-row HP-2 brick (restart loop until one has line of fire)
        st2, t2, e_prep = prepare_hp2_clear(mp, box)
        check("POWER OFF turn-2 setup: fresh run turn 1 (green ◎ → x2, score 2) with a clear shot at an HP-2 brick",
              st2 is not None and t2 is not None and t2["hp"] == 2, (st2 and st2["rows"][0], t2))
        if st2 is not None:
            fire_at(mp, box, st2, t2["x"], t2["y"])
            sh, hh = wait_hit(mp, t2["r"], t2["c"])
            sh_now = mp.evaluate("window.__swipe.state()") if sh is not None else None
            check("POWER OFF turn-2 hit on HP-2 brick: dmg 1, HP 2 → 1 on a single bounce (brick survives)",
                  sh is not None and len(hh) == 1 and hh[0]["dmg"] == 1 and hh[0]["before"] == 2 and hh[0]["after"] == 1
                  and sh["rows"][t2["r"]][t2["c"]] == 1 and hh[0]["shards"] == 0, hh[:1])
            check("hit flash + punch fired on the damaged brick (flashes ≥ 1 within ~120ms)",
                  sh_now is not None and sh_now["flashes"] >= 1, sh_now and sh_now["flashes"])
            e2 = end_volley(mp, 3)
            check("POWER OFF turn 2 ends → score 3 (classic 1-damage pacing intact)", e2 is not None and e2["score"] == 3)

        # ================================================================ 7c. POWER ON → 2 damage + orange balls + shards
        print("\n== 7c. POWER ON (free, no ad) — orange #ff7043 balls, 2 damage per bounce, break shards")
        mp.locator("#restartBtn").click()
        mp.wait_for_timeout(180)
        mp.locator("#powerBtn").click()
        mp.wait_for_timeout(140)
        sp = mp.evaluate("window.__swipe.state()")
        check("POWER toggle ON: state.power true, label 공×2, aria-pressed, active .on class, localStorage power true",
              sp["power"] is True and mp.locator("#powerBtn").inner_text().strip() == "공×2"
              and mp.locator("#powerBtn").get_attribute("aria-pressed") == "true"
              and "on" in (mp.locator("#powerBtn").get_attribute("class") or "").split()
              and mp.evaluate("JSON.parse(localStorage.getItem('yjun_swipe_basic_v1')).power") is True)
        check("POWER ON: ballColor switches to #ff7043", sp["ballColor"] == "#ff7043", sp["ballColor"])
        px = canvas_pixel(mp, sp["launcherX"], Ly)
        check("POWER ON: canvas ball pixel is warm orange-red #ff7043 (255,112,67)", px == [255, 112, 67], px)
        mp.screenshot(path=str(shots / "swipe-up-05-power-aim.png"))

        # clear-shot HP-2 brick setup with POWER ON: turn 1 collects green ◎ (orange, all hits dmg 2) → turn 2 x2 balls
        st3, t3, e_p1 = prepare_hp2_clear(mp, box)
        check("POWER ON turn 1: green ◎ collected → score 2, x2 balls, still POWER ON",
              e_p1 is not None and e_p1["balls"] == 2 and e_p1["power"] is True and e_p1["score"] == 2,
              e_p1 and (e_p1["score"], e_p1["balls"]))
        check("POWER ON: every brick hit during turn 1 dealt dmg 2 (never below 0)",
              e_p1 is not None and all(x["dmg"] == 2 for x in e_p1["hits"]) and all(x["after"] >= 0 for x in e_p1["hits"]),
              e_p1 and e_p1["hits"][:3])
        check("POWER ON turn-2 setup: clear shot at a top-row HP-2 brick (orange x2 volley)",
              st3 is not None and t3 is not None and t3["hp"] == 2 and st3["balls"] == 2 and st3["ballColor"] == "#ff7043",
              (st3 and st3["rows"][0], t3))
        if st3 is not None:
            fire_at(mp, box, st3, t3["x"], t3["y"])
            sh, hh = wait_hit(mp, t3["r"], t3["c"])
            sh_now = mp.evaluate("window.__swipe.state()") if sh is not None else None
            if sh_now is not None:
                mp.screenshot(path=str(shots / "swipe-up-06-power-break.png"))
                if args.power_shot:
                    mp.screenshot(path=args.power_shot)
            check("POWER ON exact assertion: single bounce on HP-2 brick → dmg 2, HP 2 → 0 (one hit record only)",
                  sh is not None and len(hh) == 1 and hh[0]["dmg"] == 2 and hh[0]["before"] == 2 and hh[0]["after"] == 0
                  and sh["rows"][t3["r"]][t3["c"]] == 0, hh[:2])
            check("POWER ON break burst: 6–8 flat square shards spawned in the brick colour",
                  sh is not None and 6 <= hh[0]["shards"] <= 8, hh[:1])
            check("POWER ON: orange ball(s) still in flight when the brick breaks (mid-flight captured)",
                  sh_now is not None and (sh_now["flying"] > 0 or sh_now["queue"] > 0 or sh_now["landed"] > 0),
                  sh_now and (sh_now["flying"], sh_now["queue"], sh_now["landed"]))
            check("POWER ON turn 2: every hit record of the volley has dmg 2 and never drops HP below 0",
                  sh is not None and all(x["dmg"] == 2 for x in sh["hits"]) and all(x["after"] >= 0 for x in sh["hits"]), sh and sh["hits"][:3])
            e_p2 = end_volley(mp, 3)
            check("POWER ON turn 2 ends → score 3, SPEED still 1×", e_p2 is not None and e_p2["score"] == 3 and e_p2["speed"] == 1)

        mp.reload(wait_until="networkidle")
        mp.wait_for_timeout(300)
        rp = mp.evaluate("window.__swipe.state()")
        px = canvas_pixel(mp, rp["launcherX"], Ly)
        check("reload keeps POWER ON (state, 공×2 label, orange ball pixel, run score 3)",
              rp["power"] is True and rp["score"] == 3 and mp.locator("#powerBtn").inner_text().strip() == "공×2"
              and rp["ballColor"] == "#ff7043" and px == [255, 112, 67], (rp["power"], rp["score"], px))

        mp.locator("#powerBtn").click()
        mp.wait_for_timeout(140)
        off = mp.evaluate("window.__swipe.state()")
        px = canvas_pixel(mp, off["launcherX"], Ly)
        check("POWER toggle OFF: label PWR, blue ball pixel back, localStorage power false",
              off["power"] is False and mp.locator("#powerBtn").inner_text().strip() == "PWR" and off["ballColor"] == "#5aa9ff"
              and px == [90, 169, 255] and mp.evaluate("JSON.parse(localStorage.getItem('yjun_swipe_basic_v1')).power") is False,
              (off["power"], px))

        # ================================================================ 7d. mute toggle 🔇/🔊 persisted
        print("\n== 7d. 🔊/🔇 mute toggle persisted")
        check("mute button starts 🔊 (unmuted)", mp.locator("#muteBtn").inner_text().strip() == "🔊")
        mp.locator("#muteBtn").click()
        mp.wait_for_timeout(90)
        check("mute ON → 🔇, state.muted true, aria-pressed true, localStorage muted true",
              mp.locator("#muteBtn").inner_text().strip() == "🔇" and mp.evaluate("window.__swipe.state().muted") is True
              and mp.locator("#muteBtn").get_attribute("aria-pressed") == "true"
              and mp.evaluate("JSON.parse(localStorage.getItem('yjun_swipe_basic_v1')).muted") is True)
        mp.reload(wait_until="networkidle")
        mp.wait_for_timeout(300)
        check("reload keeps mute ON (🔇, muted true)",
              mp.locator("#muteBtn").inner_text().strip() == "🔇" and mp.evaluate("window.__swipe.state().muted") is True)
        mp.locator("#muteBtn").click()
        mp.wait_for_timeout(90)
        check("mute OFF again → 🔊, muted false, localStorage muted false",
              mp.locator("#muteBtn").inner_text().strip() == "🔊" and mp.evaluate("window.__swipe.state().muted") is False
              and mp.evaluate("JSON.parse(localStorage.getItem('yjun_swipe_basic_v1')).muted") is False)

        # ================================================================ 8. multi-turn → GAME OVER (3× speed, POWER OFF)
        print("\n== 8. Multi-turn play to GAME OVER (3× speed)")
        mp.locator("#restartBtn").click()
        mp.wait_for_timeout(180)
        box = mp.locator("#game").bounding_box()
        check("set SPEED 3× for the long run", set_speed(mp, 3) and mp.evaluate("window.__swipe.state().power") is False)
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
            mp.screenshot(path=str(shots / "swipe-up-07-gameover.png"))
            check("game over cleared the saved run but kept best (and toggles)",
                  mp.evaluate("(() => { const o = JSON.parse(localStorage.getItem('yjun_swipe_basic_v1')||'{}'); return !o.run && o.best >= %d && o.speed === 3 && o.power === false && o.muted === false; })()" % over["best"]))
            mp.locator("#againBtn").click()
            mp.wait_for_timeout(150)
            ag = mp.evaluate("window.__swipe.state()")
            check("다시 하기 starts a clean run (score 1, x1, overlay hidden, best kept, SPEED 3× kept)",
                  ag["phase"] == "aim" and ag["score"] == 1 and ag["balls"] == 1 and not ag["overlay"] and ag["best"] >= over["score"] and ag["speed"] == 3,
                  (ag["phase"], ag["score"], ag["balls"], ag["best"], ag["speed"]))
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
        dl = dp.evaluate("""(() => { const a = document.getElementById('app').getBoundingClientRect(); const f = document.getElementById('field').getBoundingClientRect();
          const bs = [...document.querySelectorAll('#hud button')].map(b => b.getBoundingClientRect());
          return {appW:a.width, appLeft:a.left, appRight:a.right, fTop:f.top, fH:f.height, fW:f.width, nBtns:bs.length, lastRight:bs.length?bs[bs.length-1].right:0, firstLeft:bs.length?bs[0].left:0}; })()""")
        check("desktop: app capped at 480px centered, field = 480 wide × 9 rows",
              dl["appW"] <= 480.5 and abs((dl["appLeft"] + dl["appRight"]) / 2 - 640) < 1.5 and abs(dl["fW"] - dl["appW"]) < 1 and dl["fH"] > 400,
              dl)
        check("desktop: 4 HUD buttons fit inside the 480px app column",
              dl["nBtns"] == 4 and dl["firstLeft"] >= dl["appLeft"] and dl["lastRight"] <= dl["appRight"], dl)
        if args.desktop_shot:
            dp.screenshot(path=args.desktop_shot)
        else:
            dp.screenshot(path=str(shots / "swipe-up-08-desktop.png"))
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
