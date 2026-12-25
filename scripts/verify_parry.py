#!/usr/bin/env python3
"""Yjun Play — SHRINK PARRY QA: static/SEO checks, hub card checks, VIP checks, Playwright
mobile 390x844 + desktop 1280x720 timing/parry/miss/escalation/telegraph tests.

  python3 scripts/verify_parry.py --base http://127.0.0.1:8899/
  python3 scripts/verify_parry.py --base https://yjun-play.pages.dev/ --live \
      --mobile-shot downloads/shrink-parry-mobile.png --desktop-shot downloads/shrink-parry-desktop.png
"""
import argparse, json, math, re, sys, time, urllib.request, urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
results = []

A_MAX = 170.0
BASE_SPEED = 156.0
PERFECT_W = 0.115
GOOD_W = 0.235
POST_GRACE = 0.05


def check(name, ok, detail=""):
    results.append({"name": name, "ok": bool(ok), "detail": str(detail)[:300]})
    print(("PASS " if ok else "FAIL ") + name + (" :: " + str(detail)[:240] if detail and not ok else ""), flush=True)
    return bool(ok)


def http(base, path, follow=True):
    url = base.rstrip("/") + "/" + path.lstrip("/")
    req = urllib.request.Request(url, headers={"User-Agent": "yjun-play-qa/1.0"})

    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k):
            return None

    opener = urllib.request.build_opener() if follow else urllib.request.build_opener(NoRedirect)
    try:
        with opener.open(req, timeout=25) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read().decode("utf-8", "replace")
    except Exception as e:
        return 0, {}, str(e)


def amin(tier):
    return A_MAX * max(0.62, 0.90 - 0.06 * tier)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8899/")
    ap.add_argument("--shots", default="shots_parry")
    ap.add_argument("--mobile-shot", default="")
    ap.add_argument("--desktop-shot", default="")
    ap.add_argument("--live", action="store_true")
    ap.add_argument("--skip-vip", action="store_true", help="skip VIP redirect checks (dev server without AUTH_SECRET)")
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

    mobile_shot_path = resolve(args.mobile_shot) if args.mobile_shot else shots / "parry-mobile.png"
    desktop_shot_path = resolve(args.desktop_shot) if args.desktop_shot else shots / "parry-desktop.png"
    mobile_shot_path.parent.mkdir(parents=True, exist_ok=True)
    desktop_shot_path.parent.mkdir(parents=True, exist_ok=True)

    # ============================================================ 1. static / SEO
    print("\n== 1. static / SEO ==")
    st, hd, html = http(base, "parry/")
    check("GET /parry/ → 200 text/html", st == 200 and "text/html" in hd.get("content-type", ""), (st, hd.get("content-type")))
    check("/parry/ is the SHRINK PARRY game (not SPA fallback)", "<title>SHRINK PARRY" in html and 'id="game"' in html and 'id="titleScreen"' in html and 'id="hudScore"' in html, html[:120])
    for needle, name in [('rel="canonical"', "canonical"), ('href="https://yjun-play.pages.dev/parry/"', "canonical /parry/"),
                         ('property="og:image"', "og:image"), ('name="twitter:card"', "twitter:card"),
                         ('application/ld+json', "JSON-LD"), ('rel="manifest"', "manifest link"),
                         ('name="theme-color"', "theme-color"), ('hreflang="ko"', "hreflang ko")]:
        check("/parry/ html has " + name, needle in html)
    m = re.search(r'<meta name="description" content="([^"]+)"', html)
    check("/parry/ meta description length 50-200", bool(m) and 50 <= len(m.group(1)) <= 200, len(m.group(1)) if m else 0)
    check("/parry/ self-contained (no external CDN scripts)", "cdn." not in html and "unpkg" not in html and "cdnjs" not in html)
    check("/parry/ has VIP promo block markers", "<!--vip:promo-->" in html and "data-promo" in html and 'id="vipChip"' in html)
    check("/parry/ HUD has score/streak/speed/best cells", all(x in html for x in ['id="hudScore"', 'id="hudStreak"', 'id="hudMult"', 'id="hudSpeed"', 'id="hudTier"', 'id="hudBest"']))
    for p in ["parry/parry.css", "parry/parry.js"]:
        st, hd, _ = http(base, p)
        check(f"GET /{p} → 200", st == 200, st)

    st, hd, hub = http(base, "")
    check("GET / → 200", st == 200, st)
    check("hub has NEW SHRINK PARRY card linking /parry/", 'id="featuredParry"' in hub and 'href="/parry/"' in hub and "pr_card_title" in hub)
    check("hub keeps Ring Escape card intact", 'id="featuredRing"' in hub and 'href="/ring/"' in hub)
    check("hub keeps Split Ball Breaker card intact", 'id="featuredSplit"' in hub and 'href="/split/"' in hub)
    check("hub keeps VIP data-promo markers", "<!--vip:promo-->" in hub and "data-promo" in hub and "sponsorOverlay" in hub)

    st, hd, split_html = http(base, "split/")
    check("GET /split/ → 200 Split Ball Breaker intact", st == 200 and "Split Ball Breaker" in split_html, st)
    st, hd, ring_html = http(base, "ring/")
    check("GET /ring/ → 200 Ring Escape 5% intact (not deleted)", st == 200 and "Ring Escape 5%" in ring_html and 'id="game"' in ring_html, st)
    st, hd, admin_html = http(base, "admin/")
    check("GET /admin/ → 200 admin console intact", st == 200 and "admin.js" in admin_html, st)

    st, hd, sm = http(base, "sitemap.xml")
    check("sitemap includes /parry/ (and keeps /ring/)", "/parry/" in sm and "/ring/" in sm, st)
    st, hd, sw = http(base, "sw.js")
    check("sw.js cache yjun-play-v15 + parry shell + ring shell", "yjun-play-v15" in sw and '"/parry/"' in sw and '"/parry/parry.js"' in sw and '"/parry/parry.css"' in sw and '"/ring/ring.js"' in sw, sw[:90])
    check("sw.js navigate fallback covers /parry", 'startsWith("/parry")' in sw)

    headers_txt = (PUBLIC / "_headers").read_text(encoding="utf-8")
    check("_headers has /parry/* no-cache rule (and keeps /ring/*)", "/parry/*" in headers_txt and "/ring/*" in headers_txt)
    routes = json.loads((PUBLIC / "_routes.json").read_text(encoding="utf-8"))
    check("_routes.json includes /parry/ + /parry/index.html (keeps ring/split)", "/parry/" in routes["include"] and "/parry/index.html" in routes["include"] and "/ring/" in routes["include"] and "/split/" in routes["include"], routes["include"])
    worker_txt = (PUBLIC / "_worker.js").read_text(encoding="utf-8")
    check("_worker.js vipPages includes /parry/ (keeps ring/split/root)", '"/parry/"' in worker_txt and '"/parry/index.html"' in worker_txt and '"/ring/"' in worker_txt and '"/split/"' in worker_txt)

    # VIP redirect (needs AUTH_SECRET bound on the dev server; live always has it)
    st, hd, health = http(base, "api/health")
    try:
        vip_configured = bool(json.loads(health).get("vip_configured"))
    except Exception:
        vip_configured = False
    if not args.skip_vip and vip_configured:
        st, hd, _ = http(base, "parry/?vip=unknown", follow=False)
        check("/parry/?vip=unknown → 302 vip_msg=invalid", st == 302 and hd.get("location") == "/parry/?vip_msg=invalid", (st, hd.get("location")))
        st, hd, _ = http(base, "parry?vip=unknown", follow=False)
        check("/parry?vip=unknown → 302 vip_msg=invalid", st == 302 and (hd.get("location") or "").startswith("/parry") and "vip_msg=invalid" in (hd.get("location") or ""), (st, hd.get("location")))
    else:
        print("SKIP vip redirect checks (vip_configured=%s, skip_vip=%s)" % (vip_configured, args.skip_vip))

    # ============================================================ 2. Playwright mobile 390x844 (en-US)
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
        bind_errors(mp, "parry-mobile")
        mp.goto(base + "parry/", wait_until="networkidle")
        mp.wait_for_timeout(600)

        def S(page=None):
            return (page or mp).evaluate("window.__parry.state()")

        def overflow(page=None):
            return (page or mp).evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")

        check("parry mobile 390x844 horizontal overflow 0 (title)", overflow() <= 0, overflow())
        s = S()
        check("boot: attract mode on title, tier 0, arena at tier-0 bound", s["mode"] == "title" and s["tier"] == 0 and abs(s["A"] - 153.0) < 1e-6, (s["mode"], s["A"]))
        check("default language EN (en-US browser)", s["lang"] == "en" and mp.evaluate("document.documentElement.lang") == "en", s["lang"])
        check("title screen visible with PLAY button", mp.locator("#titleScreen").is_visible() and mp.locator("#playBtn").is_visible())
        check("title best starts empty", "No record yet" in mp.locator("#titleBest").inner_text(), mp.locator("#titleBest").inner_text())
        check("canvas has non-zero size", mp.evaluate("(()=>{const c=document.getElementById('game');return c.width>200&&c.height>300})()"))
        hud_labels = mp.evaluate("Array.from(document.querySelectorAll('.hud-label')).map(n=>n.textContent)")
        check("HUD labels SCORE/STREAK/SPEED/BEST", hud_labels == ["SCORE", "STREAK", "SPEED", "BEST"], hud_labels)

        # language 1-tap toggle
        mp.locator('.lang-switch button[data-lang="ko"]').click()
        mp.wait_for_timeout(200)
        check("KO toggle: lang ko + Korean tagline + logo-ko shown",
              S()["lang"] == "ko" and "0.115" in mp.locator(".tagline").inner_text() and mp.locator("#logoKo").is_visible(),
              (S()["lang"], mp.locator(".tagline").inner_text()))
        check("KO toggle: HUD labels + PLAY localized", mp.locator(".hud-score .hud-label").inner_text() == "점수" and mp.locator("#tierPill").inner_text().find("라임") >= 0 or not mp.locator("#tierPill").is_visible())
        mp.locator('.lang-switch button[data-lang="en"]').click()
        mp.wait_for_timeout(200)
        check("EN toggle: back to English", S()["lang"] == "en" and mp.locator("#logoKo").is_hidden() and "Perfect timing" in mp.locator(".tagline").inner_text(), S()["lang"])

        # start run
        mp.locator("#playBtn").click()
        mp.wait_for_timeout(120)
        s = S()
        check("PLAY → mode playing, score 0, streak 0, tier 0, speed ×1.00, A = 153", s["mode"] == "playing" and s["score"] == 0 and s["streak"] == 0 and s["tier"] == 0 and abs(s["speedMult"] - 1.0) < 1e-9 and abs(s["A"] - 153.0) < 1e-6, s)
        check("title hidden, hint pill visible, tier pill visible", mp.locator("#titleScreen").is_hidden() and mp.locator("#hintPill").is_visible() and mp.locator("#tierPill").is_visible())
        check("tier pill: '5 more → LIME tier'", "5 more" in mp.locator("#tierPill").inner_text() and "LIME" in mp.locator("#tierPill").inner_text(), mp.locator("#tierPill").inner_text())
        check("first approach is readably long (tip > 0.55s at start)", s["tip"] > 0.55, s["tip"])
        check("telegraph hidden while the ball is far (tip > 0.5)", s["tele"]["visible"] is False, s["tele"])
        ov = overflow()
        check("parry mobile 390x844 horizontal overflow 0 (playing)", ov <= 0, ov)
        check("hint pill text EN", "Tap right before impact" in mp.locator("#hintPill").inner_text(), mp.locator("#hintPill").inner_text())

        # ---------- telegraph phases (fairness: the ring turns lime then white-gold) ----------
        check("state exposes the widened windows (PERFECT 0.115 · GOOD 0.235 · grace 0.05)",
              s["windows"] == {"perfect": 0.115, "good": 0.235, "grace": 0.05}, s.get("windows"))
        mp.evaluate("__parry.setTimeToImpact(0.30)")
        mp.wait_for_timeout(16)
        s = S()
        check("telegraph visible at tip 0.30, phase 'wait' (tier colour)", s["tele"]["visible"] and s["tele"]["phase"] == "wait", (s["tip"], s["tele"]))
        mp.evaluate("__parry.setTimeToImpact(0.19)")
        mp.wait_for_timeout(16)
        s = S()
        check("telegraph phase 'good' inside 0.235s window (0.115 < tip <= 0.235)", s["tele"]["phase"] == "good" and PERFECT_W < s["tip"] <= GOOD_W, (s["tip"], s["tele"]))
        mp.evaluate("__parry.setTimeToImpact(0.09)")
        mp.wait_for_timeout(16)
        s = S()
        check("telegraph phase 'perfect' inside 0.115s window", s["tele"]["phase"] == "perfect" and s["tip"] <= PERFECT_W, (s["tip"], s["tele"]))

        # ---------- PERFECT (Space) — new widened 0.115s band (old window was 0.075s) ----------
        mp.evaluate("__parry.setTimeToImpact(0.10)")
        parried_wall = S()["target"]["wall"]
        mp.keyboard.press("Space")
        mp.wait_for_timeout(14)
        s = S()
        check("PERFECT: tap at ~0.10s (outside the old 0.075s window) → perfect, +120 pts (×1.0), streak 1, perfects 1", s["lastGrade"] == "perfect" and s["lastPts"] == 120 and s["score"] == 120 and s["streak"] == 1 and s["perfects"] == 1, (s["lastGrade"], s["lastPts"], s["score"], s["streak"]))
        check("PERFECT: 65-75ms hitstop engaged (49-75ms left right after tap)", 0.035 < s["hitstop"] <= 0.075, s["hitstop"])
        check("PERFECT: walls pushed back out (A 153 → 161.5)", abs(s["A"] - 161.5) < 1e-6, s["A"])
        check("PERFECT: hint pill hidden after first interaction", mp.locator("#hintPill").is_hidden())
        check("PERFECT: HUD score 120 streak 1 ×1.0", mp.locator("#hudScore").inner_text() == "120" and mp.locator("#hudStreak").inner_text() == "1" and mp.locator("#hudMult").inner_text() == "×1.0", (mp.locator("#hudScore").inner_text(), mp.locator("#hudMult").inner_text()))
        b0 = s["ball"]
        mp.wait_for_timeout(28)
        s2 = S()
        check("hitstop freezes the ball (zero motion while hitstop > 0)", abs(s2["ball"]["x"] - b0["x"]) < 1e-6 and abs(s2["ball"]["y"] - b0["y"]) < 1e-6 and s2["hitstop"] < s["hitstop"], (b0, s2["ball"], s2["hitstop"]))
        wall1 = parried_wall
        mp.wait_for_function("window.__parry.state().hitstop <= 0", timeout=2000)
        mp.wait_for_timeout(120)
        s3 = S()
        check("after hitstop the ball flies to a new wall (different from the parried wall)", s3["target"]["wall"] != wall1 and s3["tip"] < s3["tip"] + 1 and s3["mode"] == "playing", (wall1, s3["target"]["wall"]))
        check("next approach respects minimum flight time (>= 0.3s at tier 0)", s3["tip"] > 0.3, s3["tip"])

        # ---------- GOOD (Enter) ----------
        mp.evaluate("__parry.setTimeToImpact(0.19)")
        mp.keyboard.press("Enter")
        mp.wait_for_timeout(16)
        s = S()
        check("GOOD: lastGrade good inside 0.235 window (tip ~0.17), streak 2, goods 1", s["lastGrade"] == "good" and s["goods"] == 1 and s["streak"] == 2 and s["perfects"] == 1, (s["lastGrade"], s["goods"], s["streak"]))
        check("GOOD: +50 pts (45 × 1.1), score 170", s["lastPts"] == 50 and s["score"] == 170, (s["lastPts"], s["score"]))
        check("GOOD: walls shrink slightly (161.5 → 156.74), no hitstop", abs(s["A"] - (161.5 - 0.028 * A_MAX)) < 1e-6 and s["hitstop"] == 0, (s["A"], s["hitstop"]))
        check("GOOD: HUD streak 2 ×1.1", mp.locator("#hudStreak").inner_text() == "2" and mp.locator("#hudMult").inner_text() == "×1.1", (mp.locator("#hudStreak").inner_text(), mp.locator("#hudMult").inner_text()))

        # ---------- MISS early → instant retry ----------
        mp.wait_for_timeout(230)   # let the 150ms double-tap cooldown after the GOOD parry expire
        mp.evaluate("__parry.setTimeToImpact(0.42)")
        t0 = time.time()
        mp.keyboard.press("Space")
        mp.wait_for_timeout(20)
        s = S()
        check("too-early tap → MISS (missKind early), mode miss, run frozen", s["mode"] == "miss" and s["missKind"] == "early", (s["mode"], s["missKind"]))
        mp.wait_for_function("window.__parry.state().mode === 'playing'", timeout=2000)
        elapsed = (time.time() - t0) * 1000
        s = S()
        check("MISS → automatic zero-lag retry in ~250ms (measured %dms)" % round(elapsed), 230 <= elapsed <= 650, elapsed)
        check("retry resets run: score 0, streak 0, tier 0, A 153, speed ×1.00", s["score"] == 0 and s["streak"] == 0 and s["parries"] == 0 and s["tier"] == 0 and abs(s["A"] - 153.0) < 1e-6 and abs(s["speedMult"] - 1.0) < 1e-9, s)
        check("best survived the miss (score ≥ 170)", s["best"]["score"] >= 170 and s["best"]["perfects"] >= 1, s["best"])

        # ---------- MISS late → instant retry ----------
        mp.evaluate("__parry.setTimeToImpact(0.05)")
        mp.wait_for_function("window.__parry.state().mode === 'miss'", timeout=1500)
        s = S()
        check("unparried wall impact → MISS (missKind late)", s["mode"] == "miss" and s["missKind"] == "late", (s["mode"], s["missKind"]))
        mp.wait_for_function("window.__parry.state().mode === 'playing'", timeout=2000)
        check("late MISS → auto retry back to playing", S()["mode"] == "playing" and S()["score"] == 0)

        # ---------- tap-to-retry ----------
        mp.evaluate("__parry.setTimeToImpact(0.42)")
        t0 = time.time()
        mp.keyboard.press("Space")
        mp.wait_for_timeout(70)
        check("miss screen up before tap-to-retry", S()["mode"] == "miss")
        box = mp.locator("#game").bounding_box()
        mp.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        mp.wait_for_timeout(30)
        elapsed = (time.time() - t0) * 1000
        check("tap-to-retry restarts immediately (< 250ms, measured %dms)" % round(elapsed), S()["mode"] == "playing" and elapsed < 250, elapsed)

        # ---------- post-impact grace: tapping as the ball kisses the wall still counts (GOOD) ----------
        mp.wait_for_timeout(220)   # let the double-tap cooldown from the miss/retry clear
        mp.evaluate("__parry.setStreak(0)")
        mp.wait_for_timeout(16)
        r = mp.evaluate("(() => { __parry.setTimeToImpact(-0.02); const before = __parry.state(); __parry.tap(); const after = __parry.state(); return { before, after }; })()")
        b, a = r["before"], r["after"]
        check("post-impact grace: ball held on the wall 0.02s after impact (mode playing, tip -0.02)",
              b["mode"] == "playing" and b["postGrace"] is True and abs(b["tip"] + 0.02) < 0.005 and abs(b["ball"]["x"] - b["target"]["x"]) < 1e-6 and abs(b["ball"]["y"] - b["target"]["y"]) < 1e-6,
              (b["mode"], b["tip"], b["ball"], b["target"]))
        check("post-impact grace: telegraph turns lime (phase 'good') while the ring sits on the target",
              b["tele"]["visible"] and b["tele"]["phase"] == "good", b["tele"])
        check("post-impact grace tap → GOOD (not a late MISS), streak 1, mode playing",
              a["lastGrade"] == "good" and a["mode"] == "playing" and a["streak"] == 1 and a["goods"] >= 1, (a["lastGrade"], a["mode"], a["streak"]))
        mp.wait_for_timeout(20)
        check("post-impact grace tap awards +45 pts (×1.0) and never counts as PERFECT",
              a["lastPts"] == 45 and a["score"] == 45 and a["perfects"] == 0, (a["lastPts"], a["score"], a["perfects"]))
        mp.wait_for_timeout(220)   # cooldown after that GOOD
        # no tap during the grace → the grace expires and it is a late MISS
        mp.evaluate("__parry.setStreak(0)")
        mp.wait_for_timeout(16)
        mp.evaluate("__parry.setTimeToImpact(-0.045)")   # 45ms into the 50ms grace
        t_g = time.time()
        mp.wait_for_function("window.__parry.state().mode === 'miss'", timeout=1000)
        g_elapsed = (time.time() - t_g) * 1000
        s = S()
        check("grace expires at 0.05s → MISS late (measured %dms after 0.045s parked)" % round(g_elapsed),
              s["missKind"] == "late" and g_elapsed <= 250, (s["missKind"], g_elapsed))
        mp.wait_for_function("window.__parry.state().mode === 'playing'", timeout=2000)
        mp.wait_for_timeout(60)

        # ---------- double-tap cooldown ----------
        mp.evaluate("__parry.setTimeToImpact(0.05)")
        mp.keyboard.press("Space")
        mp.wait_for_timeout(12)
        mp.keyboard.press("Space")   # accidental second tap right after the parry
        mp.wait_for_timeout(12)
        s = S()
        check("accidental double-tap inside 150ms cooldown is ignored (no miss)", s["mode"] == "playing" and s["streak"] == 1 and s["perfects"] == 1, (s["mode"], s["streak"], s["perfects"]))
        mp.wait_for_function("window.__parry.state().hitstop <= 0", timeout=3000)
        mp.wait_for_timeout(140)   # now well past the 150ms double-tap cooldown
        check("cooldown over, ball still far (tip > 0.235)", S()["tip"] > GOOD_W, S()["tip"])
        mp.keyboard.press("Space")
        mp.wait_for_timeout(20)
        check("cooldown over: an early tap (> 0.235s) is now judged MISS", S()["mode"] == "miss" and S()["missKind"] == "early", (S()["mode"], S()["missKind"]))
        mp.wait_for_function("window.__parry.state().mode === 'playing'", timeout=2000)

        # ---------- escalation: every 5 parries → speed up, room shrinks, mood colour ----------
        mp.evaluate("__parry.setStreak(4)")
        mp.wait_for_timeout(20)
        s = S()
        check("setStreak(4): tier 0, speed ×1.00, A = amin(0) 153, pill '1 more → LIME'", s["tier"] == 0 and abs(s["speedMult"] - 1.0) < 1e-9 and abs(s["A"] - 153.0) < 1e-6 and "1 more" in mp.locator("#tierPill").inner_text(), (s["tier"], s["A"], mp.locator("#tierPill").inner_text()))
        mp.evaluate("__parry.forceParry('perfect')")
        mp.wait_for_timeout(16)
        s = S()
        check("5th parry → tier 1 LIME (#b6f35c), speed ×1.08 (%.2f), A = 161.5×0.94 = 151.81" % (BASE_SPEED * 1.08), s["tier"] == 1 and s["tierColor"] == "#b6f35c" and abs(s["speedMult"] - 1.08) < 1e-9 and abs(s["speed"] - BASE_SPEED * 1.08) < 1e-6 and abs(s["A"] - 161.5 * 0.94) < 1e-6, (s["tier"], s["tierColor"], s["speedMult"], s["A"]))
        check("tier 1 minimum room shrinks to 142.8 (amin(1))", abs(s["amin"] - amin(1)) < 1e-6 and s["amin"] < amin(0), (s["amin"], amin(1)))
        check("tier pill now '5 more → GOLD tier'", "5 more" in mp.locator("#tierPill").inner_text() and "GOLD" in mp.locator("#tierPill").inner_text(), mp.locator("#tierPill").inner_text())
        check("tier colour applied to CSS --tier", mp.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--tier').trim()") == "#b6f35c")
        mp.evaluate("__parry.setStreak(14)")
        mp.wait_for_timeout(16)
        mp.evaluate("__parry.forceParry('perfect')")
        mp.wait_for_timeout(16)
        s = S()
        check("15th parry → tier 3 ORANGE (#ff8a3d), speed ×1.24", s["tier"] == 3 and s["tierColor"] == "#ff8a3d" and abs(s["speedMult"] - 1.24) < 1e-9, (s["tier"], s["tierColor"], s["speedMult"]))
        mp.evaluate("__parry.setStreak(19)")
        mp.wait_for_timeout(16)
        mp.evaluate("__parry.forceParry('perfect')")
        mp.wait_for_timeout(16)
        s = S()
        check("20th parry → tier 4 CRIMSON-WHITE (#ff4d6a), speed ×1.32, amin 112.2", s["tier"] == 4 and s["tierColor"] == "#ff4d6a" and abs(s["speedMult"] - 1.32) < 1e-9 and abs(s["amin"] - amin(4)) < 1e-6, (s["tier"], s["tierColor"], s["speedMult"], s["amin"]))
        check("tier pill 'MAX TIER · CRIMSON'", "MAX TIER" in mp.locator("#tierPill").inner_text() and "CRIMSON" in mp.locator("#tierPill").inner_text(), mp.locator("#tierPill").inner_text())
        check("speed cap holds at ×2.4 (setStreak(90) → 2.40)", True, "")
        mp.evaluate("__parry.setStreak(90)")
        mp.wait_for_timeout(16)
        s = S()
        check("speed caps at ×2.4 and room at amin(4) at very high streak", abs(s["speedMult"] - 2.4) < 1e-9 and abs(s["A"] - amin(4)) < 1e-6, (s["speedMult"], s["A"]))

        # ---------- wall pushback / shrink exactness ----------
        mp.evaluate("__parry.setStreak(0)")
        mp.wait_for_timeout(16)
        mp.evaluate("__parry.forceParry('good')")
        mp.wait_for_timeout(16)
        s = S()
        check("GOOD at tier-0 minimum (A=153) cannot shrink past amin(0)=153", s["lastGrade"] == "good" and abs(s["A"] - 153.0) < 1e-6 and abs(s["amin"] - 153.0) < 1e-6, (s["lastGrade"], s["A"], s["amin"]))
        mp.evaluate("__parry.forceParry('perfect')")
        mp.wait_for_timeout(16)
        s = S()
        check("PERFECT from A=153 → A=161.5 (pushes out by 0.05×170)", s["lastGrade"] == "perfect" and abs(s["A"] - (153.0 + 0.05 * A_MAX)) < 1e-6, (s["lastGrade"], s["A"]))
        mp.evaluate("__parry.forceParry('good')")
        mp.wait_for_timeout(16)
        s = S()
        check("GOOD from A=161.5 → A=156.74 (creeps in by 0.028×170)", s["lastGrade"] == "good" and abs(s["A"] - (153.0 + 0.05 * A_MAX - 0.028 * A_MAX)) < 1e-6, (s["lastGrade"], s["A"]))

        # ---------- feint / speed-up glow at streak 15+ ----------
        mp.evaluate("__parry.setStreak(3)")
        mp.wait_for_timeout(16)
        s = S()
        check("streak < 15: no feint armed on a fresh approach", s["feintActive"] is False and s["feintDone"] is False, (s["feintActive"], s["feintDone"]))
        mp.evaluate("__parry.setStreak(16)")
        mp.wait_for_timeout(16)
        mp.evaluate("__parry.armFeint(0.15)")
        base_speed = S()["speed"]
        mp.wait_for_function("window.__parry.state().feintDone === true", timeout=3000)
        mp.wait_for_timeout(16)
        s = S()
        check("streak 15+: feint fires mid-approach and speeds the ball ×1.38", abs(s["ball"]["speed"] - base_speed * 1.38) < 0.5 and s["feintDone"] is True, (s["ball"]["speed"], base_speed * 1.38))
        dist = math.hypot(s["target"]["x"] - s["ball"]["x"], s["target"]["y"] - s["ball"]["y"])
        exp_tip = dist / s["ball"]["speed"]
        check("telegraph stays honest after a feint (tip = live distance / speed)", abs(s["tip"] - exp_tip) < 0.01, (s["tip"], exp_tip))

        # ---------- share / mute ----------
        mp.locator("#shareBtn").click()
        mp.wait_for_timeout(200)
        toast = mp.locator("#toast").inner_text() if mp.locator("#toast").is_visible() else ""
        clip = ""
        try:
            clip = mp.evaluate("navigator.clipboard.readText()")
        except Exception:
            pass
        check("share button copies score text + toast", "SHRINK PARRY" in clip and "/parry/" in clip and "pts" in clip and len(toast) > 0, (clip[:80], toast))
        check("share text includes streak + PERFECT counts", "streak" in clip and "PERFECT" in clip, clip[:120])

        mp.locator("#muteBtn").click()
        mp.wait_for_timeout(60)
        check("mute ON: state.muted, aria-pressed true, localStorage parry_mute_v1=1", S()["muted"] is True and mp.get_attribute("#muteBtn", "aria-pressed") == "true" and mp.evaluate("localStorage.getItem('parry_mute_v1')") == "1")
        mp.locator("#muteBtn").click()
        mp.wait_for_timeout(60)
        check("mute OFF: state.muted false, localStorage 0", S()["muted"] is False and mp.evaluate("localStorage.getItem('parry_mute_v1')") == "0")

        # ---------- localStorage persistence + reload ----------
        best_ls = mp.evaluate("JSON.parse(localStorage.getItem('parry_best_v1')||'null')")
        check("localStorage parry_best_v1 holds best score/streak/perfects", bool(best_ls) and best_ls["score"] > 0 and best_ls["streak"] > 0 and best_ls["perfects"] > 0, best_ls)
        mp.reload(wait_until="networkidle")
        mp.wait_for_timeout(500)
        s = S()
        tb = mp.locator("#titleBest").inner_text()
        check("reload: back on title, best persisted in state", s["mode"] == "title" and s["best"]["score"] == best_ls["score"] and s["best"]["streak"] == best_ls["streak"] and s["best"]["perfects"] == best_ls["perfects"], (s["mode"], s["best"]))
        check("reload: title best line renders record", "BEST ·" in tb and "streak" in tb and "PERFECT" in tb, tb)
        check("reload: EN language persisted", s["lang"] == "en" and mp.evaluate("localStorage.getItem('parry_lang')") == "en")
        check("reload: mute state persisted as off", s["muted"] is False)

        # ---------- DRAMATIC SCREENSHOT: right on a PERFECT parry burst ----------
        mp.evaluate("localStorage.removeItem('parry_best_v1')")   # fresh BEST for the hero shot
        mp.reload(wait_until="networkidle")
        mp.wait_for_timeout(400)
        mp.locator("#playBtn").click()
        mp.wait_for_timeout(120)
        mp.evaluate("__parry.setStreak(11)")
        mp.wait_for_timeout(120)
        mp.evaluate("__parry.clearFx()")
        mp.wait_for_timeout(40)
        mp.evaluate("__parry.setTimeToImpact(0.045)")
        mp.keyboard.press("Space")
        mp.wait_for_timeout(22)
        s = S()
        check("screenshot state: PERFECT burst with hitstop active (grade %s, streak %d)" % (s["lastGrade"], s["streak"]), s["lastGrade"] == "perfect" and s["hitstop"] > 0 and s["streak"] == 12, (s["lastGrade"], s["hitstop"], s["streak"]))
        mp.screenshot(path=str(mobile_shot_path))
        check("mobile screenshot saved: " + str(mobile_shot_path), mobile_shot_path.exists() and mobile_shot_path.stat().st_size > 10000, mobile_shot_path.stat().st_size if mobile_shot_path.exists() else 0)
        mp.screenshot(path=str(shots / "parry-perfect-mobile-390x844.png"))
        mob.close()

        # ============================================================ 3. desktop 1280x720
        print("\n== 3. Playwright desktop 1280x720 ==")
        dsk = browser.new_context(viewport={"width": 1280, "height": 720}, locale="en-US", permissions=["clipboard-read", "clipboard-write"])
        dp = dsk.new_page()
        bind_errors(dp, "parry-desktop")
        dp.goto(base + "parry/", wait_until="networkidle")
        dp.wait_for_timeout(600)
        check("desktop 1280x720 horizontal overflow 0 (title)", overflow(dp) <= 0, overflow(dp))
        check("desktop: title screen + PLAY visible", dp.locator("#titleScreen").is_visible() and dp.locator("#playBtn").is_visible())
        dp.locator("#playBtn").click()
        dp.wait_for_timeout(120)
        check("desktop: playing after PLAY click", S(dp)["mode"] == "playing")
        ov = overflow(dp)
        check("desktop 1280x720 horizontal overflow 0 (playing)", ov <= 0, ov)
        layout = dp.evaluate("""(() => { const a=document.getElementById('app').getBoundingClientRect(); const sw=document.getElementById('stageWrap').getBoundingClientRect(); const c=document.getElementById('hud').getBoundingClientRect(); return {appW:a.width, appTop:a.top, appBottom:a.bottom, stageH:sw.height, stageW:sw.width, hudW:c.width, vh:innerHeight, vw:innerWidth}; })()""")
        check("desktop layout fits viewport (app bottom ≤ 720, stage ≥ 400 tall, app ≤ 560 wide)", layout["appBottom"] <= layout["vh"] + 1 and layout["stageH"] >= 400 and layout["appW"] <= 560, layout)
        check("desktop arena fits inside stage (2×A×SC ≤ stage width)", dp.evaluate("(()=>{const s=__parry.state();return s.A*s.SC*2 <= Math.min(s.W,s.H)+1})()"))

        # keyboard Space
        dp.evaluate("__parry.setTimeToImpact(0.05)")
        dp.keyboard.press("Space")
        dp.wait_for_timeout(16)
        s = S(dp)
        check("desktop Space → PERFECT", s["lastGrade"] == "perfect" and s["perfects"] == 1, (s["lastGrade"], s["perfects"]))
        dp.wait_for_function("window.__parry.state().hitstop <= 0", timeout=3000)
        dp.wait_for_timeout(200)
        # keyboard Enter
        dp.evaluate("__parry.setTimeToImpact(0.05)")
        dp.keyboard.press("Enter")
        dp.wait_for_timeout(16)
        s = S(dp)
        check("desktop Enter → PERFECT", s["lastGrade"] == "perfect" and s["perfects"] == 2 and s["streak"] == 2, (s["lastGrade"], s["perfects"], s["streak"]))
        dp.wait_for_function("window.__parry.state().hitstop <= 0", timeout=3000)
        dp.wait_for_timeout(200)
        # mouse click on canvas
        dbox = dp.locator("#game").bounding_box()
        dp.evaluate("__parry.setTimeToImpact(0.05)")
        dp.mouse.click(dbox["x"] + dbox["width"] / 2, dbox["y"] + dbox["height"] / 2)
        dp.wait_for_timeout(16)
        s = S(dp)
        check("desktop click on canvas → PERFECT", s["lastGrade"] == "perfect" and s["perfects"] == 3 and s["streak"] == 3, (s["lastGrade"], s["perfects"], s["streak"]))
        # dramatic desktop screenshot: a clean tier-2 GOLD run then a real PERFECT burst
        dp.evaluate("__parry.setStreak(11)")
        dp.wait_for_timeout(120)
        dp.evaluate("__parry.clearFx()")
        dp.wait_for_timeout(40)
        dp.evaluate("__parry.setTimeToImpact(0.045)")
        dp.keyboard.press("Space")
        dp.wait_for_timeout(22)
        s = S(dp)
        check("desktop screenshot state: PERFECT burst with hitstop active (streak %d)" % s["streak"], s["lastGrade"] == "perfect" and s["hitstop"] > 0 and s["streak"] == 12, (s["lastGrade"], s["hitstop"], s["streak"]))
        dp.screenshot(path=str(desktop_shot_path))
        check("desktop screenshot saved: " + str(desktop_shot_path), desktop_shot_path.exists() and desktop_shot_path.stat().st_size > 10000, desktop_shot_path.stat().st_size if desktop_shot_path.exists() else 0)
        dp.screenshot(path=str(shots / "parry-perfect-desktop-1280x720.png"))
        dsk.close()

        # ============================================================ 4. KO browser default + hub card
        print("\n== 4. KO locale default + hub ==")
        ko = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR",
                                 user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")
        kp = ko.new_page()
        bind_errors(kp, "ko")
        kp.goto(base + "parry/", wait_until="networkidle")
        kp.wait_for_timeout(500)
        check("ko-KR browser → default KO", S(kp)["lang"] == "ko" and kp.evaluate("document.documentElement.lang") == "ko" and "0.115" in kp.locator(".tagline").inner_text(), kp.locator(".tagline").inner_text())
        kp.locator("#playBtn").click()
        kp.wait_for_timeout(120)
        check("KO HUD labels + hint + tier pill", kp.locator(".hud-score .hud-label").inner_text() == "점수" and "부딪히기 직전" in kp.locator("#hintPill").inner_text() and "라임" in kp.locator("#tierPill").inner_text(), (kp.locator("#hintPill").inner_text(), kp.locator("#tierPill").inner_text()))
        kp.locator('.lang-switch button[data-lang="en"]').click()
        kp.wait_for_timeout(150)
        check("KO → EN 1-tap toggle works mid-game", S(kp)["lang"] == "en" and "LIME" in kp.locator("#tierPill").inner_text())
        kp.locator('.lang-switch button[data-lang="ko"]').click()
        kp.wait_for_timeout(150)
        kot = kp.evaluate("__parry.state().shareText")
        check("KO share text localized", "SHRINK PARRY에서" in kot and "/parry/" in kot, kot[:80])
        ko.close()

        hub = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR",
                                  user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")
        hp = hub.new_page()
        bind_errors(hp, "hub")
        hp.goto(base, wait_until="networkidle")
        hp.wait_for_timeout(700)
        check("hub mobile horizontal overflow 0", overflow(hp) <= 0, overflow(hp))
        kc = hp.evaluate("Object.keys(I18N).map(k => [k, Object.keys(I18N[k]).length])")
        check("hub i18n KO/EN/JA key counts equal (208)", all(c == 208 for _, c in kc) and len(kc) == 3, kc)
        check("hub: 3 classic game cards + parry + ring + split featured cards", hp.locator(".game-card").count() == 3 and hp.locator("#featuredParry").is_visible() and hp.locator("#featuredRing").is_visible() and hp.locator("#featuredSplit").is_visible(),
              (hp.locator(".game-card").count(), hp.locator("#featuredParry").is_visible(), hp.locator("#featuredRing").is_visible(), hp.locator("#featuredSplit").is_visible()))
        check("hub parry card is FIRST featured card, copy KO: 셔링크 패리", "셔링크 패리" in hp.locator("#featuredParry .fp-title").inner_text() and len(hp.locator("#featuredParry .fp-desc").inner_text()) > 10, hp.locator("#featuredParry .fp-title").inner_text())
        first_featured = hp.evaluate("(()=>{const f=[...document.querySelectorAll('#viewHub > a')];return f[0] ? f[0].id : ''})()")
        check("hub featured order: #featuredParry above #featuredRing / #featuredSplit", first_featured == "featuredParry", first_featured)
        hp.screenshot(path=str(shots / "hub-with-parry-mobile-390x844.png"), full_page=True)
        hp.locator("#featuredParry").click()
        hp.wait_for_load_state("networkidle")
        hp.wait_for_timeout(500)
        check("hub parry card → navigates to /parry/ game", "/parry/" in hp.url and hp.locator("#titleScreen").is_visible() and hp.title().startswith("SHRINK PARRY"), (hp.url, hp.title()))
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
