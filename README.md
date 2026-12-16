# 혜택돋보기 (Benefit Lens)

2026년 정부지원금·복지혜택을 **대상 유형 · 나이 · 가구 소득** 세 가지로 판독해, 지금 신청할 수 있는 항목과 예상 금액·신청처·마감·1차 출처를 보여 주는 **0원 정적 웹도구**입니다.

- 라이브: **https://benefit.pickteller.com/** (구 GitHub Pages 주소는 새 도메인으로 301)
- 검색콘솔: 2026-12-16 등록·sitemap 제출·색인 요청 완료
- 운영: Pickteller Labs (딸깍공방 11번째 도구)
- 서버 없음 · DB 없음 · 입력값 전송/저장 0 (브라우저 메모리에서만 계산) · 쿠키·분석 도구 없음
- 외부 요청은 Pretendard 웹폰트 CDN 1건뿐

## 무엇을 판독하나 (20종)

| 유형 | 항목 |
|---|---|
| 소득·근로 | 근로장려금, 자녀장려금, 두루누리 사회보험료, 근로자 생활안정자금, 국민내일배움카드 |
| 사업·프리랜서 | 노란우산공제, 소상공인 정책자금(일반경영안정자금) |
| 청년 | 청년미래적금, 청년내일저축계좌, 국민취업지원제도 구직촉진수당, 청년월세 지원, 청년일자리도약장려금 |
| 시니어 | 기초연금, 노인일자리 및 사회활동 |
| 자녀·돌봄 | 부모급여, 아동수당, 첫만남이용권, 한부모가족 아동양육비 |
| 공통 | 문화누리카드, 국민기초생활보장 생계급여 |

## 정직성 원칙 (수정 시 반드시 유지)

1. **금액·소득기준·연령·기간은 1차 출처에서 확인한 값만** `assets/data.js`에 넣습니다. 확인하지 못한 지자체 금액은 만들지 않고 "지자체별 상이·공고 확인"으로 적습니다.
2. 입력만으로 판정할 수 없는 조건(재산 2.4억원, 무주택, 사업장 10인 미만, 취업경험 100일 등)은 **"확인 필요" 칩과 '공고·심사로 확인할 것'** 으로 남깁니다. 추정으로 채우지 않습니다.
3. 판정 요약은 **최대액 단순 합산**이며, 그 사실을 요약·면책·카드에 3중으로 표기합니다.
4. "합격 보장"·"무조건 지급" 같은 표현 금지. 최종 자격은 신청 기관 심사입니다.
5. 공공누리 1유형(출처 표시) 준수: 모든 항목에 출처 링크와 확인일(`2026-12-16`)을 표기합니다.
6. 개인정보 0: 서버 전송·쿠키·localStorage·분석 도구를 쓰지 않습니다. 이 원칙을 깨는 기능(저장, 로그인, 이메일 수집)은 넣지 않습니다.

## 파일 구조

```
index.src.html      # 템플릿 (<!--PF_FAMILY--> 자리에 패밀리 바 주입)
index.html          # 빌드 산출물 (직접 수정 금지)
assets/data.js      # 20종 데이터 + 2026 기준중위소득 + 유형 정의
assets/app.js       # 판정 엔진·렌더 (금액 계산 amountOf, 조건 판정 judge/GATES)
assets/app.css      # 디자인 토큰·레이아웃·반응형·인쇄
assets/favicon.svg  # 브랜드 마크
assets/og.png       # OG 이미지 1200×630 (tools/og_benefit.html 렌더)
build_benefit.py    # index.src.html → index.html (패밀리 바 11칩)
check_benefit.py    # 자체 검수 215항목 (데이터·시나리오·레이아웃·콘솔)
shots_benefit.py    # PC/모바일 스크린샷
```

## 갱신 절차

```bash
cd work/venture/benefit_lens
python3 build_benefit.py            # index.html 재생성
python3 check_benefit.py            # 215항목 검사 (전부 PASS여야 배포)
python3 shots_benefit.py            # 스크린샷 육안 확인
python3 check_benefit.py --live     # 라이브 검증
```

금액·기준이 바뀌면 `assets/data.js`의 해당 항목과 `checked`(맨 위)와 각 항목 `source`를 함께 갱신합니다. 분기 1회, 그리고 매년 1월(기준중위소득 고시)·5월(근로장려금 신청)·7월(노란우산 등 제도 변경)에 재확인합니다.

## 배포

- 저장소 `hjj33776-lgtm/benefit-lens`, `main` 루트, GitHub Pages(branch/main root).
- 커스텀 도메인 `benefit.pickteller.com` **연결 완료**(2026-12-16): 카페24 별칭 CNAME `benefit` → `hjj33776-lgtm.github.io`, `CNAME` 파일, Pages TLS 자동 발급, Enforce HTTPS(http→https 301). 구 github.io 주소는 새 도메인으로 301.

## 문의·오류 신고

`help@pickteller.com` (페이지 푸터에서 클릭 시 조립, 평문 노출 없음)
