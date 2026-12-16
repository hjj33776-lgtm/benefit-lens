#!/usr/bin/env python3
"""혜택돋보기 스크린샷 — PC/모바일 전수 육안 검수용.

사용: python3 work/venture/benefit_lens/shots_benefit.py [--live]
출력: work/venture/benefit_lens/screenshots/*.png
"""
from __future__ import annotations

import functools
import http.server
import os
import pathlib
import socketserver
import sys
import threading
import time

os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/workspace/.pw-browsers")
os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu")
os.environ.setdefault("TMPDIR", "/workspace/tmp/pw")
from playwright.sync_api import sync_playwright  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT / "screenshots"
PORT = 8951


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve(path, port):
    handler = functools.partial(Quiet, directory=str(path))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", port), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main() -> int:
    live = "--live" in sys.argv
    url = "https://benefit.pickteller.com/" if live else f"http://127.0.0.1:{PORT}/index.html"
    OUT.mkdir(exist_ok=True)
    tag = time.strftime("%m%d_%H%M")
    server = None if live else serve(ROOT, PORT)
    made = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--no-sandbox"])
        plan = [
            (1280, "pc1280", True),
            (1440, "pc1440", True),
            (768, "tab768", True),
            (412, "mo412", True),
            (390, "mo390", True),
            (360, "mo360", True),
            (320, "mo320", True),
        ]
        for w, name, full in plan:
            pg = br.new_page(viewport={"width": w, "height": 960 if w > 500 else 820}, device_scale_factor=1)
            pg.goto(url + "?v=" + str(int(time.time())), wait_until="load")
            pg.wait_for_timeout(900)
            f = OUT / f"{name}_hero_{tag}.png"
            pg.screenshot(path=str(f))
            made.append(f)
            if full:
                f = OUT / f"{name}_full_{tag}.png"
                pg.screenshot(path=str(f), full_page=True)
                made.append(f)
            # 결과 카드 영역 단독
            pg.locator("#scan").scroll_into_view_if_needed()
            pg.wait_for_timeout(300)
            f = OUT / f"{name}_scan_{tag}.png"
            pg.screenshot(path=str(f))
            made.append(f)
            # 시니어 시나리오
            pg.evaluate("""() => { const a=document.getElementById('age'); a.value=68;
                          a.dispatchEvent(new Event('input',{bubbles:true})); }""")
            pg.wait_for_timeout(400)
            f = OUT / f"{name}_senior_{tag}.png"
            pg.screenshot(path=str(f))
            made.append(f)
            pg.close()
        br.close()
    if server:
        server.shutdown()
    for f in made:
        print(f)
    return 0


if __name__ == "__main__":
    sys.exit(main())
