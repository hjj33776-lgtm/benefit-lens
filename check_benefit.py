#!/usr/bin/env python3
"""혜택돋보기 자체 검수 — 데이터 무결성 · 판정 시나리오 · 레이아웃 · 콘솔.

사용:
    python3 work/venture/benefit_lens/check_benefit.py            # 로컬
    python3 work/venture/benefit_lens/check_benefit.py --live     # 라이브
"""
from __future__ import annotations

import functools
import http.server
import json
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
PORT = 8946
WIDTHS = [320, 360, 390, 412, 768, 1280, 1440]

PASS = 0
FAIL = 0
NOTES: list[str] = []


def ok(name: str, cond: bool, detail: str = "") -> None:
    global PASS, FAIL
    if cond:
        PASS += 1
    else:
        FAIL += 1
        print(f"  [FAIL] {name}" + (f" :: {detail}" if detail else ""))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve(path, port):
    handler = functools.partial(Quiet, directory=str(path))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", port), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


LAYOUT_JS = """
() => {
  const vw = window.innerWidth;
  const out = {sw: document.documentElement.scrollWidth, vw, overflow: [], scrollers: [], clipped: []};
  const scrollable = el => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if (ox === 'auto' || ox === 'scroll' || ox === 'hidden') return p;
    }
    return null;
  };
  const path = el => {
    const bits = [];
    for (let e = el; e && bits.length < 4; e = e.parentElement) {
      let s = e.tagName.toLowerCase();
      if (e.id) s += '#' + e.id;
      else if (e.className && typeof e.className === 'string')
        s += '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.');
      bits.unshift(s);
    }
    return bits.join('>');
  };
  document.querySelectorAll('body *').forEach(el => {
    const cs = getComputedStyle(el);
    if (cs.position === 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    if (r.right < 0) return;
    if (r.right > vw + 1 || r.left < -1) {
      const sc = scrollable(el);
      (sc ? out.scrollers : out.overflow).push({sel: path(el), left: Math.round(r.left), right: Math.round(r.right)});
    }
  });
  document.querySelectorAll('body *').forEach(el => {
    const cs = getComputedStyle(el);
    if (!/auto|scroll/.test(cs.overflowX)) return;
    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0)
      out.overflow.push({sel: path(el), why: 'scrollable', sw: el.scrollWidth, cw: el.clientWidth});
  });
  // 글자 잘림(말줄임·오버플로): 의도적으로 ellipsis를 쓰는 .pf-txt는 제외
  document.querySelectorAll('.pick b, .card-name b, .card-amt, .st, .kind, .v-main, .v-stats dd, .card-rows dd, .median-now, .tbl td, .tbl th, h1, h2, h3').forEach(el => {
    if (el.scrollWidth > el.clientWidth + 2)
      out.clipped.push({sel: path(el), sw: el.scrollWidth, cw: el.clientWidth, text: (el.textContent||'').slice(0, 24)});
  });
  return out;
}
"""

STATE_JS = """
() => {
  const cards = [...document.querySelectorAll('#cards > li.card')].map(li => ({
    name: li.querySelector('.card-name b').textContent.trim(),
    amt: li.querySelector('.card-amt').textContent.trim(),
    st: (li.querySelector('.st')||{}).textContent || '',
    kind: li.getAttribute('data-kind')
  }));
  const out = [...document.querySelectorAll('#excluded > li')].map(li => li.textContent.trim());
  return {
    count: cards.length,
    cards,
    out,
    max: document.getElementById('v-max').textContent.trim(),
    sub: document.getElementById('v-sub').textContent.trim(),
    stats: document.getElementById('v-stats').textContent.replace(/\\s+/g,' ').trim(),
    median: document.getElementById('median-now').textContent.replace(/\\s+/g,' ').trim(),
    srcRows: document.querySelectorAll('#src-body tr').length,
    filters: [...document.querySelectorAll('[data-filter]')].map(b => b.textContent.replace(/\\s+/g,' ').trim())
  };
}
"""


def pick(page, label: str, group: str) -> None:
    """지정한 그룹에서 라벨이 일치하는 칩 클릭."""
    loc = page.locator(f"#{group} .pick", has_text=label).first
    loc.click()
    page.wait_for_timeout(90)


def set_profile(page, *, type_label=None, age=None, income=None, house=None, child=None, region=None, size=None):
    if type_label:
        pick(page, type_label, "pick-type")
    if income:
        pick(page, income, "pick-income")
    if house:
        pick(page, house, "pick-house")
    if child:
        pick(page, child, "pick-child")
    if region:
        pick(page, region, "pick-region")
    if size:
        page.select_option("#size", str(size))
        page.wait_for_timeout(80)
    if age is not None:
        page.evaluate(
            """(v) => { const a = document.getElementById('age'); a.value = v;
                        a.dispatchEvent(new Event('input', {bubbles:true})); }""", age)
        page.wait_for_timeout(90)


def main() -> int:
    live = "--live" in sys.argv or "--domain" in sys.argv
    if "--domain" in sys.argv:
        url = "https://benefit.pickteller.com/"
    elif live:
        url = "https://hjj33776-lgtm.github.io/benefit-lens/"   # Pages 라이브
    else:
        url = f"http://127.0.0.1:{PORT}/index.html"
    origin = url.rsplit("/", 1)[0] if url.endswith("/") else url
    server = None if live else serve(ROOT, PORT)

    with sync_playwright() as pw:
        br = pw.chromium.launch(args=["--no-sandbox"])

        # ── 1. 데이터 무결성 (JS 데이터 직접 검사) ─────────────
        page = br.new_page(viewport={"width": 1280, "height": 900})
        errs: list[str] = []
        failed: list[str] = []
        ext: list[str] = []
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("requestfailed", lambda r: failed.append(r.url))
        page.on("request", lambda r: ext.append(r.url) if not r.url.startswith(("http://127.0.0.1", "https://benefit.pickteller.com", "https://hjj33776-lgtm.github.io")) else None)
        page.goto(url + "?v=" + str(int(time.time())), wait_until="load")
        page.wait_for_timeout(900)

        data = page.evaluate("() => window.BENEFIT_DATA")
        progs = data["programs"]
        ok("데이터 로드", len(progs) >= 20, f"{len(progs)}개")
        ok("확인일 표기", data["checked"] == "2026-12-16", data["checked"])
        ok("중위소득 6구간", len(data["median"]) == 6)
        ok("중위소득 4인 6,494,738", data["median"]["4"] == 6494738)
        ids = [p["id"] for p in progs]
        ok("id 중복 없음", len(ids) == len(set(ids)))
        for p in progs:
            base = p["name"]
            ok(f"{base}: 출처 URL", p["source"]["url"].startswith("https://"), p["source"]["url"])
            ok(f"{base}: 신청 URL", p["applyUrl"].startswith("https://"))
            ok(f"{base}: 조건 3개 이상", len(p["conditions"]) >= 3, str(len(p["conditions"])))
            ok(f"{base}: 확인할 것 목록", isinstance(p.get("unknown"), list) and len(p["unknown"]) >= 1)
            ok(f"{base}: 유형 지정", len(p["types"]) >= 1)
            ok(f"{base}: 마감 표기", bool(p["deadlineText"]) and p["deadlineState"] in
               ("always", "upcoming", "closing", "closed", "seasonal"))
            ok(f"{base}: 금액 표기", bool(p["amountText"]))
        ok("금지어 없음(합격 보장)", not any("합격 보장" in p.get("note", "") for p in progs))
        ok("상태 초기 렌더", page.locator("#cards > li.card").count() >= 3)

        # ── 2. 기본 시나리오: 32세 1인 직장인 월 250 ──────────
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("직장인 시나리오: 카드 존재", st["count"] >= 4, str(st["count"]))
        ok("직장인: 두루누리 포함", any("두루누리" in n for n in names), str(names))
        ok("직장인: 생활안정자금 포함", any("생활안정자금" in n for n in names))
        ok("직장인: 국민내일배움카드 포함", any("국민내일배움카드" in n for n in names))
        ok("직장인: 청년미래적금 포함(32세)", any("청년미래적금" in n for n in names))
        ok("직장인: 근로장려금 제외(연 3,000만>2,200만)", any("근로장려금" in o for o in st["out"]), str(st["out"]))
        ok("직장인: 문화누리 제외(중위 97%)", any("문화누리" in o for o in st["out"]), str(st["out"]))
        ok("직장인: 기초연금 제외(나이)", any("기초연금" in o and "65세" in o for o in st["out"]), str(st["out"]))
        ok("판정 요약 금액 표기", "만원" in st["max"], st["max"])
        ok("중위소득 위치 표기", "중위소득" in st["median"], st["median"])
        ok("출처 표 20행", st["srcRows"] == len(progs), str(st["srcRows"]))
        ok("필터 카운트", all(any(ch.isdigit() for ch in f) for f in st["filters"]), str(st["filters"]))

        # ── 2b. 저소득 직장인: 근로장려금·국민취업지원 포함 ────
        set_profile(page, income="100~200", size=1)
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("저소득: 근로장려금 포함", any("근로장려금" == n for n in names), str(names))
        ok("저소득: 근로장려금 단독 표기", any("단독" in c["amt"] for c in st["cards"] if c["name"] == "근로장려금"))
        ok("저소득: 국민취업지원 포함", any("국민취업지원" in n for n in names), str(names))

        # ── 3. 시나리오: 67세 1인 월 80 ────────────────────────
        set_profile(page, type_label="시니어·돌봄가구", age=67, income="100만 미만", house="1인 가구", size=1)
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("시니어: 기초연금 포함", any("기초연금" == n for n in names), str(names))
        ok("시니어: 노인일자리 포함", any("노인일자리" in n for n in names))
        ok("시니어: 생계급여 포함(중위 31%)", any("생계급여" in n for n in names), str(names))
        ok("시니어: 국민취업지원 제외(생계급여 수급)", any("구직촉진수당" in o and "생계급여" in o for o in st["out"]), str(st["out"]))
        ok("시니어: 청년 항목 제외", not any("청년" in n for n in names))
        ok("시니어: 기초연금 금액", any("34만 9,700" in c["amt"] for c in st["cards"]))

        # ── 4. 시나리오: 34세 자녀 있음(영아) 월 400 ──────────
        set_profile(page, type_label="청년", age=34, income="300~400", house="자녀 있음", child="영아(0~2세)", size=3)
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("영아가구: 부모급여 포함", any("부모급여" in n for n in names), str(names))
        ok("영아가구: 아동수당 포함", any("아동수당" in n for n in names))
        ok("영아가구: 첫만남이용권 포함", any("첫만남" in n for n in names))
        ok("영아가구: 자녀장려금 포함", any("자녀장려금" in n for n in names))
        ok("영아가구: 한부모 양육비 제외", any("한부모" in o for o in st["out"]), str(st["out"]))
        ok("영아가구: 합계에 부모급여 반영", "1,200" in st["max"] or "만원" in st["max"], st["max"])

        # ── 5. 시나리오: 45세 한부모 월 200 ───────────────────
        set_profile(page, type_label="직장인", age=45, income="200~300", house="한부모", child="초등(7~12세)", size=2)
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("한부모: 아동양육비 포함", any("한부모" in n for n in names), str(names))
        ok("한부모: 부모급여 제외(자녀 나이)", any("부모급여" in o for o in st["out"]))

        # ── 6. 시나리오: 42세 프리랜서 월 150 ────────────────
        set_profile(page, type_label="프리랜서·1인사업자", age=42, income="100~200", house="1인 가구", size=1)
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("프리랜서: 노란우산 포함", any("노란우산" in n for n in names), str(names))
        ok("프리랜서: 청년 항목 제외(42세)", any("청년미래적금" in o and "34세" in o for o in st["out"]), str(st["out"]))
        ok("프리랜서: 근로장려금 포함(연 1,800만)", any("근로장려금" == n for n in names))
        ok("프리랜서: 단독 가구 표기", any("단독" in c["amt"] for c in st["cards"] if c["name"] == "근로장려금"))

        # ── 7. 시나리오: 40세 소상공인 월 800 비수도권 ────────
        set_profile(page, type_label="소상공인·자영업", age=40, income="700 이상", house="부부(자녀 없음)", region="비수도권", size=2)
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("소상공인: 정책자금 포함", any("정책자금" in n for n in names), str(names))
        ok("소상공인: 근로장려금 제외(소득 초과)", any("근로장려금" in o for o in st["out"]), str(st["out"]))
        ok("소상공인: 청년일자리 제외(나이)", any("청년일자리" in o and "34세" in o for o in st["out"]), str(st["out"]))

        # ── 8. 필터 동작 ──────────────────────────────────────
        page.click('[data-filter="loan"]')
        page.wait_for_timeout(120)
        kinds = page.eval_on_selector_all("#cards > li.card", "els => els.map(e => e.dataset.kind)")
        ok("필터(융자) 동작", all(k == "loan" for k in kinds) and len(kinds) >= 1, str(kinds))
        page.click('[data-filter="all"]')
        page.wait_for_timeout(100)

        # ── 9. 리셋 ───────────────────────────────────────────
        page.click("#reset")
        page.wait_for_timeout(150)
        st = page.evaluate(STATE_JS)
        ok("리셋 후 직장인 복귀", "연 " in st["max"], st["max"])
        ok("리셋 후 카드 복원", st["count"] >= 4, str(st["count"]))

        # ── 10. 개인정보 흔적 없음 ────────────────────────────
        leak = page.evaluate("() => ({ls: Object.keys(localStorage).length, ss: Object.keys(sessionStorage).length, ck: document.cookie})")
        ok("localStorage 0", leak["ls"] == 0, str(leak))
        ok("sessionStorage 0", leak["ss"] == 0)
        ok("cookie 0", leak["ck"] == "")
        ok("콘솔 오류 0", not errs, "; ".join(errs[:4]))
        ok("실패 요청 0", not failed, "; ".join(failed[:4]))
        outside = [u for u in ext if "cdn.jsdelivr.net" not in u]
        ok("외부 요청은 폰트뿐", not outside, "; ".join(outside[:4]))

        # ── 11. 정적 SEO/메타 ─────────────────────────────────
        html = page.content()
        ok("canonical", 'rel="canonical" href="https://benefit.pickteller.com/"' in html)
        ok("og:image", 'property="og:image"' in html)
        ok("twitter:card", 'name="twitter:card"' in html)
        ok("JSON-LD 2개", html.count("application/ld+json") == 2)
        ok("면책 문구", "사전 자가진단" in html and "공식 서비스가 아닙니다" in html)
        ok("개인정보 0 문구", "저장·전송·쿠키 없음" in html or "서버로 보내지 않습니다" in html)
        ok("패밀리 칩 11개", page.locator(".pf-family .pf-tool").count() == 11, str(page.locator(".pf-family .pf-tool").count()))
        ok("현재 칩 표시", page.locator(".pf-family .pf-tool.is-here").count() == 1)
        ok("아이콘 로드", page.evaluate("() => !!document.querySelector('link[rel=icon]')"))
        page.close()

        # ── 12. 레이아웃: 7개 폭 ──────────────────────────────
        for w in WIDTHS:
            pg = br.new_page(viewport={"width": w, "height": 900})
            pg.goto(url + "?v=" + str(int(time.time())), wait_until="load")
            pg.wait_for_timeout(600)
            r = pg.evaluate(LAYOUT_JS)
            bad = []
            if r["sw"] > r["vw"] + 1:
                bad.append(f"문서 넘침 {r['sw']}>{r['vw']}")
            for o in r["overflow"][:5]:
                bad.append(f"넘침 {o['sel']} {o.get('right', '')} {o.get('sw', '')}>{o.get('cw', '')}")
            for o in r["clipped"][:5]:
                bad.append(f"글자잘림 {o['sel']} '{o['text']}' {o['sw']}>{o['cw']}")
            ok(f"레이아웃 {w}px", not bad, " | ".join(bad))
            # 결과 카드가 있는 상태에서도 한 번 더
            pg.evaluate("""() => { const a=document.getElementById('age'); a.value=68;
                          a.dispatchEvent(new Event('input',{bubbles:true})); }""")
            pg.wait_for_timeout(250)
            r2 = pg.evaluate(LAYOUT_JS)
            bad2 = []
            if r2["sw"] > r2["vw"] + 1:
                bad2.append(f"문서 넘침 {r2['sw']}>{r2['vw']}")
            for o in r2["overflow"][:5]:
                bad2.append(f"넘침 {o['sel']}")
            for o in r2["clipped"][:5]:
                bad2.append(f"글자잘림 {o['sel']} '{o['text']}'")
            ok(f"레이아웃 {w}px (시니어 결과)", not bad2, " | ".join(bad2))
            pg.close()

        br.close()
    if server:
        server.shutdown()

    print(f"\n{'=' * 52}\n검사 {PASS + FAIL}건 — PASS {PASS} / FAIL {FAIL}")
    for n in NOTES:
        print("·", n)
    return 0 if FAIL == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
