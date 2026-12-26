#!/usr/bin/env python3
"""혜택돋보기 빌드 — index.src.html + brand_marks.py → index.html (패밀리 바 11칩 주입).

사용: python3 work/venture/benefit_lens/build_benefit.py
"""
from __future__ import annotations

import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))
from brand_marks import BRANDS, mark  # noqa: E402

TOOLS = [
    ("tax", "환급시계", "https://tax.pickteller.com/"),
    ("forms", "서식자판기", "https://forms.pickteller.com/"),
    ("quote", "견적방패", "https://quote.pickteller.com/"),
    ("payout", "정산저울", "https://payout.pickteller.com/"),
    ("seller", "팔면얼마", "https://seller.pickteller.com/"),
    ("homeshop", "진짜총액", "https://homeshop.pickteller.com/"),
    ("care", "효도영수증", "https://care.pickteller.com/"),
    ("stay", "요양갈림길", "https://stay.pickteller.com/"),
    ("pension", "연금 출발선", "https://pension.pickteller.com/"),
    ("chairstack", "ChairStack", "https://chairstack.pickteller.com/"),
    ("lens", "혜택돋보기", "https://benefit.pickteller.com/"),
    ("saju", "팔자나침반", "https://saju.pickteller.com/"),
    ("vitals", "건강계기판", "https://vitals.pickteller.com/"),
    ("imo", "이모딱지", "https://imo.pickteller.com/"),
    ("exit", "퇴사나침반", "https://exit.pickteller.com/"),
    ("lighthouse", "간병등대", "https://lighthouse.pickteller.com/"),
    ("jeonse", "전세문턱", "https://jeonse.pickteller.com/"),
    ("customs", "직구통관체크", "https://customs.pickteller.com/"),
    ("rental", "보편문턱", "https://rental.pickteller.com/"),
    ("alba", "알바보험돋보기", "https://alba.pickteller.com/"),
    ("relocate", "이전수당", "https://move.pickteller.com/"),
    ("implant", "임플란트 문턱", "https://implant.pickteller.com/"),
    ("hub", "딸깍공방", "https://pickteller.com/"),
]
HERE = "lens"


def family_bar(indent: str = "      ") -> str:
    rows = [f'{indent}<nav class="pf-family" aria-label="딸깍공방 무료 도구">']
    for key, name, url in TOOLS:
        if key == HERE:
            rows.append(
                f'{indent}  <a class="pf-tool is-here" aria-current="page" href="./" title="{name} — benefit.pickteller.com">'
                f'\n{indent}    <span class="pf-mark" aria-hidden="true">{mark(key, 30)}</span>'
                f'\n{indent}    <span class="pf-txt"><b>{name}</b><i>BENEFIT LENS</i></span>\n{indent}  </a>'
            )
        else:
            sub = BRANDS[key][1]
            rows.append(
                f'{indent}  <a class="pf-tool" target="_blank" rel="noopener" href="{url}" title="{name} — {url.split("//")[1].strip("/")}">'
                f'\n{indent}    <span class="pf-mark" aria-hidden="true">{mark(key, 30)}</span>'
                f'\n{indent}    <span class="pf-txt"><b>{name}</b><i>{sub}</i></span>\n{indent}  </a>'
            )
    rows.append(f"{indent}</nav>")
    return "\n".join(rows)


def main() -> int:
    src = (ROOT / "index.src.html").read_text(encoding="utf-8")
    if "<!--PF_FAMILY-->" not in src:
        raise SystemExit("index.src.html에 <!--PF_FAMILY--> 자리표시자가 없습니다")
    out = src.replace("<!--PF_FAMILY-->", family_bar())
    (ROOT / "index.html").write_text(out, encoding="utf-8")
    print(f"index.html 작성 완료 ({len(out):,}자, 패밀리 칩 {len(TOOLS)}개)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
