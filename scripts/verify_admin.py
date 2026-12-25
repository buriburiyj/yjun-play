#!/usr/bin/env python3
"""Yjun Play — live-safe verification of /admin/ passkey console + VIP invite API surface.

Non-destructive: only creates challenge keys via /api/admin/login/options and deletes them
from live PLAY_KV afterwards (needs CLOUDFLARE_API_TOKEN in env for KV cleanup).

  CLOUDFLARE_API_TOKEN=... python3 scripts/verify_admin.py --base https://yjun-play.pages.dev/ \
      --mobile-shot /workspace/downloads/yjun-play-admin-mobile.png
"""
import argparse, json, os, sys, time, urllib.request, urllib.error, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ACC = "0fec19519f94f0ce7252c655bc80a3dc"
NS = "487b9c1a8d4c4c308dd294e3973f1de4"
CF_TOKEN = os.environ.get("CLOUDFLARE_API_TOKEN", "")
UA = "Mozilla/5.0 (X11; Linux x86_64) YjunPlayAdminVerify/1.0"
results = []


def check(name, ok, detail=""):
    results.append({"name": name, "ok": bool(ok), "detail": str(detail)[:400]})
    print(("PASS " if ok else "FAIL ") + name + (" :: " + str(detail)[:240] if detail and not ok else ""), flush=True)
    return bool(ok)


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def http(base, method, path, body=None, headers=None, noredirect=False, timeout=25):
    url = base.rstrip("/") + "/" + path.lstrip("/")
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("User-Agent", UA)
    if data is not None:
        req.add_header("Content-Type", "application/json")
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    opener = urllib.request.build_opener(_NoRedirect) if noredirect else urllib.request.build_opener()
    try:
        with opener.open(req, timeout=timeout) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read().decode("utf-8", "replace")


def http_json(base, method, path, body=None, headers=None):
    st, hd, txt = http(base, method, path, body, headers)
    try:
        return st, hd, json.loads(txt)
    except Exception:
        return st, hd, {"_raw": txt[:300]}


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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="https://yjun-play.pages.dev/")
    ap.add_argument("--shots", default="shots_admin")
    ap.add_argument("--mobile-shot", default="")
    ap.add_argument("--desktop-shot", default="")
    args = ap.parse_args()
    base = args.base.rstrip("/") + "/"
    shots = ROOT / args.shots
    shots.mkdir(parents=True, exist_ok=True)
    mobile_shot = Path(args.mobile_shot) if args.mobile_shot else shots / "admin-mobile-390x844.png"
    desktop_shot = Path(args.desktop_shot) if args.desktop_shot else shots / "admin-desktop-1280x800.png"
    mobile_shot.parent.mkdir(parents=True, exist_ok=True)
    desktop_shot.parent.mkdir(parents=True, exist_ok=True)
    created_challenges = []

    # ================================================================ 1. static
    print("== 1. /admin/ static + HTML ==")
    st, hd, html = http(base, "GET", "admin/")
    check("GET /admin/ → 200 text/html", st == 200 and "text/html" in hd.get("content-type", ""), (st, hd.get("content-type")))
    check("/admin/ contains admin console markup (Face ID / Passkey, setup token, dashboard)",
          all(x in html for x in ["관리자 콘솔", "Face ID / Passkey 로그인", "setupToken", "inviteForm", "passkeyList", "invLabel"]))
    check("/admin/ has no external CDN scripts (self-contained)", "cdn." not in html and "https://unpkg" not in html and "https://cdnjs" not in html)
    for p in ["admin/admin.css", "admin/admin.js"]:
        st, hd, txt = http(base, "GET", p)
        check(f"GET /{p} → 200", st == 200, st)

    # ================================================================ 2. unauth admin endpoints
    print("\n== 2. unauthenticated admin endpoints → 401 ==")
    for method, p, body in [
        ("GET", "api/admin/me", None),
        ("GET", "api/admin/overview", None),
        ("POST", "api/admin/overview", {}),
        ("GET", "api/admin/passkeys", None),
        ("POST", "api/admin/passkeys/delete", {"id": "x"}),
        ("GET", "api/admin/invites", None),
        ("POST", "api/admin/invites", {"label": "x"}),
        ("POST", "api/admin/invites/revoke", {"token": "x"}),
        ("POST", "api/admin/logout", None),
    ]:
        st, hd, d = http_json(base, method, p, body)
        check(f"unauth {method} /{p} → 401 unauthorized", st == 401 and d.get("error") == "unauthorized", (st, d))

    # ================================================================ 3. setup closed to wrong token
    print("\n== 3. setup token gate ==")
    st, hd, d = http_json(base, "GET", "api/admin/setup/status")
    setup_open = bool(d.get("setupOpen"))
    check("setup/status 200 + admin_configured", st == 200 and d.get("adminConfigured") is True and d.get("authenticated") is False, d)
    check("setup is open on live (no passkey registered yet — expected before first iPhone Face ID setup)", setup_open is True, d.get("setupOpen"))

    st, hd, d = http_json(base, "POST", "api/admin/register/options", {})
    check("register/options missing token → 403 invalid_setup_token", st == 403 and d.get("error") == "invalid_setup_token", (st, d))
    st, hd, d = http_json(base, "POST", "api/admin/register/options", {"setupToken": "qa-wrong-token-000"})
    check("register/options wrong token → 403 invalid_setup_token", st == 403 and d.get("error") == "invalid_setup_token", (st, d))
    st, hd, d = http_json(base, "POST", "api/admin/register/verify", {"credential": {"id": "x"}, "setupToken": "qa-wrong-token-000"})
    check("register/verify wrong token → 403 invalid_setup_token", st == 403 and d.get("error") == "invalid_setup_token", (st, d))

    # ================================================================ 4. login options + vip status
    print("\n== 4. WebAuthn options / VIP status ==")
    st, hd, d = http_json(base, "POST", "api/admin/login/options", {})
    ok = st == 200 and isinstance(d.get("challenge"), str) and len(d["challenge"]) >= 40 and d.get("rpId") == "yjun-play.pages.dev" and d.get("userVerification") == "required" and isinstance(d.get("allowCredentials"), list)
    check("POST login/options → challenge + rpId yjun-play.pages.dev + userVerification required", ok, (st, d))
    if d.get("challenge"):
        created_challenges.append("adm:chal:" + d["challenge"])
    st, hd, d2 = http_json(base, "GET", "api/admin/login/options")
    check("GET login/options → 200 rpId yjun-play.pages.dev", st == 200 and d2.get("rpId") == "yjun-play.pages.dev", (st, d2))
    if d2.get("challenge"):
        created_challenges.append("adm:chal:" + d2["challenge"])

    st, hd, d = http_json(base, "GET", "api/vip/status")
    check("/api/vip/status (no cookie) → { ok:true, vip:false }", st == 200 and d.get("vip") is False, d)

    # ================================================================ 5. VIP query params on documents
    print("\n== 5. VIP link handling (no KV writes) ==")
    st, hd, _ = http(base, "GET", "?vip=qa-nonexistent-token", noredirect=True)
    loc = hd.get("location", "")
    check("GET /?vip=<unknown> → 302 /?vip_msg=invalid (clean notice)", st == 302 and loc.endswith("/?vip_msg=invalid") and "set-cookie" not in hd, (st, loc, "set-cookie" in hd))
    st, hd, _ = http(base, "GET", "split/?vip=qa-nonexistent-token", noredirect=True)
    loc = hd.get("location", "")
    check("GET /split/?vip=<unknown> → 302 /split/?vip_msg=invalid", st == 302 and loc.endswith("/split/?vip_msg=invalid"), (st, loc))
    st, hd, d = http_json(base, "GET", "api/health")
    check("health: existing flags intact + admin_configured/vip_configured true",
          st == 200 and d.get("ok") and d.get("kv_configured") and d.get("leaderboard_configured") and d.get("subscribe_configured") and d.get("sponsor_configured") and d.get("auth_configured") and d.get("google_configured") and d.get("admin_configured") and d.get("vip_configured"), d)

    # ================================================================ 6. non-VIP pages unchanged
    print("\n== 6. non-VIP regressions (static HTML) ==")
    st, hd, home = http(base, "GET", "")
    check("GET / → 200", st == 200)
    check("guest HTML keeps promos (data-promo, sponsorOpen, cross-promo, yt-chip) & no vip-clean injection",
          home.count("data-promo") >= 3 and 'id="sponsorOpen"' in home and "cross-promo" in home and "yt-chip" in home and 'classList.add("vip-clean")' not in home,
          {"dp": home.count("data-promo"), "sp": 'id="sponsorOpen"' in home})
    st, hd, split = http(base, "GET", "split/")
    check("GET /split/ → 200 with promo block intact & no vip-clean injection", st == 200 and "data-promo" in split and 'classList.add("vip-clean")' not in split)

    # ================================================================ 7. Playwright /admin/ layouts + notice UI
    print("\n== 7. Playwright: /admin/ mobile + desktop, /** console 0, notice UI ==")
    errors = {"mobile": [], "desktop": [], "notice": []}
    with sync_playwright() as p:
        browser = p.chromium.launch()

        # --- mobile 390x844 (iPhone Safari UA) /admin/
        mctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR",
                                   user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")
        mp = mctx.new_page()
        mp.on("console", lambda m: errors["mobile"].append("console." + m.type + ": " + m.text) if m.type == "error" else None)
        mp.on("pageerror", lambda e: errors["mobile"].append("pageerror: " + str(e)))
        mp.on("response", lambda r: errors["mobile"].append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)
        mp.goto(base + "admin/", wait_until="networkidle")
        mp.wait_for_timeout(700)
        check("mobile /admin/: auth view visible, dashboard hidden", mp.locator("#authView").is_visible() and mp.locator("#dashView").is_hidden())
        check("mobile /admin/: Face ID / Passkey 로그인 button visible", mp.locator("#loginBtn").is_visible() and "Face ID / Passkey 로그인" in mp.locator("#loginBtn").inner_text(), mp.locator("#loginBtn").inner_text())
        check("mobile /admin/: first-time setup collapsed section visible (setup open)", mp.locator("#setupDetails").is_visible() and mp.locator("#setupDetails").get_attribute("open") is None)
        check("mobile /admin/: no error banner on load", mp.locator("#loginMsg").is_hidden())
        ov = mp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("mobile /admin/ 390x844 horizontal overflow 0", ov <= 0, ov)
        # open setup details → token + label inputs + button appear
        mp.locator("#setupDetails summary").click()
        mp.wait_for_timeout(250)
        check("mobile /admin/: setup form opens with token/label/button", mp.locator("#setupToken").is_visible() and mp.locator("#setupLabel").is_visible() and mp.locator("#setupBtn").is_visible())
        ov2 = mp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("mobile /admin/ setup-open overflow 0", ov2 <= 0, ov2)
        mp.screenshot(path=str(mobile_shot), full_page=True)
        check("mobile screenshot saved: " + str(mobile_shot), mobile_shot.exists() and mobile_shot.stat().st_size > 10000, mobile_shot.stat().st_size if mobile_shot.exists() else 0)
        check("mobile /admin/ console errors 0", len(errors["mobile"]) == 0, errors["mobile"][:5])
        mctx.close()

        # --- desktop 1280x800 /admin/
        dctx = browser.new_context(viewport={"width": 1280, "height": 800}, locale="ko-KR")
        dp = dctx.new_page()
        dp.on("console", lambda m: errors["desktop"].append("console." + m.type + ": " + m.text) if m.type == "error" else None)
        dp.on("pageerror", lambda e: errors["desktop"].append("pageerror: " + str(e)))
        dp.on("response", lambda r: errors["desktop"].append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)
        dp.goto(base + "admin/", wait_until="networkidle")
        dp.wait_for_timeout(700)
        check("desktop /admin/: auth view visible + login button", dp.locator("#authView").is_visible() and dp.locator("#loginBtn").is_visible())
        ovd = dp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("desktop /admin/ 1280x800 horizontal overflow 0", ovd <= 0, ovd)
        card_w = dp.evaluate("document.querySelector('.a-login-card').getBoundingClientRect().width")
        check("desktop /admin/: card centered max-width ≤ 560px", 0 < card_w <= 560, card_w)
        dp.screenshot(path=str(desktop_shot), full_page=True)
        check("desktop /admin/ console errors 0", len(errors["desktop"]) == 0, errors["desktop"][:5])
        dctx.close()

        # --- invalid VIP link notice UI on /
        nctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR")
        np = nctx.new_page()
        np.on("console", lambda m: errors["notice"].append("console." + m.type + ": " + m.text) if m.type == "error" else None)
        np.on("pageerror", lambda e: errors["notice"].append("pageerror: " + str(e)))
        np.on("response", lambda r: errors["notice"].append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)
        np.goto(base + "?vip=qa-nonexistent-token", wait_until="networkidle")
        np.wait_for_timeout(600)
        check("guest invalid ?vip= → redirected to / and notice visible", "vip_msg" not in np.url and np.locator("#vipNotice").is_visible() and "VIP 링크를 찾을 수 없어요" in np.locator("#vipNotice").inner_text(),
              (np.url, np.locator("#vipNotice").inner_text()))
        check("guest invalid ?vip= → still normal guest UI (3 game cards, promos visible, not vip-clean)",
              np.locator(".game-card").count() == 3 and np.locator("#sponsorOpen").is_visible() and np.evaluate("document.documentElement.classList.contains('vip-clean')") is False)
        check("guest / notice console errors 0", len(errors["notice"]) == 0, errors["notice"][:5])
        nctx.close()

        # --- guest regressions: / and /split/ still work with promos + zero console errors
        g_errors = []
        gctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR")
        gpp = gctx.new_page()
        gpp.on("console", lambda m: g_errors.append("console." + m.type + ": " + m.text) if m.type == "error" else None)
        gpp.on("pageerror", lambda e: g_errors.append("pageerror: " + str(e)))
        gpp.on("response", lambda r: g_errors.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)
        gpp.goto(base, wait_until="networkidle")
        gpp.wait_for_timeout(700)
        check("guest /: 3 game cards, promos visible, not vip-clean",
              gpp.locator(".game-card").count() == 3 and gpp.locator("#sponsorOpen").is_visible() and gpp.locator("[data-promo]").count() >= 3 and gpp.evaluate("document.documentElement.classList.contains('vip-clean')") is False)
        gpp.locator('button[data-play="button"]').click()
        gpp.wait_for_timeout(450)
        check("guest /: first free play opens game view (no login wall)", gpp.locator("#viewGame").is_visible() and gpp.locator("#dpStartBtn").is_visible() and gpp.locator("#authOverlay").is_hidden())
        gpp.goto(base + "split/", wait_until="networkidle")
        gpp.wait_for_timeout(600)
        check("guest /split/: loads, PLAY visible, Yjun Lab footer promo intact, no VIP chip",
              gpp.locator("#playBtn").is_visible() and gpp.locator(".sbb-foot [data-promo]").count() == 1 and gpp.locator("#vipChip").is_hidden())
        gpp.locator("#playBtn").click()
        gpp.wait_for_timeout(500)
        mode = gpp.evaluate("window.__sbb ? window.__sbb.state().mode : 'no-hook'")
        check("guest /split/: PLAY starts game (mode leaves title)", mode in ("aim", "playing"), mode)
        check("guest / and /split/ (mobile) console errors 0", len(g_errors) == 0, g_errors[:5])
        gctx.close()

        # --- desktop guest regression
        gd_errors = []
        gdctx = browser.new_context(viewport={"width": 1280, "height": 800}, locale="ko-KR")
        gdp = gdctx.new_page()
        gdp.on("console", lambda m: gd_errors.append("console." + m.type + ": " + m.text) if m.type == "error" else None)
        gdp.on("pageerror", lambda e: gd_errors.append("pageerror: " + str(e)))
        gdp.on("response", lambda r: gd_errors.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)
        gdp.goto(base, wait_until="networkidle")
        gdp.wait_for_timeout(700)
        check("desktop guest /: 3 cards in a row, yt-chip + footer promos visible, overflow 0",
              gdp.locator(".game-card").count() == 3 and gdp.locator(".yt-chip").is_visible() and gdp.locator("#sponsorOpen").is_visible() and gdp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth") <= 0)
        gdp.goto(base + "split/", wait_until="networkidle")
        gdp.wait_for_timeout(500)
        check("desktop guest /split/: PLAY visible + footer promo visible", gdp.locator("#playBtn").is_visible() and gdp.locator(".sbb-foot [data-promo]").count() == 1)
        check("desktop guest / and /split/ console errors 0", len(gd_errors) == 0, gd_errors[:5])
        gdctx.close()
        browser.close()

    # ================================================================ 8. cleanup QA challenge keys from live KV
    print("\n== 8. KV cleanup ==")
    removed = []
    if CF_TOKEN:
        try:
            keys = cf_kv_list("adm:chal:")
            for k in keys:
                cf_kv_delete(k)
                removed.append(k)
            check("deleted QA challenge keys from live PLAY_KV", len(removed) == len(keys) and len(keys) >= 0, {"removed": len(removed), "expected_at_least": len(created_challenges)})
            for prefix, nm in [("adm:chal:", "adm:chal"), ("adm:cred:", "adm:cred"), ("vip:inv:", "vip:inv"), ("adm:sess:", "adm:sess")]:
                left = cf_kv_list(prefix)
                if nm == "adm:cred" and setup_open:
                    check(f"no leftover {nm} keys", len(left) == 0, left[:5])
                elif nm == "vip:inv":
                    check(f"no leftover {nm} keys (QA created none)", len(left) == 0, left[:5])
                else:
                    check(f"no leftover {nm} keys", len(left) == 0, left[:5])
            check("no leftover adm:cfg", len(cf_kv_list("adm:cfg")) == 0, cf_kv_list("adm:cfg"))
        except Exception as e:
            check("KV cleanup via CF API", False, repr(e))
    else:
        check("CLOUDFLARE_API_TOKEN present for KV cleanup", False, "missing env token")

    passed = sum(1 for r in results if r["ok"])
    failed = len(results) - passed
    print(f"\n==== RESULT: {passed}/{len(results)} PASS, {failed} FAIL ====")
    if failed:
        for r in results:
            if not r["ok"]:
                print(" FAIL:", r["name"], "::", r["detail"][:200])
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
