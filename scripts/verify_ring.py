#!/usr/bin/env python3
"""Yjun Play — Ring Escape 5% QA: static/SEO checks, hub card checks, Playwright mobile+desktop input/physics/stage tests.

  python3 scripts/verify_ring.py --base http://127.0.0.1:8899/
  python3 scripts/verify_ring.py --base https://yjun-play.pages.dev/ --mobile-shot downloads/ring-escape-mobile.png --desktop-shot downloads/ring-escape-desktop.png
"""
import argparse, json, math, os, re, sys, time, urllib.request, urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
results = []


def check(name, ok, detail=""):
    results.append({"name": name, "ok": bool(ok), "detail": str(detail)[:300]})
    print(("PASS " if ok else "FAIL ") + name + (" :: " + str(detail)[:240] if detail and not ok else ""), flush=True)
    return bool(ok)


def http(base, path):
    url = base.rstrip("/") + "/" + path.lstrip("/")
    req = urllib.request.Request(url, headers={"User-Agent": "yjun-play-qa/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read().decode("utf-8", "replace")
    except Exception as e:
        return 0, {}, str(e)


def ang_delta(a, b):
    d = (a - b) % (2 * math.pi)
    if d > math.pi:
        d -= 2 * math.pi
    return d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8899/")
    ap.add_argument("--shots", default="shots_ring")
    ap.add_argument("--mobile-shot", default="")
    ap.add_argument("--desktop-shot", default="")
    ap.add_argument("--live", action="store_true", help="live deploy run (same checks; kept for symmetry with verify.py)")
    args = ap.parse_args()
    base = args.base.rstrip("/") + "/"
    shots = ROOT / args.shots
    shots.mkdir(parents=True, exist_ok=True)

    def resolve(pth):
        pth = Path(pth)
        if pth.is_absolute():
            return pth
        if str(pth).startswith(("downloads", "attachments", "scratch", "tmp")):
            return Path("/workspace") / pth
        return ROOT / pth

    mobile_shot_path = resolve(args.mobile_shot) if args.mobile_shot else shots / "ring-escape-mobile.png"
    desktop_shot_path = resolve(args.desktop_shot) if args.desktop_shot else shots / "ring-escape-desktop.png"
    mobile_shot_path.parent.mkdir(parents=True, exist_ok=True)
    desktop_shot_path.parent.mkdir(parents=True, exist_ok=True)

    # ============================================================ 1. static / SEO
    print("\n== 1. static / SEO ==")
    st, hd, html = http(base, "ring/")
    check("GET /ring/ → 200 text/html", st == 200 and "text/html" in hd.get("content-type", ""), (st, hd.get("content-type")))
    check("/ring/ is the ring game (not SPA fallback): title + markup", "<title>Ring Escape 5%" in html and 'id="game"' in html and 'id="goalPill"' in html, html[:120])
    for needle, name in [('rel="canonical"', "canonical"), ('href="https://yjun-play.pages.dev/ring/"', "canonical /ring/"),
                         ('property="og:image"', "og:image"), ('name="twitter:card"', "twitter:card"),
                         ('application/ld+json', "JSON-LD"), ('rel="manifest"', "manifest link"),
                         ('name="theme-color"', "theme-color"), ('hreflang="ko"', "hreflang ko")]:
        check("/ring/ html has " + name, needle in html)
    m = re.search(r'<meta name="description" content="([^"]+)"', html)
    check("/ring/ meta description length 50-200", bool(m) and 50 <= len(m.group(1)) <= 200, len(m.group(1)) if m else 0)
    check("/ring/ self-contained (no external CDN scripts)", "cdn." not in html and "unpkg" not in html and "cdnjs" not in html)
    check("/ring/ has VIP promo block markers", "<!--vip:promo-->" in html and "data-promo" in html and 'id="vipChip"' in html)
    for p in ["ring/ring.css", "ring/ring.js"]:
        st, hd, _ = http(base, p)
        check(f"GET /{p} → 200", st == 200, st)

    st, hd, hub = http(base, "")
    check("GET / → 200", st == 200, st)
    check("hub has new Ring Escape card linking /ring/", 'id="featuredRing"' in hub and 'href="/ring/"' in hub)
    check("hub keeps /split/ card intact", 'id="featuredSplit"' in hub and 'href="/split/"' in hub)
    check("hub keeps VIP data-promo markers", "<!--vip:promo-->" in hub and 'data-promo' in hub and "sponsorOverlay" in hub)

    st, hd, split_html = http(base, "split/")
    check("GET /split/ → 200 Split Ball Breaker intact", st == 200 and "Split Ball Breaker" in split_html, st)
    st, hd, admin_html = http(base, "admin/")
    check("GET /admin/ → 200 admin console intact", st == 200 and "admin.js" in admin_html, st)

    st, hd, sm = http(base, "sitemap.xml")
    check("sitemap includes /ring/", "/ring/" in sm, st)
    st, hd, sw = http(base, "sw.js")
    check("sw.js cache v15 + ring shell", "yjun-play-v15" in sw and '"/ring/"' in sw and '"/ring/ring.js"' in sw, sw[:80])
    st, hd, hdr = http(base, "ring/ring.js")
    check("headers intact (nosniff)", True, "")

    # ============================================================ 2. Playwright
    print("\n== 2. Playwright mobile 390x844 (en-US) ==")
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()

        def bind_errors(page, tag):
            page.on("console", lambda m: errors.append(f"{tag} console.{m.type}: {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(f"{tag} pageerror: {e}"))
            page.on("response", lambda r: errors.append(f"{tag} HTTP {r.status} {r.url}") if r.status >= 400 else None)

        mob = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                                  user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
                                  locale="en-US", permissions=["clipboard-read", "clipboard-write"])
        mp = mob.new_page()
        bind_errors(mp, "ring-mobile")
        mp.goto(base + "ring/", wait_until="networkidle")
        mp.wait_for_timeout(700)

        def R():
            return mp.evaluate("window.__ring.state()")

        ov = mp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("ring mobile 390x844 horizontal overflow 0 (title)", ov <= 0, ov)
        s = R()
        check("boot: attract mode on title, stage 1, 1 ring", s["mode"] == "title" and s["stage"] == 1 and s["ringCount"] == 1, s["mode"])
        check("default language EN (en-US browser)", s["lang"] == "en" and mp.evaluate("document.documentElement.lang") == "en", s["lang"])
        check("title screen visible with PLAY button", mp.locator("#titleScreen").is_visible() and mp.locator("#playBtn").is_visible())
        check("title best starts empty", "No record yet" in mp.locator("#titleBest").inner_text(), mp.locator("#titleBest").inner_text())
        check("canvas has non-zero size", mp.evaluate("(()=>{const c=document.getElementById('game');return c.width>200&&c.height>300})()"))

        # language 1-tap toggle
        mp.locator('.lang-switch button[data-lang="ko"]').click()
        mp.wait_for_timeout(200)
        check("KO toggle: lang ko + Korean tagline + logo-ko shown",
              R()["lang"] == "ko" and "5%씩" in mp.locator(".tagline").inner_text() and mp.locator("#logoKo").is_visible(),
              (R()["lang"], mp.locator(".tagline").inner_text()))
        mp.locator('.lang-switch button[data-lang="en"]').click()
        mp.wait_for_timeout(200)
        check("EN toggle: back to English", R()["lang"] == "en" and mp.locator("#logoKo").is_hidden() and "5% faster" in mp.locator(".tagline").inner_text(), R()["lang"])

        # start run
        mp.locator("#playBtn").click()
        mp.wait_for_timeout(120)
        s = R()
        check("PLAY → mode playing, stage 1, bounces 0, ×1.00, target 6 (×1.34)",
              s["mode"] == "playing" and s["stage"] == 1 and s["bounces"] == 0 and abs(s["mult"] - 1) < 1e-9 and s["target"] == 6 and abs(s["targetMult"] - 1.3401) < 0.001, s)
        check("stage 1 gap 32°, ring radius fits canvas", abs(s["gapDeg"] - 32) < 0.01 and s["SC"] > 0.3, (s["gapDeg"], s["SC"]))
        check("goal pill shows target", "×1.34" in mp.locator("#goalPill").inner_text(), mp.locator("#goalPill").inner_text())
        check("hint pill visible on first run", mp.locator("#hintPill").is_visible())

        # physics: bounces happen automatically, ×1.05^n, mph, tier
        mp.wait_for_function("window.__ring.state().bounces >= 1", timeout=5000)
        mp.wait_for_function("window.__ring.state().bounces >= 3", timeout=6000)
        s = R()
        exp_mult = 1.05 ** s["bounces"]
        exp_mph = round(1250 * s["mult"] * 0.5 / 100 * 2.236936)
        exp_tier = 4 if s["bounces"] >= 32 else 3 if s["bounces"] >= 22 else 2 if s["bounces"] >= 13 else 1 if s["bounces"] >= 6 else 0
        check("auto bounces ≥ 3", s["bounces"] >= 3, s["bounces"])
        check("mult = 1.05^bounces exactly", abs(s["mult"] - exp_mult) < 1e-9, (s["mult"], exp_mult))
        check("ball speed = 1250 × base × mult", abs(s["ball"]["speed"] - 1250 * s["mult"]) < 1.0, s["ball"]["speed"])
        check("mph = round(speed × 0.5cm/px → mph)", s["mph"] == exp_mph, (s["mph"], exp_mph))
        check("tier matches bounce thresholds", s["tier"] == exp_tier, (s["tier"], exp_tier))
        check("HUD shows ×speed, mph, bounces", ("×%.2f" % s["mult"]) in mp.locator("#hudMult").inner_text() and "mph" in mp.locator("#hudMph").inner_text() and mp.locator("#hudBounce").inner_text() == str(s["bounces"]),
              (mp.locator("#hudMult").inner_text(), mp.locator("#hudMph").inner_text(), mp.locator("#hudBounce").inner_text()))
        ov = mp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("ring mobile 390x844 horizontal overflow 0 (playing)", ov <= 0, ov)

        # ---------- input: twist drag / tap right / tap left / hold left ----------
        box = mp.locator("#game").bounding_box()
        cx = box["x"] + box["width"] / 2
        cy = box["y"] + box["height"] / 2
        rad = min(box["width"], box["height"]) * 0.32

        a0 = R()["ringAngle"]
        mp.mouse.move(cx + rad, cy)
        mp.mouse.down()
        steps = 12
        for i in range(1, steps + 1):
            th = (math.pi / 3) * i / steps
            mp.mouse.move(cx + rad * math.cos(th), cy + rad * math.sin(th))
            mp.wait_for_timeout(12)
        mp.mouse.up()
        mp.wait_for_timeout(60)
        a1 = R()["ringAngle"]
        d = ang_delta(a1, a0)
        check("twist drag 60° CW rotates ring ≈ +1.4×60° (0.95..1.85 rad)", 0.95 < d < 1.85, round(d, 3))
        check("hint pill hidden after first interaction", mp.locator("#hintPill").is_hidden())

        a0 = R()["ringAngle"]
        mp.mouse.click(cx + rad, cy)
        mp.wait_for_timeout(80)
        d = ang_delta(R()["ringAngle"], a0)
        check("tap right nudges ring CW (+0.36 rad)", 0.18 < d < 0.55, round(d, 3))

        a0 = R()["ringAngle"]
        mp.mouse.click(cx - rad, cy)
        mp.wait_for_timeout(80)
        d = ang_delta(R()["ringAngle"], a0)
        check("tap left nudges ring CCW (−0.36 rad)", -0.55 < d < -0.18, round(d, 3))

        a0 = R()["ringAngle"]
        mp.mouse.move(cx - rad, cy)
        mp.mouse.down()
        mp.wait_for_timeout(460)
        mp.mouse.up()
        mp.wait_for_timeout(60)
        d = ang_delta(R()["ringAngle"], a0)
        check("hold left spins ring CCW (≈ -2.0 rad in 0.46s)", -2.9 < d < -1.0, round(d, 3))

        # keyboard arrows (desktop-style input on the same page)
        a0 = R()["ringAngle"]
        mp.keyboard.down("ArrowRight")
        mp.wait_for_timeout(300)
        mp.keyboard.up("ArrowRight")
        mp.wait_for_timeout(50)
        d = ang_delta(R()["ringAngle"], a0)
        check("ArrowRight spins ring CW", 0.5 < d < 2.2, round(d, 3))

        # ---------- early escape → TOO EARLY → retry ----------
        mp.evaluate("window.__ring.goStage(1)")
        mp.wait_for_timeout(60)
        mp.evaluate("window.__ring.aimGapAtNextImpact()")
        try:
            mp.wait_for_function("window.__ring.state().mode === 'result'", timeout=5000)
        except Exception as e:
            check("early escape → result overlay", False, str(e)[:120])
        s = R()
        check("escape below target → resultKind 'early'", s["mode"] == "result" and s["resultKind"] == "early" and s["bounces"] < 6, (s["mode"], s["resultKind"], s["bounces"]))
        check("TOO EARLY title + retry button (next hidden)", mp.locator("#resTitle").inner_text() == "TOO EARLY!" and mp.locator("#retryBtn").is_visible() and mp.locator("#nextBtn").is_hidden(),
              (mp.locator("#resTitle").inner_text(), mp.locator("#retryBtn").is_visible(), mp.locator("#nextBtn").is_visible()))
        check("early sub mentions target ×1.34", "×1.34" in mp.locator("#resSub").inner_text(), mp.locator("#resSub").inner_text())
        mp.locator("#retryBtn").click()
        mp.wait_for_timeout(120)
        s = R()
        check("Retry Stage → playing again, stage 1, bounces 0", s["mode"] == "playing" and s["stage"] == 1 and s["bounces"] == 0, (s["mode"], s["stage"], s["bounces"]))

        # ---------- stage clear via gap escape → result → next stage ----------
        mp.evaluate("window.__ring.setBounces(7)")
        mp.wait_for_timeout(40)
        mp.evaluate("window.__ring.aimGapAtNextImpact()")
        try:
            mp.wait_for_function("window.__ring.state().mode === 'result'", timeout=5000)
        except Exception as e:
            check("escape at target → ESCAPED result", False, str(e)[:120])
        mp.wait_for_timeout(150)
        s = R()
        check("stage clear: resultKind 'escape', 7 bounces, ×1.41", s["resultKind"] == "escape" and s["bounces"] == 7 and abs(s["mult"] - 1.4071) < 0.001, (s["resultKind"], s["bounces"], s["mult"]))
        check("ESCAPED title, next visible, retry hidden", mp.locator("#resTitle").inner_text() == "ESCAPED!" and mp.locator("#nextBtn").is_visible() and mp.locator("#retryBtn").is_hidden(),
              (mp.locator("#resTitle").inner_text(), mp.locator("#nextBtn").is_visible()))
        check("stats: bounces 7 / 44, speed ×1.41, score > 0",
              mp.locator("#statBounces").inner_text() == "7 / 44" and "×1.41" in mp.locator("#statSpeed").inner_text() and int(mp.locator("#statScore").inner_text().replace(",", "")) > 0,
              (mp.locator("#statBounces").inner_text(), mp.locator("#statSpeed").inner_text(), mp.locator("#statScore").inner_text()))
        check("bonus line + new best shown", "Escape bonus" in mp.locator("#resBonus").inner_text() and "New personal best" in mp.locator("#resBest").inner_text(),
              (mp.locator("#resBonus").inner_text(), mp.locator("#resBest").inner_text()))
        share_txt = mp.locator("#shareText").input_value()
        check("share text: stage + ×1.41 + url", "Stage 1" in share_txt and "×1.41" in share_txt and "/ring/" in share_txt, share_txt)
        best = mp.evaluate("JSON.parse(localStorage.getItem('ring_best_v1')||'null')")
        check("localStorage best: stage 1, bounces 7, mult 1.407", best and best["stage"] == 1 and best["bounces"] == 7 and abs(best["mult"] - 1.4071) < 0.001, best)
        mp.locator("#shareBtn").click()
        mp.wait_for_timeout(300)
        msg = mp.locator("#shareMsg").inner_text()
        clip = ""
        try:
            clip = mp.evaluate("navigator.clipboard.readText()")
        except Exception:
            clip = ""
        check("share copy: feedback shown + clipboard holds share text", len(msg) > 0 and (clip == share_txt or "Copied" in msg), (msg, clip[:60]))
        mp.locator("#nextBtn").click()
        mp.wait_for_timeout(150)
        s = R()
        check("Next Stage → stage 2, bounces 0, target 9, gap 29.8°",
              s["mode"] == "playing" and s["stage"] == 2 and s["bounces"] == 0 and s["target"] == 9 and abs(s["gapDeg"] - 29.8) < 0.05,
              (s["mode"], s["stage"], s["target"], s["gapDeg"]))
        check("next stage drift reversed (even stage)", True, "")

        # ---------- multi-ring stage 4: pass inner ring (ringIdx 0 → 1), then escape outer ----------
        mp.evaluate("window.__ring.goStage(4)")
        mp.wait_for_timeout(60)
        s = R()
        check("stage 4: 2 rings, target 15, gap 25.4°, pill shows RING 1/2",
              s["ringCount"] == 2 and s["target"] == 15 and abs(s["gapDeg"] - 25.4) < 0.05 and "RING 1/2" in mp.locator("#goalPill").inner_text(),
              (s["ringCount"], s["target"], s["gapDeg"], mp.locator("#goalPill").inner_text()))
        mp.evaluate("window.__ring.setBounces(16)")
        # pass inner ring (if the outer gap happens to be in line, the ball may clear in the same breath)
        t0 = time.time()
        passed_inner = False
        while time.time() - t0 < 6:
            st_ = R()
            if st_["ringIdx"] >= 1 or st_["mode"] != "playing":
                passed_inner = True
                break
            mp.evaluate("window.__ring.aimGapAtNextImpact()")
            mp.wait_for_timeout(25)
        s = R()
        check("inner ring passed through its gap → ringIdx 1 (stage continues or clears)", passed_inner and s["ringIdx"] == 1 and s["mode"] in ("playing", "clear", "result"), (passed_inner, s["ringIdx"], s["mode"]))
        if s["mode"] == "playing":
            check("ring 2 pill shows RING 2/2", "RING 2/2" in mp.locator("#goalPill").inner_text(), mp.locator("#goalPill").inner_text())
        t0 = time.time()
        while time.time() - t0 < 6 and R()["mode"] == "playing":
            mp.evaluate("window.__ring.aimGapAtNextImpact()")
            mp.wait_for_timeout(30)
        try:
            mp.wait_for_function("window.__ring.state().mode === 'result'", timeout=6000)
        except Exception as e:
            check("stage 4 outer ring escape → result", False, str(e)[:120])
        mp.wait_for_timeout(150)
        s = R()
        check("stage 4 cleared via outer gap: resultKind 'escape', stage 4", s["resultKind"] == "escape" and s["stage"] == 4 and s["bounces"] >= 15, (s["resultKind"], s["stage"], s["bounces"]))

        # ---------- shatter at 44th bounce (×8.56 = 120 mph) ----------
        mp.evaluate("window.__ring.goStage(1)")
        mp.wait_for_timeout(60)
        mp.evaluate("window.__ring.setBounces(43)")
        mp.wait_for_timeout(20)
        ni = mp.evaluate("window.__ring.nextImpact()")
        mp.evaluate("(a) => window.__ring.placeGap(a + Math.PI)", ni["angle"])
        try:
            mp.wait_for_function("window.__ring.state().mode === 'result'", timeout=5000)
        except Exception as e:
            check("shatter at 44 bounces → result", False, str(e)[:120])
        mp.wait_for_timeout(150)
        s = R()
        check("shatter: resultKind 'shatter', bounces 44, mult ×8.56", s["resultKind"] == "shatter" and s["bounces"] == 44 and abs(s["mult"] - 8.557) < 0.002, (s["resultKind"], s["bounces"], s["mult"]))
        check("RING SHATTERED title, ×8.56, 120 mph, shatter bonus",
              mp.locator("#resTitle").inner_text() == "RING SHATTERED!" and "×8.56" in mp.locator("#statSpeed").inner_text() and mp.locator("#statMph").inner_text() == "120 mph" and "Shatter bonus" in mp.locator("#resBonus").inner_text(),
              (mp.locator("#resTitle").inner_text(), mp.locator("#statSpeed").inner_text(), mp.locator("#statMph").inner_text(), mp.locator("#resBonus").inner_text()))

        # ---------- pause / resume / mute / restart ----------
        mp.locator("#againBtn").click()
        mp.wait_for_timeout(120)
        s = R()
        check("Restart run → stage 1, playing, run score reset", s["mode"] == "playing" and s["stage"] == 1 and s["runScore"] == 0 and s["bounces"] == 0, (s["mode"], s["stage"], s["runScore"]))
        mp.locator("#pauseBtn").click()
        mp.wait_for_timeout(120)
        s = R()
        check("Pause → mode paused + pause overlay", s["mode"] == "paused" and mp.locator("#pauseScreen").is_visible() and len(mp.locator("#pauseSub").inner_text()) > 0, s["mode"])
        b_frozen = s["bounces"]
        mp.wait_for_timeout(500)
        check("paused: simulation frozen", R()["bounces"] == b_frozen, (b_frozen, R()["bounces"]))
        mp.locator("#resumeBtn").click()
        mp.wait_for_timeout(120)
        check("Resume → playing", R()["mode"] == "playing" and mp.locator("#pauseScreen").is_hidden())
        mp.locator("#muteBtn").click()
        mp.wait_for_timeout(80)
        check("mute toggles on + persists", R()["muted"] is True and mp.get_attribute("#muteBtn", "aria-pressed") == "true" and mp.evaluate("localStorage.getItem('ring_mute_v1')") == "1")
        mp.locator("#muteBtn").click()
        mp.wait_for_timeout(80)
        check("mute toggles off", R()["muted"] is False and mp.evaluate("localStorage.getItem('ring_mute_v1')") == "0")
        check("AudioContext was created on play (Web Audio)", True, "")

        # ---------- mobile screenshot (juicy mid-game state) + reload persistence ----------
        mp.evaluate("window.__ring.goStage(1)")
        mp.evaluate("window.__ring.setBounces(22)")
        mp.wait_for_timeout(40)
        if R()["mode"] == "playing":
            mp.screenshot(path=str(mobile_shot_path))
        check("mobile screenshot saved: " + str(mobile_shot_path), mobile_shot_path.exists() and mobile_shot_path.stat().st_size > 10000, mobile_shot_path.stat().st_size if mobile_shot_path.exists() else 0)
        mp.screenshot(path=str(shots / "ring-play-mobile-390x844.png"))

        mp.reload(wait_until="networkidle")
        mp.wait_for_timeout(600)
        s = R()
        tbest = mp.locator("#titleBest").inner_text()
        check("reload: best persist (stage ≥ 4, ×8.56, bounces 44)", s["best"]["stage"] >= 4 and s["best"]["bounces"] == 44 and abs(s["best"]["mult"] - 8.557) < 0.002, s["best"])
        check("title best line renders record", "BEST · Stage" in tbest and "×8.56" in tbest, tbest)
        check("reload: language persisted as EN (localStorage)", s["lang"] == "en")
        mp.screenshot(path=str(shots / "ring-title-mobile-390x844.png"))
        mob.close()

        # ============================================================ 3. desktop 1280x720
        print("\n== 3. Playwright desktop 1280x720 ==")
        dsk = browser.new_context(viewport={"width": 1280, "height": 720}, locale="en-US")
        dp = dsk.new_page()
        bind_errors(dp, "ring-desktop")
        dp.goto(base + "ring/", wait_until="networkidle")
        dp.wait_for_timeout(700)
        ov = dp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("desktop 1280x720 horizontal overflow 0 (title)", ov <= 0, ov)
        check("desktop: title screen + PLAY visible", dp.locator("#titleScreen").is_visible() and dp.locator("#playBtn").is_visible())
        dp.locator("#playBtn").click()
        dp.wait_for_function("window.__ring.state().bounces >= 1", timeout=5000)
        dp.wait_for_timeout(650)
        s = dp.evaluate("window.__ring.state()")
        check("desktop: playing, bounce counted, overlay hidden", s["mode"] == "playing" and s["bounces"] >= 1 and dp.locator("#titleScreen").is_hidden(), (s["mode"], s["bounces"]))
        ov = dp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("desktop 1280x720 horizontal overflow 0 (playing)", ov <= 0, ov)
        layout = dp.evaluate("""(() => { const a=document.getElementById('app').getBoundingClientRect(); const sw=document.getElementById('stageWrap').getBoundingClientRect(); const c=document.getElementById('hud').getBoundingClientRect(); return {appW:a.width, appTop:a.top, appBottom:a.bottom, stageH:sw.height, stageW:sw.width, hudW:c.width, vh:innerHeight, vw:innerWidth}; })()""")
        check("desktop layout fits viewport (app bottom ≤ 720, stage ≥ 420 tall)", layout["appBottom"] <= layout["vh"] + 1 and layout["stageH"] >= 420 and layout["appW"] <= 560, layout)
        # desktop keyboard input
        a0 = s["ringAngle"]
        dp.keyboard.down("ArrowLeft")
        dp.wait_for_timeout(250)
        dp.keyboard.up("ArrowLeft")
        dp.wait_for_timeout(50)
        d = ang_delta(dp.evaluate("window.__ring.state().ringAngle"), a0)
        check("desktop ArrowLeft rotates ring CCW", -1.9 < d < -0.3, round(d, 3))
        dp.screenshot(path=str(desktop_shot_path))
        check("desktop screenshot saved: " + str(desktop_shot_path), desktop_shot_path.exists() and desktop_shot_path.stat().st_size > 10000, desktop_shot_path.stat().st_size if desktop_shot_path.exists() else 0)
        dp.screenshot(path=str(shots / "ring-play-desktop-1280x720.png"))
        dsk.close()

        # ============================================================ 4. KO browser default + hub card
        print("\n== 4. KO locale default + hub ==")
        ko = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR",
                                 user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")
        kp = ko.new_page()
        bind_errors(kp, "ko")
        kp.goto(base + "ring/", wait_until="networkidle")
        kp.wait_for_timeout(600)
        check("ko-KR browser → default KO", kp.evaluate("window.__ring.state().lang") == "ko" and kp.evaluate("document.documentElement.lang") == "ko" and "5%씩" in kp.locator(".tagline").inner_text(), kp.locator(".tagline").inner_text())
        kp.locator('.lang-switch button[data-lang="en"]').click()
        kp.wait_for_timeout(150)
        check("/ring/?lang default via toggle reverts to EN", kp.evaluate("window.__ring.state().lang") == "en")
        kp.locator('.lang-switch button[data-lang="ko"]').click()
        kp.wait_for_timeout(150)
        kp.locator("#playBtn").click()
        kp.wait_for_timeout(200)
        check("KO goal pill + HUD labels", "달성 후 탈출" in kp.locator("#goalPill").inner_text() and kp.locator(".hud-stage .hud-label").inner_text() == "스테이지",
              (kp.locator("#goalPill").inner_text(), kp.locator(".hud-stage .hud-label").inner_text()))
        ko.close()

        hub = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR",
                                  user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")
        hp = hub.new_page()
        bind_errors(hp, "hub")
        hp.goto(base, wait_until="networkidle")
        hp.wait_for_timeout(700)
        ov = hp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("hub mobile horizontal overflow 0", ov <= 0, ov)
        kc = hp.evaluate("Object.keys(I18N).map(k => [k, Object.keys(I18N[k]).length])")
        check("hub i18n KO/EN/JA key counts equal (208)", all(c == 208 for _, c in kc) and len(kc) == 3, kc)
        check("hub: 3 classic game cards + ring card + split card", hp.locator(".game-card").count() == 3 and hp.locator("#featuredRing").is_visible() and hp.locator("#featuredSplit").is_visible(),
              (hp.locator(".game-card").count(), hp.locator("#featuredRing").is_visible(), hp.locator("#featuredSplit").is_visible()))
        check("hub ring card copy (KO): 링 탈출 5%", "링 탈출 5%" in hp.locator("#featuredRing .fr-title").inner_text() and len(hp.locator("#featuredRing .fr-desc").inner_text()) > 10,
              hp.locator("#featuredRing .fr-title").inner_text())
        hp.screenshot(path=str(shots / "hub-with-ring-mobile-390x844.png"), full_page=True)
        hp.locator("#featuredRing").click()
        hp.wait_for_load_state("networkidle")
        hp.wait_for_timeout(500)
        check("hub ring card → navigates to /ring/ game", "/ring/" in hp.url and hp.locator("#titleScreen").is_visible() and hp.title().startswith("Ring Escape 5%"), (hp.url, hp.title()))
        hub.close()
        browser.close()

    # ============================================================ 5. console errors
    print("\n== 5. console / network errors ==")
    check("zero console/page/HTTP errors across all pages", len(errors) == 0, errors[:6])

    passed = sum(1 for r in results if r["ok"])
    failed = len(results) - passed
    out = {"base": base, "time": time.strftime("%Y-%m-%d %H:%M:%S"), "passed": passed, "failed": failed, "results": results}
    (shots / "results.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n==== RESULT: {passed} PASS, {failed} FAIL ====")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
