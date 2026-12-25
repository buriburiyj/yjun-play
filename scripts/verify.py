#!/usr/bin/env python3
"""Yjun Play — live verification (Playwright UI + games + API + KV cleanup + screenshots).

Usage:
  python3 scripts/verify.py --base https://yjun-play.pages.dev/ --shots shots --live-api
"""
import argparse, json, os, re, sys, time, urllib.request, urllib.error, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ACC = "0fec19519f94f0ce7252c655bc80a3dc"
NS = "487b9c1a8d4c4c308dd294e3973f1de4"
CF_TOKEN = os.environ.get("CLOUDFLARE_API_TOKEN", "")
UA = "Mozilla/5.0 (X11; Linux x86_64) YjunPlayVerify/1.0"

results = []
def check(name, ok, detail=""):
    results.append({"name": name, "ok": bool(ok), "detail": str(detail)[:400]})
    print(("PASS " if ok else "FAIL ") + name + (" :: " + str(detail)[:200] if detail and not ok else ""), flush=True)
    return bool(ok)

def api(base, method, path, body=None, headers=None, timeout=25):
    url = base.rstrip("/") + path
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("User-Agent", UA)
    if data is not None:
        req.add_header("Content-Type", "application/json")
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read().decode("utf-8", "replace")

def api_json(base, method, path, body=None, headers=None):
    st, hd, txt = api(base, method, path, body, headers)
    try:
        return st, hd, json.loads(txt)
    except Exception:
        return st, hd, {"_raw": txt[:300]}

def http_get(base, path):
    st, hd, txt = api(base, "GET", path)
    return st, hd, txt

def lb_post(base, body, headers=None):
    """POST /api/leaderboard; the 30/min per-IP limit is shared across the whole test run,
    so wait out the 60s window and retry once if the burst trips it."""
    st, hd, d = api_json(base, "POST", "/api/leaderboard", body, headers=headers)
    if st == 429:
        time.sleep(61)
        st, hd, d = api_json(base, "POST", "/api/leaderboard", body, headers=headers)
    return st, hd, d

class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def api_noredirect(base, path):
    url = base.rstrip("/") + path
    req = urllib.request.Request(url, method="GET")
    req.add_header("User-Agent", UA)
    opener = urllib.request.build_opener(_NoRedirect)
    try:
        with opener.open(req, timeout=25) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read().decode("utf-8", "replace")

# ------------------------------------------------------------------ KV cleanup helpers
def cf_kv_list(prefix=""):
    url = f"https://api.cloudflare.com/client/v4/accounts/{ACC}/storage/kv/namespaces/{NS}/keys?limit=1000"
    if prefix:
        url += "&prefix=" + urllib.parse.quote(prefix)
    req = urllib.request.Request(url)
    req.add_header("Authorization", "Bearer " + CF_TOKEN)
    req.add_header("User-Agent", UA)
    with urllib.request.urlopen(req, timeout=25) as r:
        d = json.load(r)
    return [k["name"] for k in d.get("result", [])]

def cf_kv_delete(key):
    url = f"https://api.cloudflare.com/client/v4/accounts/{ACC}/storage/kv/namespaces/{NS}/values/" + urllib.parse.quote(key, safe="")
    req = urllib.request.Request(url, method="DELETE")
    req.add_header("Authorization", "Bearer " + CF_TOKEN)
    req.add_header("User-Agent", UA)
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.status

def kv_cleanup():
    removed = []
    for prefix in ("lb:", "sub:", "sponsor:", "oauth_state:", "user:authtest-"):
        try:
            keys = cf_kv_list(prefix)
        except Exception as e:
            print("kv list failed", prefix, e)
            continue
        for k in keys:
            try:
                cf_kv_delete(k)
                removed.append(k)
            except Exception as e:
                print("kv delete failed", k, e)
    return removed

# ------------------------------------------------------------------ game helpers
def wait_overlay(page, timeout=8000):
    page.wait_for_function("!document.getElementById('resultOverlay').hidden", timeout=timeout)

def wait_stage(page, n, timeout=5000):
    page.wait_for_function(
        "(n) => { const e = document.getElementById('dpStage'); return e && e.textContent.includes(n + '/10'); }",
        arg=n, timeout=timeout)

def play_button(page):
    """Play all 10 stages of Don't Press the Button. Returns dict with score & details."""
    page.locator("#dpStartBtn").click()
    for stage in range(1, 11):
        wait_stage(page, stage, 5000)
        real = page.locator('[data-real="1"]')
        if stage in (1,):
            real.click()
        elif stage in (2, 3, 4, 5):  # stage 4/5 handled below
            if stage in (2, 3):
                for _ in range(4):
                    real.click()
                    page.wait_for_timeout(60)
            elif stage == 4:
                page.locator('[data-fake="1"]').first.click()
                page.wait_for_timeout(80)
                page.wait_for_function("document.getElementById('dpStatus').textContent.length > 0", timeout=2000)
                real.click()
            elif stage == 5:
                page.locator('[data-trap="1"]').click()
                page.wait_for_timeout(80)
                page.wait_for_function("document.getElementById('dpStatus').textContent.length > 0", timeout=2000)
                real.click()
        elif stage == 6:
            real.click(); page.wait_for_timeout(70); real.click()
        elif stage == 7:
            for _ in range(3):
                real.click(); page.wait_for_timeout(70)
        elif stage == 8:
            page.locator('[data-fake="1"]').first.click()
            page.wait_for_timeout(80)
            real.click()
        elif stage == 9:
            page.locator('[data-trap="1"]').click()
            page.wait_for_timeout(80)
            real.click()
        elif stage == 10:
            real.click(); page.wait_for_timeout(90); real.click()
        if stage < 10:
            wait_stage(page, stage + 1, 6000)
    wait_overlay(page, 6000)
    score = page.locator("#resScore").inner_text().strip()
    title = page.locator("#resTitle").inner_text().strip()
    details = page.locator("#resDetails").inner_text().strip()
    return {"score_text": score, "title": title, "details": details}

def play_reflex(page):
    area = page.locator("#rfArea")
    area.click()  # idle -> wait
    page.wait_for_timeout(120)
    area.click()  # early foul
    page.wait_for_selector('#rfArea[data-phase="early"]', timeout=2000)
    area.click()  # retry -> wait
    for i in range(3):
        page.wait_for_selector('#rfArea[data-phase="go"]', timeout=7000)
        area.click()
        if i < 2:
            page.wait_for_selector('#rfArea[data-phase="round"]', timeout=2000)
            area.click()
    page.wait_for_selector('#rfArea[data-phase="partA"]', timeout=2000)
    area.click()  # -> stop
    page.wait_for_selector('#rfArea[data-phase="stop"]', timeout=2000)
    page.wait_for_timeout(5000)
    area.click()
    wait_overlay(page, 4000)
    return {
        "score_text": page.locator("#resScore").inner_text().strip(),
        "title": page.locator("#resTitle").inner_text().strip(),
        "details": page.locator("#resDetails").inner_text().strip(),
    }

def play_memory(page):
    page.locator("#mgStartBtn").click()
    page.wait_for_function("document.querySelectorAll('.mg-cell.num-show').length === 4", timeout=3000)
    page.wait_for_function("document.querySelectorAll('.mg-cell.num-hide').length === 4", timeout=5000)
    for k in range(1, 5):
        page.locator(f'.mg-cell[data-num="{k}"]').click()
        page.wait_for_timeout(40)
    # round 2 (5 numbers), then tap a wrong number on purpose to finish fast
    page.wait_for_function("document.querySelectorAll('.mg-cell.num-show').length === 5", timeout=4000)
    page.wait_for_function("document.querySelectorAll('.mg-cell.num-hide').length === 5", timeout=5000)
    page.locator('.mg-cell[data-num="2"]').click()
    wait_overlay(page, 4000)
    return {
        "score_text": page.locator("#resScore").inner_text().strip(),
        "title": page.locator("#resTitle").inner_text().strip(),
        "details": page.locator("#resDetails").inner_text().strip(),
    }

def num(s):
    try:
        return int(re.sub(r"[^0-9-]", "", s) or "0")
    except Exception:
        return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="https://yjun-play.pages.dev/")
    ap.add_argument("--shots", default="shots")
    ap.add_argument("--live-api", action="store_true")
    args = ap.parse_args()
    base = args.base.rstrip("/") + "/"
    origin = base.rstrip("/")
    shots_dir = ROOT / args.shots
    shots_dir.mkdir(parents=True, exist_ok=True)
    report = {"base": base, "time": time.strftime("%Y-%m-%d %H:%M:%S"), "games": {}, "api": {}, "cleanup": {}}

    # ============================================================== 1. static / SEO / PWA
    print("\n== static / SEO ==")
    st, hd, html = http_get(base, "")
    check("GET / 200", st == 200, st)
    for needle, name in [
        ('rel="canonical"', "canonical"),
        ('property="og:image"', "og:image"),
        ('name="twitter:card"', "twitter:card"),
        ('application/ld+json', "JSON-LD"),
        ('rel="manifest"', "manifest link"),
        ('name="theme-color"', "theme-color"),
    ]:
        check("html has " + name, needle in html)
    check("title present", "<title>Yjun Play" in html)
    m = re.search(r'<meta name="description" content="([^"]+)"', html)
    check("meta description length 50-160", bool(m) and 50 <= len(m.group(1)) <= 160, len(m.group(1)) if m else 0)

    for path, ctype in [("/manifest.webmanifest", None), ("/sw.js", None), ("/robots.txt", None),
                        ("/sitemap.xml", None), ("/og-image.png", None), ("/icons/icon-192.png", None),
                        ("/icons/icon-512.png", None), ("/icons/icon-maskable-512.png", None),
                        ("/icons/apple-touch-icon.png", None), ("/icons/icon.svg", None),
                        ("/assets/styles.css", None), ("/assets/i18n.js", None), ("/assets/app.js", None)]:
        st, hd, txt = api(base, "GET", path)
        check(f"GET {path} 200", st == 200, st)
        if path == "/manifest.webmanifest":
            try:
                mf = json.loads(txt)
                rep = {
                    "name": mf.get("name"), "start_url": mf.get("start_url"), "display": mf.get("display"),
                    "icons": [i.get("sizes") for i in mf.get("icons", [])]
                }
                report["manifest"] = rep
                check("manifest standalone + icons", mf.get("display") == "standalone" and len(mf.get("icons", [])) >= 3, rep)
                check("manifest theme_color", mf.get("theme_color") == "#070a12", mf.get("theme_color"))
            except Exception as e:
                check("manifest parse", False, e)

    # headers
    st, hd, _ = api(base, "GET", "/assets/app.js")
    check("X-Content-Type-Options nosniff", hd.get("x-content-type-options") == "nosniff", hd.get("x-content-type-options"))
    st, hd, _ = api(base, "GET", "/api/health")
    check("api health Cache-Control no-store", "no-store" in hd.get("cache-control", ""), hd.get("cache-control"))

    # ============================================================== 2. Playwright UI + games
    print("\n== Playwright UI ==")
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ---------- mobile layout ----------
        mob = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                                  user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
                                  locale="ko-KR")
        mp = mob.new_page()
        mp.on("console", lambda m: errors.append("mobile console." + m.type + ": " + m.text) if m.type == "error" else None)
        mp.on("pageerror", lambda e: errors.append("mobile pageerror: " + str(e)))
        mp.on("response", lambda r: errors.append(f"mobile HTTP {r.status} {r.url}") if r.status >= 400 else None)
        mp.goto(base, wait_until="networkidle")
        mp.wait_for_timeout(900)
        ov_m = mp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("mobile 390x844 horizontal overflow 0", ov_m <= 0, ov_m)
        check("mobile 3 game cards", mp.locator(".game-card").count() == 3, mp.locator(".game-card").count())
        kc = mp.evaluate("Object.keys(I18N).map(k => [k, Object.keys(I18N[k]).length])")
        check("i18n KO/EN/JA key counts equal (204)", all(c == 204 for _, c in kc) and len(kc) == 3, kc)
        missing = mp.evaluate("""() => {
            const keys = new Set();
            document.querySelectorAll('[data-i18n],[data-i18n-ph],[data-i18n-aria]').forEach(n => {
                ['data-i18n','data-i18n-ph','data-i18n-aria'].forEach(a => { if (n.hasAttribute(a)) keys.add(n.getAttribute(a)); });
            });
            keys.add('dp_tip_1'); keys.add('dp_tip_10'); keys.add('res_nick_ph');
            const miss = [];
            keys.forEach(k => { ['ko','en','ja'].forEach(l => { if (!I18N[l][k]) miss.push(l + ':' + k); }); });
            return miss;
        }""")
        check("all used i18n keys exist in KO/EN/JA", len(missing) == 0, missing[:8])
        # default lang in iPhone ko-KR environment should be ko (fresh context has no storage)
        check("mobile ko default hero", "친구한테 링크" in mp.locator("#heroTitle").inner_text(), mp.locator("#heroTitle").inner_text())
        # language switching
        for lang, expect in [("en", "Send a link"), ("ja", "友達にリンク"), ("ko", "친구한테 링크")]:
            mp.locator(f'.lang-switch button[data-lang="{lang}"]').click()
            mp.wait_for_timeout(150)
            txt = mp.locator("#heroTitle").inner_text()
            check(f"lang switch {lang}", expect in txt and mp.evaluate("document.documentElement.lang") == lang, txt)
        check("lang switch keeps card titles KO", "절대 못 누르는 버튼" in mp.locator('.game-card[data-game="button"] .gc-title').inner_text())
        # topbar fits
        tb = mp.evaluate("""() => { const b = document.querySelector('.topbar'); const r = b.getBoundingClientRect();
            return {right: Math.round(r.right), vw: window.innerWidth, left: Math.round(r.left)}; }""")
        check("mobile topbar inside viewport", tb["left"] >= 0 and tb["right"] <= tb["vw"], tb)
        # auth button + modal on mobile
        check("mobile login button visible in header", mp.locator("#authBtn").is_visible() and mp.locator("#authBtn").inner_text().strip() == "로그인", mp.locator("#authArea").inner_text())
        mp.click("#authBtn")
        mp.wait_for_timeout(200)
        check("mobile auth modal opens", mp.locator("#authOverlay").is_visible() and "로그인" in mp.locator("#authTitle").inner_text(), mp.locator("#authTitle").inner_text())
        ov_a = mp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("mobile auth modal overflow 0", ov_a <= 0, ov_a)
        mp.screenshot(path=str(shots_dir / "mobile-auth-390x844.png"))
        mp.click("#authClose")
        mp.wait_for_timeout(150)
        check("mobile auth modal closes", not mp.locator("#authOverlay").is_visible())
        # iOS PWA banner shows after delay
        mp.wait_for_timeout(1400)
        check("iOS PWA install banner visible", mp.locator("#pwaBanner").is_visible() and "홈 화면에 추가" in mp.locator("#pwaAction").inner_text(),
              mp.locator("#pwaAction").inner_text())
        mp.locator("#pwaClose").click()
        check("iOS PWA banner dismiss", not mp.locator("#pwaBanner").is_visible())
        # subscribe client-side validation (no request)
        mp.fill("#subEmail", "not-an-email")
        mp.click("#subBtn")
        mp.wait_for_timeout(150)
        check("subscribe invalid email msg", "이메일" in mp.locator("#subMsg").inner_text(), mp.locator("#subMsg").inner_text())
        # sponsor modal opens & closes
        mp.click("#sponsorOpen")
        mp.wait_for_timeout(150)
        check("sponsor modal opens", mp.locator("#sponsorOverlay").is_visible() and mp.locator("#spTitle").inner_text() == "스폰서·광고 문의")
        check("sponsor mailto fallback", "mailto:yjunclaude@gmail.com" in mp.locator("#spMailto").get_attribute("href"))
        mp.click("#sponsorClose")
        mp.wait_for_timeout(100)
        check("sponsor modal closes", not mp.locator("#sponsorOverlay").is_visible())
        # mobile: open a game view and check overflow
        mp.locator('[data-play="button"]').click()
        mp.wait_for_timeout(300)
        ov_g = mp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("mobile game view overflow 0", ov_g <= 0, ov_g)
        mp.click("#gameBack")
        mp.wait_for_timeout(200)
        # mobile hub screenshot (leaderboards populated later; take after desktop playthrough)
        mob.close()

        # ---------- desktop: hub + games ----------
        desk = browser.new_context(viewport={"width": 1280, "height": 900}, locale="ko-KR",
                                   permissions=["clipboard-read", "clipboard-write"])
        dp = desk.new_page()
        dp.on("console", lambda m: errors.append("desktop console." + m.type + ": " + m.text) if m.type == "error" else None)
        dp.on("pageerror", lambda e: errors.append("desktop pageerror: " + str(e)))
        dp.on("response", lambda r: errors.append(f"desktop HTTP {r.status} {r.url}") if r.status >= 400 else None)
        dp.goto(base, wait_until="networkidle")
        dp.wait_for_timeout(700)
        ov_d = dp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("desktop 1280x900 horizontal overflow 0", ov_d <= 0, ov_d)
        check("desktop hero ko", "친구한테 링크" in dp.locator("#heroTitle").inner_text(), dp.locator("#heroTitle").inner_text())
        check("desktop 3 cards", dp.locator(".game-card").count() == 3)
        cards_pos = dp.evaluate("Array.from(document.querySelectorAll('.game-card')).map(c => Math.round(c.getBoundingClientRect().top))")
        check("desktop cards in one row", len(set(cards_pos)) == 1, cards_pos)
        sw_ok = dp.evaluate("navigator.serviceWorker ? navigator.serviceWorker.register('/sw.js').then(() => true).catch(() => false) : Promise.resolve(false)")
        check("service worker registers", bool(sw_ok))

        # ----- game 1: don't press (full 10 stages)
        dp.locator('[data-play="button"]').click()
        dp.wait_for_selector("#dpStartBtn", timeout=3000)
        r1 = play_button(dp)
        report["games"]["button"] = r1
        sc1 = num(r1["score_text"])
        check("G1 result: all 10 stages cleared", "완전 정복" in r1["title"], r1["title"])
        check("G1 score in 1000..1200", 1000 <= sc1 <= 1200, r1["score_text"])
        check("G1 details show 10/10", "10/10" in r1["details"], r1["details"])
        # submit ranking via UI
        dp.fill("#resNick", "테스터버튼")
        dp.click("#resSubmit")
        dp.wait_for_function("document.getElementById('resRankMsg').classList.contains('ok')", timeout=5000)
        rank_msg = dp.locator("#resRankMsg").inner_text()
        check("G1 ranking submit via UI", "1위" in rank_msg, rank_msg)
        # copy challenge link
        dp.click("#resCopy")
        dp.wait_for_timeout(400)
        clip = dp.evaluate("navigator.clipboard.readText()")
        cl = urllib.parse.urlparse(clip)
        cq = urllib.parse.parse_qs(cl.query)
        report["games"]["button"]["challenge_url"] = clip
        check("G1 challenge link copied", cq.get("game") == ["button"] and cq.get("challenger") == ["테스터버튼"] and cq.get("score") == [str(sc1)], clip)
        check("G1 copy toast shown", dp.locator("#toast").is_visible() and "복사" in dp.locator("#toast").inner_text(), dp.locator("#toast").inner_text())
        dp.click("#resHome")
        dp.wait_for_timeout(300)

        # ----- game 2: reflex
        dp.locator('[data-play="reflex"]').click()
        dp.wait_for_selector("#rfArea", timeout=3000)
        r2 = play_reflex(dp)
        report["games"]["reflex"] = r2
        sc2 = num(r2["score_text"])
        check("G2 reflex result & score 0..2000", 0 <= sc2 <= 2000 and sc2 > 0, r2["score_text"])
        check("G2 details ms + 5.00s + error", "ms" in r2["details"] and "5.00" in r2["details"] and "오차" in r2["details"], r2["details"])
        dp.fill("#resNick", "테스터반응")
        dp.click("#resSubmit")
        dp.wait_for_function("document.getElementById('resRankMsg').classList.contains('ok')", timeout=5000)
        check("G2 ranking submit via UI", "위" in dp.locator("#resRankMsg").inner_text(), dp.locator("#resRankMsg").inner_text())
        dp.click("#resHome")
        dp.wait_for_timeout(300)

        # ----- game 3: memory
        dp.locator('[data-play="memory"]').click()
        dp.wait_for_selector("#mgStartBtn", timeout=3000)
        r3 = play_memory(dp)
        report["games"]["memory"] = r3
        sc3 = num(r3["score_text"])
        check("G3 memory result & score >= 100", sc3 >= 100, r3["score_text"])
        check("G3 details round / max / time", "라운드" in r3["details"] and "숫자" in r3["details"] and "시간" in r3["details"], r3["details"])
        dp.fill("#resNick", "테스터기억")
        dp.click("#resSubmit")
        dp.wait_for_function("document.getElementById('resRankMsg').classList.contains('ok')", timeout=5000)
        check("G3 ranking submit via UI", "위" in dp.locator("#resRankMsg").inner_text(), dp.locator("#resRankMsg").inner_text())
        dp.click("#resHome")
        dp.wait_for_timeout(500)

        # hub leaderboard lists the 3 UI entries
        dp.locator("#lbTabs button").nth(0).click()
        dp.wait_for_timeout(150)
        lb_txt = dp.locator("#lbList").inner_text()
        check("hub leaderboard shows button entry", "테스터버튼" in lb_txt, lb_txt[:80])
        dp.locator("#lbTabs button").nth(1).click()
        dp.wait_for_timeout(150)
        check("leaderboard tab reflex", "테스터반응" in dp.locator("#lbList").inner_text(), dp.locator("#lbList").inner_text()[:80])
        dp.locator("#lbTabs button").nth(2).click()
        dp.wait_for_timeout(150)
        check("leaderboard tab memory", "테스터기억" in dp.locator("#lbList").inner_text(), dp.locator("#lbList").inner_text()[:80])
        dp.locator("#lbTabs button").nth(0).click()
        dp.wait_for_timeout(150)

        # ----- subscribe via UI (desktop)
        dp.fill("#subEmail", "test-play@example.com")
        dp.click("#subBtn")
        dp.wait_for_function("document.getElementById('subMsg').classList.contains('ok')", timeout=5000)
        check("subscribe via UI ok", "구독 완료" in dp.locator("#subMsg").inner_text(), dp.locator("#subMsg").inner_text())
        # duplicate
        dp.fill("#subEmail", "test-play@example.com")
        dp.click("#subBtn")
        dp.wait_for_function("document.getElementById('subMsg').classList.contains('ok') && document.getElementById('subMsg').textContent.includes('이미')", timeout=5000)
        check("subscribe duplicate message", "이미" in dp.locator("#subMsg").inner_text(), dp.locator("#subMsg").inner_text())

        # ----- sponsor via UI (desktop)
        dp.click("#sponsorOpen")
        dp.wait_for_timeout(150)
        dp.fill("#spCompany", "테스트브랜드")
        dp.fill("#spEmail", "sponsor-test@example.com")
        dp.select_option("#spArea", "slot")
        dp.fill("#spMessage", "Yjun Play 런칭 스폰서 테스트 문의입니다.")
        dp.click("#spSubmit")
        dp.wait_for_function("document.getElementById('spMsg').classList.contains('ok')", timeout=5000)
        check("sponsor inquiry via UI ok", "접수" in dp.locator("#spMsg").inner_text(), dp.locator("#spMsg").inner_text())
        dp.click("#sponsorClose")
        dp.wait_for_timeout(150)

        # ----- desktop screenshot (hub, leaderboard populated)
        dp.wait_for_timeout(300)
        dp.screenshot(path=str(shots_dir / "desktop-hub-1280x900.png"), full_page=True)

        # ----- challenge link flow (win): target score 0, play button game again
        chal_win = origin + "/?game=button&challenger=" + urllib.parse.quote("친구영웅") + "&score=0"
        dp.goto(chal_win, wait_until="networkidle")
        dp.wait_for_timeout(600)
        banner = dp.locator("#challengeBanner")
        check("challenge banner visible", banner.is_visible(), banner.inner_text())
        bt = dp.locator("#challengeText").inner_text()
        check("challenge banner text name+score", "친구영웅" in bt and "0" in bt and "도전" in bt, bt)
        check("challenge card highlighted", dp.locator('.game-card[data-game="button"].is-challenge').count() == 1)
        dp.locator("#challengeStart").click()
        dp.wait_for_selector("#dpStartBtn", timeout=3000)
        check("challenge inline banner in game", dp.locator("#challengeInline").is_visible() and "친구영웅" in dp.locator("#challengeInline").inner_text(), dp.locator("#challengeInline").inner_text())
        rw = play_button(dp)
        report["games"]["challenge_win"] = rw
        verdict_win = dp.locator("#resVerdict")
        check("challenge win verdict", verdict_win.is_visible() and "win" in (verdict_win.get_attribute("class") or "") and "승리" in verdict_win.inner_text(), verdict_win.inner_text())
        dp.click("#resHome")
        dp.wait_for_timeout(300)
        check("challenge banner back on hub", dp.locator("#challengeBanner").is_visible())

        # ----- challenge link flow (lose): target max 1200, play again
        chal_lose = origin + "/?game=button&challenger=" + urllib.parse.quote("전설고수") + "&score=1200"
        dp.goto(chal_lose, wait_until="networkidle")
        dp.wait_for_timeout(500)
        dp.locator("#challengeStart").click()
        dp.wait_for_selector("#dpStartBtn", timeout=3000)
        rl = play_button(dp)
        report["games"]["challenge_lose"] = rl
        verdict_lose = dp.locator("#resVerdict")
        check("challenge lose verdict", verdict_lose.is_visible() and "lose" in (verdict_lose.get_attribute("class") or "") and "패배" in verdict_lose.inner_text(), verdict_lose.inner_text())
        # dismiss challenge banner check
        dp.click("#resHome")
        dp.wait_for_timeout(300)
        dp.locator("#challengeDismiss").click()
        dp.wait_for_timeout(150)
        check("challenge banner dismiss", not dp.locator("#challengeBanner").is_visible())

        # ----- auth + cloud sync via UI (desktop; context already has local bests + challenge record)
        dp.goto(base, wait_until="networkidle")
        dp.wait_for_timeout(500)
        dp.click("#authBtn")
        dp.wait_for_timeout(200)
        check("auth modal opens", dp.locator("#authOverlay").is_visible() and dp.locator("#authTitle").inner_text().strip() == "Yjun Play 로그인", dp.locator("#authTitle").inner_text())
        ghref = dp.locator("#googleBtn").get_attribute("href") or ""
        check("google button href start+origin+path", ghref.startswith("/api/auth/google/start?origin=") and "path=" in ghref, ghref[:90])
        dp.click("#authTabSignup")
        dp.wait_for_timeout(120)
        check("signup tab shows confirm field", dp.locator("#authConfirmWrap").is_visible())
        dp.screenshot(path=str(shots_dir / "desktop-auth-1280x900.png"))
        acct_email = "authtest-play@example.com"
        dp.fill("#authEmail", "bad-email")
        dp.fill("#authPassword", "secret123")
        dp.fill("#authPassword2", "secret123")
        dp.click("#authSubmit")
        dp.wait_for_timeout(150)
        check("auth invalid email error", dp.locator("#authError").is_visible() and "이메일" in dp.locator("#authError").inner_text(), dp.locator("#authError").inner_text())
        dp.fill("#authEmail", acct_email)
        dp.fill("#authPassword", "secret123")
        dp.fill("#authPassword2", "different")
        dp.click("#authSubmit")
        dp.wait_for_timeout(150)
        check("auth password mismatch error", "달라요" in dp.locator("#authError").inner_text(), dp.locator("#authError").inner_text())
        dp.fill("#authPassword2", "secret123")
        dp.click("#authSubmit")
        dp.wait_for_function("document.getElementById('accountChip') !== null", timeout=20000)
        chip_txt = dp.locator("#accountChip").inner_text()
        check("auth signup → header account chip (login button gone)", len(chip_txt.strip()) > 0 and dp.locator("#authBtn").count() == 0, chip_txt)
        check("auth signed-in view: email + provider + sync label", dp.locator("#authSignedIn").is_visible() and dp.locator("#accountEmail").inner_text() == acct_email and "이메일" in dp.locator("#accountProvider").inner_text() and "동기화" in dp.locator("#accountSync").inner_text(), (dp.locator("#accountProvider").inner_text(), dp.locator("#accountSync").inner_text()))
        dp.wait_for_timeout(1000)
        prof = dp.evaluate("async () => { const r = await fetch('/api/profile', { headers: { Authorization: 'Bearer ' + localStorage.getItem('yp_token') } }); return r.json(); }")
        check("profile sync: local best scores + challenge W/L uploaded", prof.get("ok") and prof["profile"]["best"]["button"] >= 1000 and prof["profile"]["record"]["win"] >= 1 and prof["profile"]["record"]["lose"] >= 1, prof.get("profile"))
        dp.fill("#profileNick", "테스터플레이")
        dp.click("#nickSave")
        dp.wait_for_function("document.getElementById('profileMsg').classList.contains('ok')", timeout=5000)
        check("nickname save via account modal", "저장" in dp.locator("#profileMsg").inner_text(), dp.locator("#profileMsg").inner_text())
        check("header chip shows nickname", "테스터플레이" in dp.locator("#accountChip").inner_text(), dp.locator("#accountChip").inner_text())
        prof = dp.evaluate("async () => { const r = await fetch('/api/profile', { headers: { Authorization: 'Bearer ' + localStorage.getItem('yp_token') } }); return r.json(); }")
        check("profile sync: nickname persisted in KV", prof.get("ok") and prof["profile"]["nick"] == "테스터플레이", prof.get("profile", {}).get("nick"))
        dp.click("#authClose")
        dp.wait_for_timeout(150)
        # reload → session + nickname restored from cloud
        dp.goto(base, wait_until="networkidle")
        dp.wait_for_function("document.getElementById('accountChip') !== null", timeout=10000)
        dp.wait_for_timeout(500)
        check("session persists after reload + cloud nickname restored", "테스터플레이" in dp.locator("#accountChip").inner_text(), dp.locator("#accountChip").inner_text())
        # nickname auto-filled in result overlay; authed submit uses it and raises cloud best
        dp.locator('[data-play="reflex"]').click()
        dp.wait_for_selector("#rfArea", timeout=3000)
        play_reflex(dp)
        check("result overlay nickname auto-filled from account", dp.locator("#resNick").input_value() == "테스터플레이", dp.locator("#resNick").input_value())
        dp.click("#resSubmit")
        dp.wait_for_function("document.getElementById('resRankMsg').classList.contains('ok')", timeout=5000)
        check("authed ranking submit uses profile nickname", "위" in dp.locator("#resRankMsg").inner_text(), dp.locator("#resRankMsg").inner_text())
        dp.click("#resHome")
        dp.wait_for_timeout(400)
        # logout → header back to 로그인, token cleared, local records kept
        dp.click("#accountChip")
        dp.wait_for_timeout(150)
        dp.click("#authLogoutBtn")
        dp.wait_for_timeout(500)
        check("logout returns header to 로그인 + clears token", dp.locator("#authBtn").count() == 1 and dp.evaluate("() => !localStorage.getItem('yp_token')"), dp.locator("#authArea").inner_text())
        # login again → cloud profile restored
        dp.click("#authBtn")
        dp.wait_for_timeout(150)
        dp.fill("#authEmail", acct_email)
        dp.fill("#authPassword", "secret123")
        dp.click("#authSubmit")
        dp.wait_for_function("document.getElementById('accountChip') !== null", timeout=15000)
        dp.wait_for_timeout(600)
        check("re-login restores cloud nickname", "테스터플레이" in dp.locator("#accountChip").inner_text(), dp.locator("#accountChip").inner_text())
        # the modal is already open in its signed-in view after login submit
        dp.screenshot(path=str(shots_dir / "desktop-auth-account-1280x900.png"))
        check("account modal shows best scores + challenge record", "테스터플레이" in dp.locator("#accountNick").inner_text() and dp.locator(".profile-row").count() == 3 and "승" in dp.locator("#profileRecord").inner_text(), dp.locator("#profileRecord").inner_text())
        dp.click("#authClose")
        dp.wait_for_timeout(150)

        check("desktop runtime errors 0 (console/page/HTTP>=400)", len(errors) == 0, errors[:6])

        # ============================================================== 3. mobile screenshot (after leaderboards populated)
        mob2 = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                                   locale="ko-KR",
                                   user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")
        mp2 = mob2.new_page()
        mp2.goto(base, wait_until="networkidle")
        mp2.wait_for_timeout(2600)  # iOS PWA banner visible
        if mp2.locator("#pwaBanner").is_visible():
            mp2.locator("#pwaClose").click()
            mp2.wait_for_timeout(150)
        mp2.screenshot(path=str(shots_dir / "mobile-hub-390x844.png"), full_page=True)
        # also capture mobile game screen (button) as an extra
        mp2.locator('[data-play="button"]').click()
        mp2.wait_for_timeout(300)
        mp2.locator("#dpStartBtn").click()
        mp2.wait_for_timeout(250)
        mp2.screenshot(path=str(shots_dir / "mobile-game-button-390x844.png"))
        mob2.close()
        desk.close()
        browser.close()

    report["shots"] = sorted(p.name for p in shots_dir.glob("*.png"))

    # ============================================================== 4. live API tests
    print("\n== API ==")
    if args.live_api:
        st, hd, d = api_json(base, "GET", "/api/health")
        check("health ok + kv/auth/google configured", st == 200 and d.get("ok") and d.get("kv_configured") and d.get("leaderboard_configured") and d.get("subscribe_configured") and d.get("sponsor_configured") and d.get("auth_configured") and d.get("google_configured"), d)

        # ----- auth + profile API
        acct = {"email": "authtest-api@example.com", "password": "secret123"}
        st, hd, d = api_json(base, "POST", "/api/auth/register", {"email": "bad", "password": "secret123"})
        check("register reject: invalid email", st == 400 and d.get("error") == "invalid_email", (st, d))
        st, hd, d = api_json(base, "POST", "/api/auth/register", {"email": acct["email"], "password": "123"})
        check("register reject: short password", st == 400 and d.get("error") == "password_too_short", (st, d))
        st, hd, d = api_json(base, "POST", "/api/auth/register", acct)
        check("register ok: token + user + empty profile", st == 200 and d.get("ok") and d.get("token") and d["user"]["email"] == acct["email"] and d["user"]["provider"] == "password" and d["profile"]["best"] == {"button": 0, "reflex": 0, "memory": 0}, {k: d.get(k) for k in ("ok", "email")})
        token = d.get("token", "")
        auth_h = {"Authorization": "Bearer " + token}
        st, hd, d = api_json(base, "POST", "/api/auth/register", acct)
        check("register duplicate → 409 email_taken", st == 409 and d.get("error") == "email_taken", (st, d))
        st, hd, d = api_json(base, "GET", "/api/auth/me", headers=auth_h)
        check("GET /api/auth/me with token → user + profile", st == 200 and d.get("ok") and d["user"]["email"] == acct["email"] and "profile" in d, (st, d.get("ok")))
        st, hd, d = api_json(base, "GET", "/api/auth/me")
        check("GET /api/auth/me no token → 401", st == 401 and d.get("error") == "unauthorized", (st, d))
        st, hd, d = api_json(base, "GET", "/api/profile", headers=auth_h)
        check("GET /api/profile empty profile", st == 200 and d["profile"]["nick"] == "" and d["profile"]["best"]["button"] == 0, (st, d))
        st, hd, d = api_json(base, "PUT", "/api/profile", {"profile": {"nick": "번개손", "best": {"button": 900, "reflex": 1500}, "record": {"win": 2, "lose": 1, "tie": 1}, "byGame": {"button": {"win": 2, "lose": 1, "tie": 1}}}}, headers=auth_h)
        check("PUT /api/profile saves nick/best/record", st == 200 and d.get("ok") and d["profile"]["nick"] == "번개손" and d["profile"]["best"]["button"] == 900 and d["profile"]["best"]["reflex"] == 1500 and d["profile"]["record"] == {"win": 2, "lose": 1, "tie": 1} and d["profile"]["byGame"]["button"]["win"] == 2, d.get("profile"))
        st, hd, d = api_json(base, "PUT", "/api/profile", {"nick": "번개손", "best": {"button": 100}, "record": {"win": 1}}, headers=auth_h)
        check("PUT /api/profile max-merge: lower score/record never lowers", st == 200 and d["profile"]["best"]["button"] == 900 and d["profile"]["record"]["win"] == 2, d.get("profile"))
        st, hd, d = api_json(base, "PUT", "/api/profile", {"profile": {"nick": "시발놈"}}, headers=auth_h)
        check("PUT /api/profile rejects profane nick (keeps old)", st == 200 and d["profile"]["nick"] == "번개손", d.get("profile", {}).get("nick"))
        st, hd, d = api_json(base, "PUT", "/api/profile", {"profile": {"best": {"memory": 99999, "reflex": -50}}}, headers=auth_h)
        check("PUT /api/profile clamps scores to game range", st == 200 and d["profile"]["best"]["memory"] == 2000 and d["profile"]["best"]["reflex"] == 1500 and d["profile"]["best"]["button"] == 900, d.get("profile", {}).get("best"))
        st, hd, d = api_json(base, "PUT", "/api/profile", {"nick": "x"}, headers={"Authorization": "Bearer wrong"})
        check("PUT /api/profile bad token → 401", st == 401 and d.get("error") == "unauthorized", (st, d))
        st, hd, d = api_json(base, "POST", "/api/auth/login", {"email": acct["email"], "password": "wrongpw"})
        check("login wrong password → 401", st == 401 and d.get("error") == "invalid_credentials", (st, d))
        st, hd, d = api_json(base, "POST", "/api/auth/login", {"email": "nobody@example.com", "password": "secret123"})
        check("login unknown email → 401", st == 401 and d.get("error") == "invalid_credentials", (st, d))
        st, hd, d = api_json(base, "POST", "/api/auth/login", acct)
        check("login ok → token + stored profile", st == 200 and d.get("ok") and d.get("token") and d["profile"]["nick"] == "번개손", (st, d.get("ok")))
        token2 = d.get("token", "")
        st, hd, d = api_json(base, "POST", "/api/auth/logout", headers=auth_h)
        check("logout ok", st == 200 and d.get("ok"), (st, d))
        st, hd, d = api_json(base, "GET", "/api/auth/me", headers=auth_h)
        check("token invalid after logout (pv bump)", st == 401, st)
        st, hd, d = api_json(base, "GET", "/api/auth/me", headers={"Authorization": "Bearer " + token2})
        check("other session token also invalid after logout", st == 401, st)
        # Google OAuth start / callback errors
        st, hd, _ = api_noredirect(base, "/api/auth/google/start?origin=" + urllib.parse.quote(origin) + "&path=/")
        loc = hd.get("location", "")
        qs = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query)
        check("Google start 302 → accounts.google.com with client_id/redirect_uri/state", st == 302 and loc.startswith("https://accounts.google.com/o/oauth2/v2/auth?") and qs.get("client_id") == ["1078489061668-aibi937hhordii6jb5ph1dgb9i00nk4o.apps.googleusercontent.com"] and qs.get("redirect_uri") == [origin + "/api/auth/google/callback"] and len(qs.get("state", [""])[0]) == 48 and qs.get("scope") == ["openid email profile"], loc[:160])
        try:
            state_keys = cf_kv_list("oauth_state:")
        except Exception:
            state_keys = []
        check("Google start stores oauth_state (10 min TTL) in KV", len(state_keys) >= 1, len(state_keys))
        st, hd, _ = api_noredirect(base, "/api/auth/google/callback?code=x&state=badstate")
        check("Google callback invalid state → site #auth_error=invalid_state", st == 302 and hd.get("location", "") == origin + "/#auth_error=invalid_state", hd.get("location"))
        st, hd, _ = api_noredirect(base, "/api/auth/google/callback?error=access_denied")
        check("Google callback error param → site #auth_error=access_denied", st == 302 and hd.get("location", "") == origin + "/#auth_error=access_denied", hd.get("location"))

        st, hd, d = api_json(base, "GET", "/api/leaderboard")
        check("GET leaderboard all boards", st == 200 and d.get("ok") and set(d.get("boards", {}).keys()) == {"button", "reflex", "memory"}, list(d.get("boards", {}).keys()))
        st, hd, d = api_json(base, "GET", "/api/leaderboard?game=nope")
        check("GET leaderboard invalid game 400", st == 400 and d.get("error") == "invalid_game", (st, d))

        # UI-created entries are visible
        st, hd, d = api_json(base, "GET", "/api/leaderboard?game=button")
        names = [e["name"] for e in d.get("top", [])]
        check("GET button board contains UI entry", "테스터버튼" in names, names)

        # valid posts + sorting
        st, hd, d = lb_post(base, {"game": "button", "name": "테스트하나", "score": 777})
        check("POST leaderboard valid (777)", st == 200 and d.get("ok") and d.get("in_top") and d.get("rank") >= 1, d)
        st, hd, d = lb_post(base, {"game": "button", "name": "테스트둘", "score": 900})
        check("POST leaderboard valid 900 ranks below UI record", st == 200 and d.get("in_top") and d.get("rank") == 2 and d["top"][1]["name"] == "테스트둘" and d["top"][1]["score"] == 900, (d.get("rank"), d.get("top", [])[:3]))
        st, hd, d = api_json(base, "GET", "/api/leaderboard?game=button")
        top = d.get("top", [])
        names_b = [e["name"] for e in top]
        check("GET button board sorted desc", all(top[i]["score"] >= top[i + 1]["score"] for i in range(len(top) - 1)) and "테스터버튼" in names_b and names_b.index("테스트둘") < names_b.index("테스트하나"), [(e["name"], e["score"]) for e in top[:5]])

        # top 10 cap (reflex, 11 posts)
        for i in range(1, 12):
            st, hd, d = lb_post(base, {"game": "reflex", "name": f"상위{i:02d}", "score": 100 * i})
        st, hd, d = api_json(base, "GET", "/api/leaderboard?game=reflex")
        rtop = d.get("top", [])
        rnames = [e["name"] for e in rtop]
        check("board capped at Top 10", len(rtop) == 10 and "상위11" in rnames and "상위01" not in rnames and "상위02" not in rnames, [e["name"] for e in rtop])
        check("board keeps higher existing UI score on top", rtop[0]["score"] >= 1100, [(e["name"], e["score"]) for e in rtop[:3]])

        # validation failures
        bad_cases = [
            ("empty name", {"game": "button", "name": "", "score": 100}, "invalid_name"),
            ("whitespace name", {"game": "button", "name": "   ", "score": 100}, "invalid_name"),
            ("13-char name", {"game": "button", "name": "가나다라마바사아자차카타파", "score": 100}, "invalid_name"),
            ("symbols only name", {"game": "button", "name": "!!!???", "score": 100}, "invalid_name"),
            ("link name", {"game": "button", "name": "a.com", "score": 100}, "invalid_name"),
            ("email name", {"game": "button", "name": "abc@def", "score": 100}, "invalid_name"),
            ("profanity ko", {"game": "button", "name": "시발년", "score": 100}, "inappropriate_name"),
            ("profanity en", {"game": "button", "name": "FUCK", "score": 100}, "inappropriate_name"),
            ("invalid game", {"game": "pacman", "name": "테스트", "score": 100}, "invalid_game"),
            ("button score too high", {"game": "button", "name": "테스트", "score": 1201}, "invalid_score"),
            ("reflex score too high", {"game": "reflex", "name": "테스트", "score": 2001}, "invalid_score"),
            ("negative score", {"game": "memory", "name": "테스트", "score": -1}, "invalid_score"),
            ("float score", {"game": "memory", "name": "테스트", "score": 12.5}, "invalid_score"),
            ("string score", {"game": "memory", "name": "테스트", "score": "abc"}, "invalid_score"),
        ]
        for label, body, err in bad_cases:
            st, hd, d = lb_post(base, body)
            check(f"POST leaderboard reject: {label}", st == 400 and d.get("error") == err, (st, d))
        st, hd, d = lb_post(base, {"game": "memory", "name": "경계값", "score": 2000})
        check("POST memory max boundary 2000 ok", st == 200 and d.get("ok"), (st, d.get("error")))
        st, hd, d = lb_post(base, {"game": "button", "name": "경계값", "score": 1200})
        check("POST button max boundary 1200 ok", st == 200 and d.get("ok"), (st, d.get("error")))
        st, hd, d = lb_post(base, {"game": "button", "name": "가" * 12, "score": 100})
        ok12 = st == 200
        st2, hd2, d2 = lb_post(base, {"game": "button", "name": "가" * 13, "score": 100})
        check("name length: 12 accepted / 13 rejected", ok12 and st2 == 400, (st, st2))

        # authed leaderboard submit: fills nick from profile + raises cloud best (run after plain board tests)
        st, hd, d = api_json(base, "POST", "/api/auth/login", acct)
        auth_h = {"Authorization": "Bearer " + d.get("token", "")}
        st, hd, d = lb_post(base, {"game": "button", "name": "", "score": 1100}, headers=auth_h)
        pairs = [(e.get("name"), e.get("score")) for e in d.get("top", [])]
        check("authed leaderboard POST fills nick from profile", st == 200 and d.get("ok") and ("번개손", 1100) in pairs, (st, pairs[:4]))
        st, hd, d = api_json(base, "GET", "/api/profile", headers=auth_h)
        check("authed leaderboard POST raises profile best", st == 200 and d["profile"]["best"]["button"] == 1100, d.get("profile", {}).get("best"))

        # method / 404 / CORS
        st, hd, d = api_json(base, "GET", "/api/subscribe")
        check("GET /api/subscribe → 405", st == 405, st)
        st, hd, d = api_json(base, "GET", "/api/nope")
        check("unknown /api → 404", st == 404 and d.get("error") == "not_found", (st, d))
        st, hd, _ = api(base, "OPTIONS", "/api/leaderboard", headers={"Origin": origin, "Access-Control-Request-Method": "POST"})
        check("OPTIONS preflight 204 + ACAO", st == 204 and hd.get("access-control-allow-origin") == origin, (st, hd.get("access-control-allow-origin")))
        st, hd, _ = api(base, "GET", "/api/leaderboard?game=button", headers={"Origin": origin})
        check("CORS allows site origin", hd.get("access-control-allow-origin") == origin, hd.get("access-control-allow-origin"))
        st, hd, _ = api(base, "GET", "/api/leaderboard?game=button", headers={"Origin": "https://evil.example"})
        check("CORS blocks foreign origin", not hd.get("access-control-allow-origin"), hd.get("access-control-allow-origin"))

        # subscribe API
        st, hd, d = api_json(base, "POST", "/api/subscribe", {"email": "Test-Sub@Example.com", "lang": "en"})
        check("subscribe new ok + normalized email", st == 200 and d.get("ok") and d.get("duplicate") is False and d.get("email") == "test-sub@example.com" and d.get("total_subscribers", 0) >= 2, d)
        st, hd, d = api_json(base, "POST", "/api/subscribe", {"email": "test-sub@example.com", "lang": "ja"})
        check("subscribe duplicate true", st == 200 and d.get("duplicate") is True, d)
        for label, body in [("invalid email", {"email": "nope"}), ("empty email", {"email": ""}), ("no tld", {"email": "a@b"})]:
            st, hd, d = api_json(base, "POST", "/api/subscribe", body)
            check(f"subscribe reject: {label}", st == 400 and d.get("error") == "invalid_email", (st, d))

        # sponsor API
        st, hd, d = api_json(base, "POST", "/api/sponsor-inquiry", {"company": "테스트브랜드", "email": "sponsor-test@example.com", "area": "plan", "message": "시즌 랭킹 스폰서 문의드립니다.", "lang": "ko"})
        check("sponsor inquiry ok", st == 200 and d.get("ok") and d.get("received") and str(d.get("id", "")).startswith("sp_") and d.get("mailto") == "yjunclaude@gmail.com", d)
        sp_id = d.get("id")
        report["api"]["sponsor_id"] = sp_id
        for label, body, err in [
            ("missing company", {"company": "", "email": "a@b.co", "message": "hello", "area": "slot"}, "invalid_company"),
            ("invalid email", {"company": "c", "email": "bad", "message": "hello", "area": "slot"}, "invalid_email"),
            ("short message", {"company": "c", "email": "a@b.co", "message": "x", "area": "slot"}, "invalid_message"),
        ]:
            st, hd, d = api_json(base, "POST", "/api/sponsor-inquiry", body)
            check(f"sponsor reject: {label}", st == 400 and d.get("error") == err, (st, d))
        st, hd, d = api_json(base, "POST", "/api/sponsor-inquiry", {"company": "c", "email": "a@b.co", "message": "ok message", "area": "weird"})
        check("sponsor unknown area → other accepted", st == 200 and d.get("ok"), (st, d))

        report["api"]["passed"] = True

    # ============================================================== 5. cleanup KV test data
    print("\n== cleanup ==")
    removed = kv_cleanup()
    report["cleanup"]["removed_keys"] = removed
    time.sleep(1.0)
    st, hd, d = api_json(base, "GET", "/api/leaderboard")
    boards = d.get("boards", {})
    check("KV cleanup: all boards empty", st == 200 and all(len(v) == 0 for v in boards.values()), {k: len(v) for k, v in boards.items()})
    try:
        leftover = sum(len(cf_kv_list(p)) for p in ("lb:", "sub:", "sponsor:", "oauth_state:", "user:authtest-"))
    except Exception:
        leftover = -1
    check("KV cleanup: no leftover test keys", leftover == 0, leftover)
    report["cleanup"]["leftover"] = leftover

    # ============================================================== summary
    passed = sum(1 for r in results if r["ok"])
    failed = [r for r in results if not r["ok"]]
    print(f"\n==== RESULT: {passed}/{len(results)} PASS, {len(failed)} FAIL ====")
    for f in failed:
        print(" FAIL:", f["name"], "::", f["detail"])
    report["passed"] = passed
    report["total"] = len(results)
    report["failed"] = failed
    (shots_dir / "results.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    sys.exit(0 if not failed else 1)

if __name__ == "__main__":
    main()
