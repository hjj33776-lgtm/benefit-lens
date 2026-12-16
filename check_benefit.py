#!/usr/bin/env python3
"""혜택돋보기 자체 검수 — 데이터 무결성 · 판정 시나리오 · 레이아웃 · 콘솔.

사용:
    python3 work/venture/benefit_lens/check_benefit.py              # 로컬
    python3 work/venture/benefit_lens/check_benefit.py --live       # GitHub Pages
    python3 work/venture/benefit_lens/check_benefit.py --domain     # 커스텀 도메인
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
PORT = 8946
WIDTHS = [320, 360, 390, 412, 768, 1280, 1440]

PASS = 0
FAIL = 0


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
  const out = {sw: document.documentElement.scrollWidth, vw, overflow: [], clipped: []};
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
      if (!sc) out.overflow.push({sel: path(el), left: Math.round(r.left), right: Math.round(r.right)});
    }
  });
  document.querySelectorAll('body *').forEach(el => {
    const cs = getComputedStyle(el);
    if (!/auto|scroll/.test(cs.overflowX)) return;
    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0)
      out.overflow.push({sel: path(el), why: 'scrollable', sw: el.scrollWidth, cw: el.clientWidth});
  });
  document.querySelectorAll('.pick b, .card-name b, .card-amt, .st, .ap, .kind, .v-main, .v-buckets li, .card-rows dd, .median-now, .tbl td, .tbl th, h1, h2, h3, .v-note').forEach(el => {
    if (el.scrollWidth > el.clientWidth + 2)
      out.clipped.push({sel: path(el), text: (el.textContent||'').slice(0, 24)});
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
    ap: (li.querySelector('.ap')||{}).textContent || '',
    bucket: li.getAttribute('data-bucket')
  }));
  const out = [...document.querySelectorAll('#excluded > li')].map(li => li.textContent.trim());
  return {
    count: cards.length,
    cards,
    out,
    max: document.getElementById('v-max').textContent.trim(),
    sub: document.getElementById('v-sub').textContent.trim(),
    buckets: document.getElementById('v-buckets').textContent.replace(/\\s+/g,' ').trim(),
    note: document.getElementById('v-note').textContent.replace(/\\s+/g,' ').trim(),
    median: document.getElementById('median-now').textContent.replace(/\\s+/g,' ').trim(),
    incomeField: document.getElementById('income').value,
    srcRows: document.querySelectorAll('#src-body tr').length,
    filters: [...document.querySelectorAll('[data-filter]')].map(b => b.textContent.replace(/\\s+/g,' ').trim())
  };
}
"""


def pick(page, label: str, group: str) -> None:
    page.locator(f"#{group} .pick", has_text=label).first.click()
    page.wait_for_timeout(80)


def set_profile(page, *, type_label=None, age=None, income=None, house=None, child=None, kids=None,
                region=None, size=None):
    if type_label:
        pick(page, type_label, "pick-type")
    if house:
        pick(page, house, "pick-house")
    if child:
        pick(page, child, "pick-child")
    if kids:
        pick(page, kids, "pick-kids")
    if region:
        pick(page, region, "pick-region")
    if size and not page.eval_on_selector("#size", "e => e.disabled"):
        page.select_option("#size", str(size))
        page.wait_for_timeout(70)
    if income:
        pick(page, income, "pick-income")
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
        url = "https://hjj33776-lgtm.github.io/benefit-lens/"
    else:
        url = f"http://127.0.0.1:{PORT}/index.html"
    server = None if live else serve(ROOT, PORT)

    with sync_playwright() as pw:
        br = pw.chromium.launch(args=["--no-sandbox"])

        # ── 1. 데이터 무결성 ──────────────────────────────────
        page = br.new_page(viewport={"width": 1280, "height": 900})
        errs, failed, ext = [], [], []
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("requestfailed", lambda r: failed.append(r.url))
        page.on("request", lambda r: ext.append(r.url) if not r.url.startswith(
            ("http://127.0.0.1", "https://benefit.pickteller.com", "https://hjj33776-lgtm.github.io")) else None)
        page.goto(url + "?v=" + str(int(time.time())), wait_until="load")
        page.wait_for_timeout(900)

        data = page.evaluate("() => window.BENEFIT_DATA")
        progs = data["programs"]
        ok("데이터 로드", len(progs) >= 20, f"{len(progs)}개")
        ok("확인일 표기", data["checked"] == "2026-12-16", data["checked"])
        ok("중위소득 7구간", len(data["median"]) == 7)
        ok("중위소득 4인 6,494,738", data["median"]["4"] == 6494738)
        ok("중위소득 7인 9,515,150", data["median"]["7"] == 9515150)
        ids = [p["id"] for p in progs]
        ok("id 중복 없음", len(ids) == len(set(ids)))
        for p in progs:
            base = p["name"]
            ok(f"{base}: 출처 URL", p["source"]["url"].startswith("https://"), p["source"]["url"])
            ok(f"{base}: 신청 URL", p["applyUrl"].startswith("https://"))
            ok(f"{base}: 조건 3개 이상", len(p["conditions"]) >= 3, str(len(p["conditions"])))
            ok(f"{base}: 확인할 것 목록", isinstance(p.get("unknown"), list) and len(p["unknown"]) >= 1)
            ok(f"{base}: 지원 분류", p["bucket"] in data["buckets"], p["bucket"])
            ok(f"{base}: 신청 상태", p["apply"] in data["applyState"], p["apply"])
            ok(f"{base}: 합산 여부 명시", isinstance(p.get("sumCash"), bool))
            ok(f"{base}: 금액 표기", bool(p["amountText"]))
            ok(f"{base}: 챙길 서류 2개 이상", isinstance(p.get("docs"), list) and len(p["docs"]) >= 2,
               str(len(p.get("docs") or [])))
        ok("현금 합산 항목은 cash 분류만", all((p["bucket"] == "cash") for p in progs if p["sumCash"]))
        ok("금지어 없음(합격 보장)", not any("합격 보장" in p.get("note", "") for p in progs))
        ok("상태 초기 렌더", page.locator("#cards > li.card").count() >= 3)

        # ── 2. 기본 시나리오: 32세 1인 직장인 월 250 ──────────
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("직장인 시나리오: 카드 존재", st["count"] >= 4, str(st["count"]))
        ok("직장인: 두루누리 포함(감면)", any("두루누리" in n for n in names), str(names))
        ok("직장인: 생활안정자금 포함(융자)", any("생활안정자금" in n for n in names))
        ok("직장인: 국민내일배움카드 포함(훈련)", any("국민내일배움카드" in n for n in names))
        ok("직장인: 청년미래적금 포함(32세·자산형성)", any("청년미래적금" in n for n in names))
        ok("직장인: 근로장려금 제외(연 3,000만>2,200만)", any("근로장려금" in o for o in st["out"]), str(st["out"]))
        ok("직장인: 문화누리 제외(중위 97%)", any("문화누리" in o for o in st["out"]))
        ok("직장인: 기초연금 제외(나이)", any("기초연금" in o and "65세" in o for o in st["out"]))
        ok("직장인: 현금 없음 표기", "없음" in st["max"] or "만원" in st["max"], st["max"])
        ok("직장인: 분류 요약 표시", "감면" in st["buckets"] and "자산형성" in st["buckets"], st["buckets"])
        ok("직장인: 신청 상태 안내", "지금 신청" in st["note"] and "차기 모집" in st["note"], st["note"])
        ok("중위소득 위치 표기", "중위소득" in st["median"], st["median"])
        ok("출처 표 20행", st["srcRows"] == len(progs), str(st["srcRows"]))
        ok("소득 입력 동기화", st["incomeField"] == "250", st["incomeField"])
        ok("필터 카운트", all(any(ch.isdigit() for ch in f) for f in st["filters"]), str(st["filters"]))

        # ── 3. 저소득 청년: 근로장려금·국민취업지원 ────────────
        set_profile(page, type_label="청년", age=27, income="100~199만", house="1인 가구", size=1)
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("저소득 청년: 근로장려금 포함", any("근로장려금" == n for n in names), str(names))
        ok("저소득 청년: 근로장려금 단독 표기", any("단독" in c["amt"] for c in st["cards"] if c["name"] == "근로장려금"))
        ok("저소득 청년: 국민취업지원 포함", any("국민취업지원" in n for n in names))
        ok("저소득 청년: 청년내일저축 경계 표시(중위 58% vs 50%)",
           any("청년내일저축" in c["name"] and c["st"].strip() == "확인 필요" for c in st["cards"]), str(st["cards"])[:160])
        ok("저소득 청년: 현금/감면 합계 표기", ("만원" in st["max"]) or ("없음" in st["max"]), st["max"])

        set_profile(page, income="100만 미만")
        page.wait_for_timeout(120)
        st = page.evaluate(STATE_JS)
        ok("월 80만: 청년내일저축 포함", any("청년내일저축" in c["name"] for c in st["cards"]), str([c["name"] for c in st["cards"]]))

        # ── 4. 67세 1인 월 80 ────────────────────────────────
        set_profile(page, type_label="시니어·돌봄가구", age=67, income="100만 미만", house="1인 가구", size=1)
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("시니어: 기초연금 포함", any("기초연금" == n for n in names), str(names))
        ok("시니어: 노인일자리 포함", any("노인일자리" in n for n in names))
        ok("시니어: 생계급여 포함(중위 31%)", any("생계급여" in n for n in names), str(names))
        ok("시니어: 기초연금 금액", any("34만 9,700" in c["amt"] for c in st["cards"] if c["name"] == "기초연금"))
        ok("시니어: 노인일자리 조건부 표시(생계급여 상호배제)", "수급 중이면 제한" in page.inner_text("#cards"))
        ok("시니어: 현금 합계는 기초연금만(노인일자리 제외)", "419" in st["max"] or "418" in st["max"] or "420" in st["max"], st["max"])
        ok("시니어: 청년 항목 제외", any("청년미래적금" in o for o in st["out"]))

        # ── 5. 34세 자녀 0세 월 400 ──────────────────────────
        set_profile(page, type_label="청년", age=34, income="300~399만", house="자녀 있음", child="0세", kids="1명", size=3)
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("영아가구: 부모급여 포함", any("부모급여" in n for n in names), str(names))
        ok("영아가구: 부모급여 0세 100만", any("100만" in c["amt"] for c in st["cards"] if c["name"] == "부모급여"))
        ok("영아가구: 아동수당 포함", any("아동수당" in n for n in names))
        ok("영아가구: 첫만남이용권 포함(바우처)", any("첫만남" in n for n in names))
        ok("영아가구: 자녀장려금 포함", any("자녀장려금" in n for n in names))
        ok("영아가구: 한부모 양육비 제외", any("한부모" in o for o in st["out"]), str(st["out"]))

        # 1세로 바꾸면 부모급여 50만
        pick(page, "1세", "pick-child")
        page.wait_for_timeout(150)
        st = page.evaluate(STATE_JS)
        ok("1세: 부모급여 월 50만", any("50만" in c["amt"] for c in st["cards"] if c["name"] == "부모급여"), str(st["cards"]))

        # 10세(초등 고학년)면 아동수당 제외
        set_profile(page, child="9~12세")
        page.wait_for_timeout(120)
        st = page.evaluate(STATE_JS)
        ok("9~12세: 아동수당 제외", any("아동수당" in o for o in st["out"]), str(st["out"]))
        ok("9~12세: 부모급여 제외", any("부모급여" in o for o in st["out"]))

        # ── 6. 45세 한부모 2인 월 200 ────────────────────────
        set_profile(page, type_label="직장인", age=45, income="200~299만", house="한부모", child="6~8세", kids="1명", size=2)
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("한부모: 아동양육비 포함", any("한부모" in n for n in names), str(names))
        ok("한부모: 근로장려금 포함(연 2,400<3,200)", any("근로장려금" == n for n in names), str(names))
        ok("한부모: 부모급여 제외(자녀 나이)", any("부모급여" in o for o in st["out"]))

        # ── 7. 42세 프리랜서 월 150 ──────────────────────────
        set_profile(page, type_label="프리랜서·1인사업자", age=42, income="150", house="1인 가구", size=1)
        page.wait_for_timeout(100)
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("프리랜서: 노란우산 포함", any("노란우산" in n for n in names), str(names))
        ok("프리랜서: 청년 항목 제외(42세)", any("청년미래적금" in o and "34세" in o for o in st["out"]), str(st["out"]))

        # ── 8. 40세 소상공인 월 800 비수도권 ─────────────────
        set_profile(page, type_label="소상공인·자영업", age=40, income="700", house="부부(자녀 없음)", region="비수도권", size=2)
        page.wait_for_timeout(100)
        st = page.evaluate(STATE_JS)
        names = [c["name"] for c in st["cards"]]
        ok("소상공인: 정책자금 포함", any("정책자금" in n for n in names), str(names))
        ok("소상공인: 근로장려금 제외(소득 초과)", any("근로장려금" in o for o in st["out"]))
        ok("소상공인: 청년일자리 제외(나이)", any("청년일자리" in o and "34세" in o for o in st["out"]))

        # ── 9. 직접 소득 입력 ────────────────────────────────
        page.fill("#income", "330")
        page.dispatch_event("#income", "change")
        page.wait_for_timeout(150)
        st = page.evaluate(STATE_JS)
        ok("정확 소득 입력 반영", "330" in st["median"], st["median"])

        # ── 8-2. 경계·게이트 스팟체크 ────────────────────────
        for label, h, want in [
            ("70세 850만: 현금 0", "#t=senior&a=70&i=850&h=single&s=1&r=metro", "없음"),
            ("25세 200만: 청년월세 70% 반영", "#t=youth&a=25&i=200&h=single&s=1&r=metro", "240만"),
        ]:
            page.goto("about:blank")
            page.goto(url + h, wait_until="load")
            page.wait_for_timeout(650)
            mx = page.inner_text("#v-max")
            ok(f"{label}", want in mx, mx)
            if "25세" in label:
                st = page.evaluate(STATE_JS)
                ok("청년월세 70% 반영 판정", any("청년월세" in c["name"] for c in st["cards"]),
                   str([c["name"] for c in st["cards"]]))
        page.goto("about:blank")
        page.goto(url, wait_until="load")
        page.wait_for_timeout(650)

        # ── 9-1. 가구원 수 자동·본인 소득 ─────────────────────
        set_profile(page, house="1인 가구")
        page.wait_for_timeout(120)
        ok("1인 가구: 가구원 수 고정", page.eval_on_selector("#size", "e => e.value + '/' + e.disabled") == "1/true",
           page.eval_on_selector("#size", "e => e.value + '/' + e.disabled"))
        set_profile(page, house="자녀 있음", child="3~5세", kids="2명")
        page.wait_for_timeout(150)
        ok("자녀 2명 가구: 가구원 수 자동 4", page.eval_on_selector("#size", "e => e.value") == "4",
           page.eval_on_selector("#size", "e => e.value"))
        ok("내 소득 입력 노출(2인 이상)", page.is_visible("#my-income"))
        page.fill("#my-income", "180")
        page.wait_for_timeout(200)
        st = page.evaluate(STATE_JS)
        ok("내 소득 반영(두루누리 판정)", any("두루누리" in c["name"] for c in st["cards"]), str([c["name"] for c in st["cards"]]))
        page.fill("#my-income", "400")
        page.wait_for_timeout(200)
        st = page.evaluate(STATE_JS)
        ok("내 소득 400만이면 두루누리 제외", any("두루누리" in o for o in st["out"]), str(st["out"])[:120])
        page.click("#reset")
        page.wait_for_timeout(200)

        # ── 9-2. 서류 체크리스트·D-day ───────────────────────
        page.click('[data-filter="all"]')
        page.wait_for_timeout(120)
        docs_n = page.eval_on_selector_all("#cards .docs li", "els => els.length")
        ok("카드 서류 체크리스트 렌더", docs_n >= 12, str(docs_n))
        ok("서류 제목 노출", "챙길 서류" in page.evaluate("() => document.getElementById('cards').textContent"))
        set_profile(page, type_label="시니어·돌봄가구", age=67, income="100만 미만", house="1인 가구")
        page.wait_for_timeout(250)
        ok("D-day 표시(문화누리 접수 마감)", page.locator("#cards .dd").count() >= 1,
           page.inner_text("#cards")[:80])
        ok("소득 입력 후 칩 클릭이 먹힘", page.evaluate("""async () => {
          const inc = document.getElementById('income');
          inc.focus(); inc.value = '320'; inc.dispatchEvent(new Event('input', {bubbles:true}));
          document.querySelectorAll('#pick-house .pick')[0].click();
          await new Promise(r => setTimeout(r, 150));
          return document.querySelectorAll('#pick-house .pick.on')[0].textContent.trim() === '1인 가구';
        }"""))

        # ── 9-3. A4 요약 ─────────────────────────────────────
        page.click("#print-btn")
        page.wait_for_timeout(400)
        sheet = page.inner_text("#print-sheet")
        ok("요약 시트 생성", "판독 요약" in sheet and "챙길 서류" in sheet, sheet[:60])
        ok("요약에 현금 합계", "받을 수 있는 현금" in sheet)
        ok("요약에 출처·확인일", "확인일 2026-12-16" in sheet)
        ok("요약에 면책", "공식 판정이 아닙니다" in sheet)
        ok("요약에 서류 체크박스", "□" in sheet)
        page.emulate_media(media="print")
        page.wait_for_timeout(200)
        vis = page.evaluate("() => { const s=document.getElementById('print-sheet'); const rs=getComputedStyle(s); return {d: rs.display, w: s.getBoundingClientRect().width, hero: getComputedStyle(document.querySelector('.hero')).display}; }")
        ok("인쇄 모드: 요약만 표시", vis["d"] == "block" and vis["hero"] == "none", str(vis))
        ok("인쇄 폭 A4 이내", vis["w"] <= 760, str(vis["w"]))
        ok("인쇄 넘침 없음", page.evaluate("() => document.getElementById('print-sheet').scrollWidth <= document.getElementById('print-sheet').clientWidth + 1"))
        page.emulate_media(media="screen")
        page.wait_for_timeout(150)
        ok("화면 모드: 요약 숨김", page.evaluate("() => getComputedStyle(document.getElementById('print-sheet')).display") == "none")

        # ── 9-4. 조건 링크(해시) ─────────────────────────────
        page.goto(url + "#t=senior&a=67&i=80&h=single&s=1&c=&k=1&r=metro", wait_until="load")
        page.wait_for_timeout(600)
        st = page.evaluate(STATE_JS)
        age_val = page.eval_on_selector("#age", "e => e.value")
        ok("해시로 조건 복원(시니어 67세 80만)", age_val == "67" and any("기초연금" == c["name"] for c in st["cards"]),
           age_val + " / " + str([c["name"] for c in st["cards"]]))
        ok("링크 공유 버튼", page.locator("#share-btn").count() == 1)
        page.goto(url, wait_until="load")
        page.wait_for_timeout(600)

        # ── 10. 필터 ─────────────────────────────────────────
        page.click('[data-filter="loan"]')
        page.wait_for_timeout(120)
        bs = page.eval_on_selector_all("#cards > li.card", "els => els.map(e => e.dataset.bucket)")
        ok("필터(융자)", all(b == "loan" for b in bs) and len(bs) >= 1, str(bs))
        page.click('[data-filter="dv"]')
        page.wait_for_timeout(120)
        bs = page.eval_on_selector_all("#cards > li.card", "els => els.map(e => e.dataset.bucket)")
        ok("필터(감면·바우처)", all(b in ("discount", "voucher") for b in bs), str(bs))
        page.click('[data-filter="all"]')
        page.wait_for_timeout(100)

        # ── 11. 리셋 ─────────────────────────────────────────
        page.click("#reset")
        page.wait_for_timeout(180)
        st = page.evaluate(STATE_JS)
        ok("리셋 후 카드 복원", st["count"] >= 4, str(st["count"]))
        ok("리셋 후 소득 250", st["incomeField"] == "250", st["incomeField"])

        # ── 12. 개인정보·네트워크 ────────────────────────────
        leak = page.evaluate("() => ({ls: Object.keys(localStorage).length, ss: Object.keys(sessionStorage).length, ck: document.cookie})")
        ok("localStorage 0", leak["ls"] == 0, str(leak))
        ok("sessionStorage 0", leak["ss"] == 0)
        ok("cookie 0", leak["ck"] == "")
        ok("콘솔 오류 0", not errs, "; ".join(errs[:4]))
        ok("실패 요청 0", not failed, "; ".join(failed[:4]))
        outside = [u for u in ext if "cdn.jsdelivr.net" not in u]
        ok("외부 요청은 폰트뿐", not outside, "; ".join(outside[:4]))

        # ── 13. 정적 SEO/메타 ────────────────────────────────
        html = page.content()
        ok("canonical", 'rel="canonical" href="https://benefit.pickteller.com/"' in html)
        ok("og:image", 'property="og:image"' in html)
        ok("twitter:card", 'name="twitter:card"' in html)
        ok("JSON-LD 2개", html.count("application/ld+json") == 2)
        ok("면책 문구", "사전 자가진단" in html and "공식 서비스가 아닙니다" in html)
        ok("개인정보 0 문구", "저장·전송·쿠키 없음" in html or "서버로 보내지 않습니다" in html)
        ok("패밀리 칩 11개", page.locator(".pf-family .pf-tool").count() == 11, str(page.locator(".pf-family .pf-tool").count()))
        ok("현재 칩 표시", page.locator(".pf-family .pf-tool.is-here").count() == 1)
        page.close()

        # ── 14. 레이아웃: 7개 폭 × 2상태 ─────────────────────
        for w in WIDTHS:
            for label, age in (("기본", None), ("시니어", 68)):
                pg = br.new_page(viewport={"width": w, "height": 900})
                pg.goto(url + "?v=" + str(int(time.time())), wait_until="load")
                pg.wait_for_timeout(550)
                if age:
                    pg.evaluate("""(v) => { const a=document.getElementById('age'); a.value=v;
                                  a.dispatchEvent(new Event('input',{bubbles:true})); }""", age)
                    pg.wait_for_timeout(250)
                r = pg.evaluate(LAYOUT_JS)
                bad = []
                if r["sw"] > r["vw"] + 1:
                    bad.append(f"문서 넘침 {r['sw']}>{r['vw']}")
                for o in r["overflow"][:5]:
                    bad.append(f"넘침 {o['sel']} {o.get('right','')}{o.get('sw','')}")
                for o in r["clipped"][:5]:
                    bad.append(f"글자잘림 {o['sel']} '{o['text']}'")
                ok(f"레이아웃 {w}px ({label})", not bad, " | ".join(bad))
                pg.close()

        br.close()
    if server:
        server.shutdown()

    print(f"\n{'=' * 52}\n검사 {PASS + FAIL}건 — PASS {PASS} / FAIL {FAIL}")
    return 0 if FAIL == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
