#!/usr/bin/env python3
"""Quick local smoke: console errors, overflow, basic hub render (no API)."""
import subprocess, sys, time, os, socket
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public"

def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p

def main():
    port = free_port()
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "--directory", str(PUB)],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8)
    base = f"http://127.0.0.1:{port}/"
    errors = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            for name, vw, vh, mobile in [("mobile", 390, 844, True), ("desktop", 1280, 900, False)]:
                ctx = b.new_context(viewport={"width": vw, "height": vh}, is_mobile=mobile, has_touch=mobile)
                page = ctx.new_page()
                page.on("console", lambda m: errors.append(f"{name} console.{m.type}: {m.text}") if m.type == "error" else None)
                page.on("pageerror", lambda e: errors.append(f"{name} pageerror: {e}"))
                page.goto(base, wait_until="networkidle")
                page.wait_for_timeout(600)
                ov = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                print(name, "overflow:", ov, "cards:", page.locator(".game-card").count(),
                      "title:", page.locator("#heroTitle").inner_text()[:30])
                # lang switch key counts
                kc = page.evaluate("Object.keys(I18N).map(k=>[k, Object.keys(I18N[k]).length])")
                print("  i18n:", kc)
                # SSRF header/doc checks
                print("  description len:", page.evaluate("document.querySelector('meta[name=description]').content.length"))
                if name == "mobile":
                    page.locator('.lang-switch button[data-lang="en"]').click()
                    page.wait_for_timeout(200)
                    print("  en hero:", page.locator("#heroTitle").inner_text()[:40])
                    page.locator('.lang-switch button[data-lang="ja"]').click()
                    page.wait_for_timeout(200)
                    print("  ja hero:", page.locator("#heroTitle").inner_text()[:40])
                    page.locator('.lang-switch button[data-lang="ko"]').click()
                    page.wait_for_timeout(200)
                    # open game 1
                    page.locator('[data-play="button"]').click()
                    page.wait_for_timeout(300)
                    print("  game1 stage visible:", page.locator("#dpStartBtn").is_visible())
                    page.locator("#dpStartBtn").click()
                    page.wait_for_timeout(200)
                    print("  stage1 real btn:", page.locator('[data-real="1"]').count(), "tip:", page.locator("#dpTip").inner_text()[:30])
                ctx.close()
            b.close()
    finally:
        srv.terminate()
    print("ERRORS:", len(errors))
    for e in errors[:20]:
        print(" -", e)

if __name__ == "__main__":
    main()
