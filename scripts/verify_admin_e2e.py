#!/usr/bin/env python3
"""Yjun Play — local end-to-end test of /admin/ passkey setup + login + VIP invite + ad-free mode.

Requires a running local `wrangler pages dev` at --base (default http://localhost:8788) with
ADMIN_SETUP_TOKEN set (--token / env ADMIN_SETUP_TOKEN) and a FRESH KV state (setup open).

  python3 scripts/verify_admin_e2e.py --base http://localhost:8788 --token <setup token>
"""
import argparse, json, os, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
results = []


def check(name, ok, detail=""):
    results.append({"name": name, "ok": bool(ok), "detail": str(detail)[:300]})
    print(("PASS " if ok else "FAIL ") + name + (" :: " + str(detail)[:240] if detail and not ok else ""), flush=True)
    return bool(ok)


def add_virtual_authenticator(ctx, page):
    cdp = ctx.new_cdp_session(page)
    cdp.send("WebAuthn.enable")
    out = cdp.send("WebAuthn.addVirtualAuthenticator", {
        "options": {
            "protocol": "ctap2",
            "transport": "internal",
            "hasResidentKey": True,
            "hasUserVerification": True,
            "isUserVerified": True,
            "automaticPresenceSimulation": True,
        }
    })
    return cdp, out["authenticatorId"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:8788")
    ap.add_argument("--token", default=os.environ.get("ADMIN_SETUP_TOKEN", ""))
    ap.add_argument("--shots", default="shots_local/admin")
    args = ap.parse_args()
    base = args.base.rstrip("/")
    shots = ROOT / args.shots
    shots.mkdir(parents=True, exist_ok=True)
    token = args.token
    check("setup token provided", bool(token))

    with sync_playwright() as p:
        browser = p.chromium.launch()
        admin_errors = []
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR",
                                  permissions=["clipboard-read", "clipboard-write"])
        page = ctx.new_page()
        page.on("console", lambda m: admin_errors.append("console." + m.type + ": " + m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: admin_errors.append("pageerror: " + str(e)))
        page.on("response", lambda r: admin_errors.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)

        # ============================================================ 1. admin unauthenticated view
        page.goto(base + "/admin/", wait_until="networkidle")
        page.wait_for_timeout(500)
        check("/admin/ loads 200 auth view", page.locator("#authView").is_visible() and page.locator("#dashView").is_hidden())
        check("login button shows Face ID / Passkey label", page.locator("#loginBtn").is_visible() and "Face ID / Passkey 로그인" in page.locator("#loginBtn").inner_text(), page.locator("#loginBtn").inner_text())
        check("first-time setup details visible while setup open", page.locator("#setupDetails").is_visible())
        ov = page.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("/admin/ mobile 390x844 horizontal overflow 0", ov <= 0, ov)
        page.screenshot(path=str(shots / "admin-auth-390.png"), full_page=True)

        # ============================================================ 2. virtual authenticator + first-time setup
        cdp, auth_id = add_virtual_authenticator(ctx, page)
        page.locator("#setupDetails summary").click()
        page.wait_for_timeout(200)
        page.fill("#setupToken", token)
        page.fill("#setupLabel", "iPhone Face ID")
        page.click("#setupBtn")
        page.wait_for_selector("#dashView:not([hidden])", timeout=12000)
        page.wait_for_timeout(600)
        check("setup: first passkey registered via virtual Face ID → dashboard", page.locator("#dashView").is_visible())
        check("dashboard stats show 1 passkey, 0 VIP", page.locator("#statPasskeys").inner_text() == "1" and page.locator("#statActive").inner_text() == "0",
              (page.locator("#statPasskeys").inner_text(), page.locator("#statActive").inner_text()))
        check("passkey row has '현재 기기' + delete disabled (last passkey)", page.locator("#passkeyList .a-item").count() == 1 and page.locator("#passkeyList .a-pill.current").count() == 1 and page.locator("#passkeyList .a-btn-danger").is_disabled())
        ov2 = page.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("dashboard mobile horizontal overflow 0", ov2 <= 0, ov2)

        # ============================================================ 3. create VIP invite via UI
        page.fill("#invLabel", "친구 A")
        page.select_option("#invExpires", "7d")
        page.select_option("#invDevices", "1")
        page.click("#invCreate")
        page.wait_for_selector("#invResult:not([hidden])", timeout=8000)
        vip_url = page.input_value("#invUrl")
        check("VIP invite created: url = base/?vip=<token>", vip_url.startswith(base + "/?vip=") and len(vip_url) > len(base) + 30, vip_url)
        check("create & copy shows copied message", "복사됨" in page.locator("#invResultMsg").inner_text() or "복사" in page.locator("#invResultMsg").inner_text(),
              page.locator("#invResultMsg").inner_text())
        page.wait_for_timeout(500)
        check("invite list shows label + 0/1 devices + active pill", page.locator("#inviteList .a-item").count() == 1 and "친구 A" in page.locator("#inviteList").inner_text() and "0/1" in page.locator("#inviteList").inner_text() and page.locator("#inviteList .a-pill.active").count() == 1,
              page.locator("#inviteList").inner_text())
        page.screenshot(path=str(shots / "admin-dashboard-390.png"), full_page=True)

        # ============================================================ 4. VIP device 1 (fresh context, iPhone)
        vip_errors = []
        vctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR",
                                   user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")
        vp = vctx.new_page()
        vp.on("console", lambda m: vip_errors.append("console." + m.type + ": " + m.text) if m.type == "error" else None)
        vp.on("pageerror", lambda e: vip_errors.append("pageerror: " + str(e)))
        vp.on("response", lambda r: vip_errors.append(f"HTTP {r.status} {r.url}") if r.status >= 400 and "/api/" not in r.url else None)
        vp.goto(vip_url, wait_until="networkidle")
        vp.wait_for_timeout(500)
        check("device 1: ?vip= stripped from URL after redirect", "vip=" not in vp.url and vp.url.rstrip("/") == base, vp.url)
        check("device 1: html.vip-clean class applied early", vp.evaluate("document.documentElement.classList.contains('vip-clean')") is True)
        check("device 1: zero [data-promo] nodes in DOM (server stripped)", vp.locator("[data-promo]").count() == 0, vp.locator("[data-promo]").count())
        check("device 1: zero visible promo/sponsor text (▶ Yjun Lab / 스폰서 / 다른 서비스 / cross-promo chips)", all(x not in vp.locator("body").inner_text() for x in ["▶ Yjun Lab", "스폰서", "다른 서비스", "HookLab", "NameCraft", "free-stack", "SafeKit"]),
              vp.locator("body").inner_text()[:400])
        check("device 1: VIP chip visible + title set", vp.locator("#vipChip").is_visible() and "VIP" in vp.locator("#vipChip").inner_text())
        check("device 1: core hub intact (3 game cards, leaderboard, VIP notice hidden)", vp.locator(".game-card").count() == 3 and vp.locator("#lbList").is_visible() and vp.locator("#vipNotice").is_hidden())
        st = vp.evaluate("fetch('/api/vip/status',{credentials:'same-origin'}).then(r=>r.json())")
        check("device 1: /api/vip/status → {vip:true,label:'친구 A'}", st.get("vip") is True and st.get("label") == "친구 A", st)
        ovv = vp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth")
        check("device 1: VIP home mobile overflow 0", ovv <= 0, ovv)
        vp.screenshot(path=str(shots / "vip-home-390.png"), full_page=True)

        # gate bypass: exhausted guest counter but VIP still plays
        vp.evaluate("localStorage.setItem('yp_guest_v1','5')")
        vp.reload(wait_until="networkidle")
        vp.wait_for_timeout(500)
        check("device 1: gate bypass — guestBadge hidden for VIP", vp.locator("#guestBadge").is_hidden())
        vp.locator('button[data-play="button"]').click()
        vp.wait_for_timeout(500)
        check("device 1: gate bypass — game starts without login modal", vp.locator("#viewGame").is_visible() and vp.locator("#authOverlay").is_hidden())
        vp.goto(base + "/", wait_until="networkidle")

        # /split/ ad-free
        vp.goto(base + "/split/", wait_until="networkidle")
        vp.wait_for_timeout(500)
        check("device 1: /split/ vip-clean + zero [data-promo]", vp.evaluate("document.documentElement.classList.contains('vip-clean')") is True and vp.locator("[data-promo]").count() == 0)
        check("device 1: /split/ VIP chip visible, canvas intact, Yjun Lab promo gone", vp.locator("#vipChip").is_visible() and vp.locator("#game").is_visible() and "▶ Yjun Lab" not in vp.locator("body").inner_text())
        vp.screenshot(path=str(shots / "vip-split-390.png"), full_page=True)
        check("device 1: VIP pages console errors 0", len(vip_errors) == 0, vip_errors[:5])

        # ============================================================ 5. device 2 (no cookie) rejected → notice + guest mode
        gctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR")
        gp = gctx.new_page()
        gp.goto(vip_url, wait_until="networkidle")
        gp.wait_for_timeout(500)
        check("device 2: redirect shows used notice + clean URL", gp.locator("#vipNotice").is_visible() and "이미 다른 기기에서 사용" in gp.locator("#vipNotice").inner_text() and "vip_msg" not in gp.url,
              (gp.url, gp.locator("#vipNotice").inner_text()))
        check("device 2: not VIP (normal guest with promos)", gp.evaluate("document.documentElement.classList.contains('vip-clean')") is False and gp.locator("[data-promo]").count() > 0 and gp.locator("#sponsorOpen").is_visible())
        st2 = gp.evaluate("fetch('/api/vip/status',{credentials:'same-origin'}).then(r=>r.json())")
        check("device 2: /api/vip/status → vip:false", st2.get("vip") is False, st2)
        gctx.close()

        # ============================================================ 6. admin: logout → passkey login (real virtual WebAuthn assertion)
        page.click("#logoutBtn")
        page.wait_for_selector("#authView:not([hidden])", timeout=5000)
        check("admin logout → auth view", page.locator("#authView").is_visible())
        page.click("#loginBtn")
        page.wait_for_selector("#dashView:not([hidden])", timeout=12000)
        page.wait_for_timeout(500)
        check("passkey login (virtual authenticator assertion) → dashboard", page.locator("#dashView").is_visible())
        check("login button returns to dashboard w/ 1 invite", page.locator("#inviteList .a-item").count() == 1)

        # ============================================================ 7. admin: revoke VIP → device 1 loses VIP
        page.locator("#inviteList .a-btn-danger").first.click()
        page.wait_for_timeout(1200)
        check("revoke: list shows 회수됨 pill, active 0", page.locator("#inviteList .a-pill.revoked").count() == 1 and page.locator("#statActive").inner_text() == "0",
              (page.locator("#inviteList").inner_text(), page.locator("#statActive").inner_text()))

        vp.goto(vip_url, wait_until="networkidle")
        vp.wait_for_timeout(500)
        check("device 1 after revoke: revoked notice + normal guest mode", vp.locator("#vipNotice").is_visible() and "회수" in vp.locator("#vipNotice").inner_text() and vp.evaluate("document.documentElement.classList.contains('vip-clean')") is False,
              (vp.url, vp.locator("#vipNotice").inner_text()))
        check("device 1 after revoke: promos are back", vp.locator("[data-promo]").count() > 0 and vp.locator("#sponsorOpen").is_visible())

        check("admin console errors 0", len(admin_errors) == 0, admin_errors[:5])
        vctx.close()
        ctx.close()
        browser.close()

    passed = sum(1 for r in results if r["ok"])
    failed = len(results) - passed
    print(f"\n==== RESULT: {passed}/{len(results)} PASS, {failed} FAIL ====")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
