/* 혜택돋보기 — 2026년 1차 출처 확인 데이터 (v2: 지원 유형 분리·신청 상태·자녀 나이 세분화)
   모든 금액·소득기준·연령·기간은 아래 `source`의 공식 1차 출처에서 2026-12-16 확인.
   확인하지 못한 지자체 세부 금액은 값을 만들지 않고 "지자체별 상이"로 표기한다.

   bucket   : cash(통장 입금) | discount(보험료·세금 감면) | voucher(바우처) | asset(자산형성 매칭) | loan(융자) | training(훈련비)
   sumCash  : 요약의 '현금 지원' 합계에 넣을지 (조건부·차액·감면·바우처는 false)
   apply    : now(상시·진행) | upcoming(차기 모집) | closing(예산 소진 임박) | closed(2026 접수 종료) | seasonal(연중 특정 기간)
*/
window.BENEFIT_DATA = {
  checked: "2026-12-16",
  version: "2026.12.16b",

  /* 2026년 기준 중위소득 (보건복지부 고시 제2025-135호, 월·원) */
  median: { 1: 2564238, 2: 4199292, 3: 5359036, 4: 6494738, 5: 7556719, 6: 8555952, 7: 9515150 },
  median2027: { 1: 2736042, 2: 4480645, 3: 5718091, 4: 6929885, 5: 8063019, 6: 9129201, 7: 10152665 },

  buckets: {
    cash: { label: "현금", tone: "cash" },
    discount: { label: "감면·공제", tone: "voucher" },
    voucher: { label: "바우처", tone: "voucher" },
    asset: { label: "자산형성", tone: "saving" },
    loan: { label: "융자", tone: "loan" },
    training: { label: "훈련", tone: "training" }
  },

  applyState: {
    now: { label: "지금 신청", tone: "now" },
    upcoming: { label: "차기 모집", tone: "up" },
    closing: { label: "예산 소진 임박", tone: "soon" },
    closed: { label: "2026 접수 종료", tone: "off" },
    seasonal: { label: "연중 특정 기간", tone: "up" }
  },

  types: [
    { id: "worker", name: "직장인", desc: "근로소득·4대보험" },
    { id: "free", name: "프리랜서·1인사업자", desc: "사업소득·3.3% 원천징수" },
    { id: "small", name: "소상공인·자영업", desc: "사업자등록·직원 5인 미만" },
    { id: "youth", name: "청년", desc: "만 19~34세" },
    { id: "senior", name: "시니어·돌봄가구", desc: "65세 이상·자녀 양육" }
  ],

  programs: [
    /* 1. 근로장려금 */
    {
      id: "eitc",
      name: "근로장려금",
      org: "국세청",
      types: ["worker", "free", "small", "youth", "senior"],
      bucket: "cash",
      sumCash: true,
      apply: "upcoming",
      incomeBasis: "householdAnnual",
      amountText: "최대 330만원",
      payText: "연 1회(정기분)",
      deadlineText: "2027년 5월 정기신청(2026년 귀속)",
      headline: "일하는 저소득 가구에 현금 지급",
      conditions: [
        "2026년 부부합산 소득: 단독 2,200만 / 홑벌이 3,200만 / 맞벌이 4,400만원 미만",
        "가구원 전체 재산 2억 4,000만원 미만(1억 7,000만원 이상은 산정액의 50%만 지급)",
        "근로·사업·종교인소득이 있는 거주자(전문직 사업소득은 제외)",
        "최대 지급구간: 단독 연 400~900만원, 홑벌이 700~1,400만원"
      ],
      unknown: ["가구원 전체 재산 2.4억원 미만", "배우자 소득 유무(맞벌이 여부)"],
      docs: ["신분증", "본인 명의 계좌번호", "가족관계증명서(주민센터 신청 시)", "위임장(대리 신청 시)"],
      source: { label: "국세청 「2026년 근로·자녀장려금 제도안내」", url: "https://www.nts.go.kr/nts/na/ntt/selectNttInfo.do?bbsId=1028&mi=2201&nttSn=1354576" },
      source2: { label: "국세청 보도자료(2026.9.1)", url: "https://www.nts.go.kr/nts/na/ntt/selectNttInfo.do?bbsId=1028&mi=2201&nttSn=1354576" },
      closeNote: "2027.5.1~5.31 정기신청(모집 기간은 국세청 공지 확인)",
      note: "표시 금액은 최대치입니다. 최대 지급구간을 벗어나면 금액이 줄고 소득 상한에 가까울수록 0원에 가까워집니다. 최대액·소득요건 확대(단독 180만·2,600만 / 홑벌이 310만·3,700만 / 맞벌이 360만·5,200만)는 2026년 12월 2일 국회 본회의를 통과해 2027년 귀속분부터 적용됩니다. 반기 신청은 2027년 9월, 정기 신청은 2028년 5월분부터 반영되며 정확한 시점은 국세청 공지로 확인해야 합니다.",
      applyUrl: "https://www.hometax.go.kr/",
      applyLabel: "홈택스"
    },

    /* 2. 자녀장려금 */
    {
      id: "ctc",
      name: "자녀장려금",
      org: "국세청",
      types: ["worker", "free", "small", "youth", "senior"],
      bucket: "cash",
      sumCash: true,
      apply: "upcoming",
      incomeBasis: "householdAnnual",
      needChild: true,
      childMax: 18,
      amountText: "자녀 1인당 최대 100만원",
      payText: "연 1회(근로장려금과 함께)",
      deadlineText: "2027년 5월 정기신청(2026년 귀속)",
      headline: "18세 미만 자녀를 둔 저소득 가구",
      conditions: [
        "18세 미만 부양자녀가 있을 것",
        "부부합산 소득 7,000만원 미만",
        "재산 2억 4,000만원 미만(근로장려금과 동일)",
        "연말정산 자녀세액공제를 받은 금액은 차감"
      ],
      unknown: ["가구원 전체 재산 2.4억원 미만", "자녀세액공제 수령액"],
      docs: ["신분증", "본인 명의 계좌번호", "가족관계증명서(주민센터 신청 시)"],
      source: { label: "국세청 「2026년 근로·자녀장려금 제도안내」", url: "https://www.nts.go.kr/nts/na/ntt/selectNttInfo.do?bbsId=1028&mi=2201&nttSn=1354576" },
      note: "최소 50만원에서 최대 100만원까지 소득 구간에 따라 차등 지급됩니다.",
      applyUrl: "https://www.hometax.go.kr/",
      applyLabel: "홈택스"
    },

    /* 3. 두루누리 */
    {
      id: "durunuri",
      name: "두루누리 사회보험료 지원",
      org: "근로복지공단·국민연금공단",
      types: ["worker", "small", "youth", "senior"],
      bucket: "discount",
      sumCash: false,
      apply: "now",
      incomeBasis: "personalMonthly",
      amountText: "보험료의 80%, 1인당 월 최대 21만 2,520원",
      payText: "최대 36개월",
      deadlineText: "상시 신청(사업장 단위)",
      headline: "10인 미만 사업장 신규가입 근로자의 4대보험료",
      conditions: [
        "근로자 10명 미만 사업장 + 월 평균보수 270만원 미만",
        "지원 신청일 직전 1년간 국민연금·고용보험 가입 이력이 없는 신규가입자",
        "신청 연도 전년도 재산 과세표준 6억원 이상 또는 종합소득 4,300만원 이상은 제외",
        "사업주 본인 보험료는 제외"
      ],
      unknown: ["사업장 근로자 수 10인 미만", "직전 1년 가입 이력 없음"],
      docs: ["사업자등록증 사본", "근로자 명부(성명·주민번호·보수)", "보험료 지원 신청서"],
      source: { label: "4대사회보험 정보연계센터 「두루누리 보험료 지원」", url: "https://www.4insure.or.kr/ptl/totalinfo/tab02/page01.html" },
      source2: { label: "보건복지부 「2026년 국민연금 보험료율 9.5%」", url: "https://www.mohw.go.kr/board.es?act=view&bid=0027&cg_code=&list_no=1488390&mid=a10503000000" },
      note: "상한 예시는 월보수 230만원 기준입니다(보수 상한 계산 방식은 공단 확인 필요). 2026년 국민연금 9.5%(사업주·근로자 각 4.75%), 고용보험 근로자 0.9%·사업주 1.15%로 계산하면 근로자 몫 월 103,960원·사업주 몫 월 108,560원입니다. 4대보험 정보연계센터 안내의 상한(203,320원)은 9% 요율 기준이라 2026년 요율로 다시 계산했습니다.",
      applyUrl: "https://www.4insure.or.kr/",
      applyLabel: "4대보험 정보연계센터"
    },

    /* 4. 근로자 생활안정자금 */
    {
      id: "living-loan",
      name: "근로자 생활안정자금",
      org: "근로복지공단",
      types: ["worker", "free", "youth", "senior"],
      bucket: "loan",
      sumCash: false,
      apply: "now",
      incomeBasis: "personalMonthly",
      amountText: "최대 2,000만원 (연 1.5%)",
      payText: "1년 거치 3~4년 분할상환",
      deadlineText: "상시 신청(예산 소진 시 마감)",
      headline: "의료비·혼례비·장례비·자녀양육비·노부모부양비 저리 융자",
      conditions: [
        "소속 사업장 3개월 이상 재직(특수형태근로종사자·1인 자영업자 포함)",
        "월평균소득 268만원 이하(2026년 기준, 3인 가구 중위 50%)",
        "용도별 한도: 의료비·장례비 1,000만 / 혼례비 1,250만 / 자녀양육비·노부모부양비 2,000만 / 소액생계비 200만원",
        "신용보증료 연 0.9% 별도"
      ],
      unknown: ["용도별 사유 발생", "신용보증 심사"],
      docs: ["신분증", "재직증명서(3개월 이상)", "원천징수영수증·소득증빙", "용도 증빙(진단서·청첩장·사망진단서 등)", "통장 사본"],
      source: { label: "정부24 「근로자 생활안정자금 융자」", url: "https://www.gov.kr/portal/service/serviceInfo/B49000100006" },
      note: "융자이므로 받은 돈을 갚아야 합니다. 합계 한도 2,000만원이며 고용위기지역 등은 3,000만원까지 적용됩니다.",
      applyUrl: "https://www.comwel.or.kr/",
      applyLabel: "근로복지넷"
    },

    /* 5. 국민내일배움카드 */
    {
      id: "naeil-card",
      name: "국민내일배움카드",
      org: "고용노동부",
      types: ["worker", "free", "small", "youth", "senior"],
      bucket: "training",
      sumCash: false,
      apply: "now",
      incomeBasis: "none",
      minAge: 15,
      maxAge: 74,
      amountText: "5년간 300만원 (+200만원)",
      payText: "훈련비 결제 시 차감",
      deadlineText: "상시 발급",
      headline: "직업훈련 수강료를 카드로 지원",
      conditions: [
        "만 15세 이상 75세 미만",
        "공무원·사립학교 교직원, 만 75세 이상, 생계급여 수급자(조건부 수급자·조건부과 유예자는 가능) 제외",
        "대규모기업 45세 미만 월 임금 300만원 이상자, 월 소득 500만원 이상 특수형태근로종사자 제외",
        "사업자등록 1년 미만이거나 연매출 4억원 이상인 자영업자 제외",
        "훈련비의 15~55%는 본인 부담(취약계층은 면제·경감)"
      ],
      unknown: ["소속 기업 규모", "재학 여부", "사업기간·매출"],
      docs: ["신분증", "재학증명서(재학생인 경우)"],
      source: { label: "고용24 「국민내일배움카드 발급안내」", url: "https://www.work24.go.kr/hr/h/a/1100/selectIssuGdun.do" },
      source2: { label: "국민내일배움카드 운영규정(고시 제2026-39호)", url: "https://law.go.kr/admRulInfoR.do?admRulSeq=2100000279150&chrClsCd=010201" },
      note: "기본 300만원을 다 쓰면 기간제·단시간·일용근로자, 기초생활수급자·차상위, 장애인, 한부모 등은 200만원을 추가로 받을 수 있습니다(총 500만원 한도). 2026-12-22 정부 「2027 경제정책방향」에서 국민내일배움카드와 평생교육이용권을 통합한 '국민역량계좌제' 신설을 발표했습니다(지원 금액·지급 방식은 2027년 상반기 발표 예정).",
      applyUrl: "https://www.work24.go.kr/",
      applyLabel: "고용24"
    },

    /* 6. 노란우산공제 */
    {
      id: "yellow-umbrella",
      name: "노란우산공제",
      org: "중소기업중앙회",
      types: ["free", "small"],
      bucket: "discount",
      sumCash: false,
      apply: "now",
      incomeBasis: "none",
      amountText: "소득공제 연 200만~600만원",
      payText: "월 5만~150만원 납입(연 1,800만원)",
      deadlineText: "상시 가입",
      headline: "퇴직금 없는 사업자의 절세·노후 적립",
      conditions: [
        "소기업·소상공인 대표자, 사업소득이 확인되는 프리랜서(무등록 포함)",
        "유흥주점·무도장·카지노 등 일부 업종 제외",
        "소득공제 한도: 사업소득금액 4,000만원 이하 600만 / 4,000만~6,000만 500만 / 6,000만~1억 400만 / 1억 초과 200만원",
        "공제금은 압류 금지, 연 단위 복리"
      ],
      unknown: ["업종 제한", "사업소득금액 구간"],
      docs: ["사업자등록증 또는 사업소득 증빙", "신분증", "자동이체 계좌"],
      source: { label: "노란우산 「소득공제 안내」", url: "https://www.8899.or.kr/cmnsCnts/view?menuId=C080402000" },
      source2: { label: "조세특례제한법 제86조의3", url: "https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1000026956" },
      note: "2026년 7월 1일 납입분부터 분기 300만원 한도가 폐지되고 연 1,800만원으로 바뀌었습니다(월 5만~150만원). 소득공제는 세금을 줄이는 금액이 아니라 과세소득에서 빼주는 금액이며, 공제금 수령 시 퇴직소득으로 과세됩니다.",
      applyUrl: "https://www.8899.or.kr/",
      applyLabel: "노란우산"
    },

    /* 7. 소상공인 정책자금 */
    {
      id: "sbiz-fund",
      name: "소상공인 정책자금(일반경영안정자금)",
      org: "소상공인시장진흥공단",
      types: ["small"],
      bucket: "loan",
      sumCash: false,
      apply: "closing",
      incomeBasis: "none",
      amountText: "연 7,000만원 (4분기 연 4.72%)",
      payText: "5년(거치 2년 포함)",
      deadlineText: "분기별 접수·예산 소진 시 마감",
      headline: "업력과 무관한 소상공인 운전자금",
      conditions: [
        "소상공인기본법상 소상공인(상시근로자 5명 미만, 제조·건설·운수·광업은 10명 미만)",
        "대출금리 = 정책자금 기준금리 + 0.6%p (2026년 4분기 연 4.72%)",
        "보증서부 대리대출 — 소진공 확인서 → 지역신용보증재단 보증 → 은행 심사",
        "기업당 운전자금 5억원 한도 내"
      ],
      unknown: ["보증기관·은행 심사", "당분기 예산 잔여"],
      docs: ["사업자등록증", "부가가치세 과세표준증명", "매출 증빙(카드·현금영수증)", "대표자 신분증", "지역신용보증재단 보증 상담"],
      source: { label: "소상공인정책자금 누리집", url: "https://ols.semas.or.kr/" },
      source2: { label: "기업마당 「2026년 소상공인 정책자금 융자사업」 공고", url: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000119015" },
      closeDate: "2026-12-23",
      closeNote: "2026년 4분기 지원대상 확인서 유효기간",
      note: "확인서는 대출을 보증하지 않습니다. 2026년 4분기 대리대출 접수는 예산 소진으로 대부분 마감되었고(지원대상 확인서 유효 2026.12.23), 다음 접수는 2027년 융자공고(12월 중순 이후 공지)를 확인해야 합니다.",
      applyUrl: "https://ols.semas.or.kr/",
      applyLabel: "소상공인정책자금"
    },

    /* 8. 청년미래적금 */
    {
      id: "youth-future",
      name: "청년미래적금",
      org: "서민금융진흥원·금융위원회",
      types: ["youth", "worker", "free", "small"],
      youthOnly: true,
      bucket: "asset",
      sumCash: false,
      apply: "upcoming",
      incomeBasis: "personalAnnual",
      incomeMax: 75000000,
      ageMin: 19,
      ageMax: 34,
      amountText: "기여금 6% (우대형 12%)",
      payText: "월 최대 50만원, 3년 만기",
      deadlineText: "3차 모집 2027년(예산 확정 후)",
      headline: "청년 목돈 — 정부기여금 + 이자 비과세",
      conditions: [
        "만 19~34세(병역 이행기간 최대 6년 차감)",
        "총급여 7,500만원(종합소득 6,300만원) 이하 또는 연매출 3억원 이하 소상공인 + 가구 중위소득 200% 이하",
        "일반형 6%: 총급여 6,000만원(종합소득 4,800만원) 이하 또는 연매출 3억원 이하 소상공인",
        "우대형 12%: 총급여 3,600만원(종합소득 2,600만원) 이하 중소기업 재직·신규취업(가구 중위 150% 이하) 또는 연매출 1억원 이하 소상공인",
        "맞벌이 2인 가구는 중위소득 특례(일반형 250%·우대형 200%) 적용",
        "총급여 6,000만~7,500만원은 기여금 없이 이자 비과세만"
      ],
      unknown: ["가구 중위 200% 이하(가구 구성 전체 소득)", "금융소득종합과세 이력", "중소기업 재직·신규취업 요건"],
      docs: ["신분증", "소득금액증명원 또는 건강보험 자격득실확인서", "가구원 소득 증빙(원가구 포함)", "병역 복무 증명(해당 시)", "통장 사본"],
      source: { label: "서민금융진흥원 「청년미래적금」", url: "https://www.kinfa.or.kr/financialProduct/youthFutureSavings.do" },
      source2: { label: "금융위원회 「청년미래적금 2차 가입 신청」(2026.9.16)", url: "https://www.fsc.go.kr/po010106/87726" },
      note: "2026년 1차(6월)·2차(10월) 모집은 끝났고, 3차는 2027년 예산 확정 후 대상 확대와 함께 진행될 예정입니다. 2026-12-22 정부 「2027 경제정책방향」에서 소득요건을 폐지하고 우대형 지원비율을 12%→15%(비수도권 중소기업 재직자 25%)로 확대하겠다고 발표해, 3차 모집 공고에서 확정 내용을 확인해야 합니다. 청년도약계좌는 2025년 12월 31일로 신규 가입이 종료됐습니다.",
      applyUrl: "https://www.kinfa.or.kr/financialProduct/youthFutureSavings.do",
      applyLabel: "서민금융진흥원"
    },

    /* 9. 청년내일저축계좌 */
    {
      id: "youth-savings",
      name: "청년내일저축계좌",
      org: "보건복지부·한국자활복지개발원",
      types: ["youth", "worker", "free"],
      youthOnly: true,
      bucket: "asset",
      sumCash: false,
      apply: "upcoming",
      incomeBasis: "median",
      medianMax: 50,
      ageMin: 15,
      ageMax: 39,
      amountText: "정부지원 3년 1,080만원",
      payText: "본인 월 10만~50만원 + 정부 월 30만원",
      deadlineText: "2027년 5월 모집 예정",
      headline: "저소득 청년의 3년 자산형성",
      conditions: [
        "만 15~39세",
        "기준 중위소득 50% 이하(2026년 1인 128만 2,119원)",
        "월 근로·사업소득 10만원 이상",
        "3년 유지 + 자립역량교육 10시간 + 자금활용계획서 제출 시 전액 지급"
      ],
      unknown: ["소득인정액(재산 환산)", "근로활동 지속"],
      docs: ["신분증", "근로·사업소득 증빙(근로계약서·급여명세서)", "가구원 소득·재산 확인서", "통장 사본"],
      source: { label: "보건복지부 「2026년 청년내일저축계좌 신규 모집」", url: "https://blog.bokjiro.go.kr/1829" },
      source2: { label: "보건복지부 「자산형성지원사업」", url: "https://www.mohw.go.kr/menu.es?mid=a10708020400" },
      note: "만기 1,440만원은 정부지원 1,080만원(월 30만원×36개월)과 본인 저축 360만원(월 10만원 기준)을 합한 금액입니다. 본인 저축을 늘리면 만기 금액도 늘어납니다.",
      applyUrl: "https://www.bokjiro.go.kr/",
      applyLabel: "복지로"
    },

    /* 10. 국민취업지원제도 */
    {
      id: "kua",
      name: "국민취업지원제도 구직촉진수당",
      org: "고용노동부",
      types: ["worker", "free", "youth", "small", "senior"],
      bucket: "cash",
      sumCash: false,
      apply: "now",
      incomeBasis: "median",
      medianMax: 60,
      youthMedianMax: 120,
      ageMax: 69,
      amountText: "월 60만원 × 6개월",
      payText: "6개월(최대 1년 연장)",
      deadlineText: "상시 신청(예산 소진 시 조기 마감)",
      headline: "미취업 구직자 생계비 + 취업지원",
      conditions: [
        "만 15~69세 미취업 구직자(주 30시간 미만·사업소득 월 250만원 미만은 참여 가능)",
        "Ⅰ유형: 가구 중위소득 60% 이하(청년 120%), 재산 4억원(청년 5억원) 이하",
        "본인 월평균 소득이 1인 가구 중위 60%(153만 8,543원)를 넘으면 참여 불가",
        "최근 2년 내 취업경험 100일(800시간) 이상 — 청년은 경력 없어도 선발형 신청 가능",
        "부양가족 1인당 월 10만원 추가(최대 40만원)"
      ],
      unknown: ["재산 4억원(청년 5억원) 이하", "최근 2년 취업경험 100일", "구직급여 수급 이력", "실제 미취업 상태"],
      docs: ["신분증", "고용24 구직신청", "가족관계증명서", "소득·재산 확인서(신고서)"],
      source: { label: "고용24 「국민취업지원제도」", url: "https://www.work24.go.kr/ua/z/z/1300/selectEmssRqutIntro.do?intro=1" },
      source2: { label: "정부24 「국민취업지원제도」", url: "https://www.gov.kr/portal/rcvfvrSvc/dtlEx/149200005007" },
      note: "생계급여 수급자, 구직급여 수급 중이거나 종료 후 6개월이 지나지 않은 사람은 참여할 수 없습니다. 취업 후 6개월·12개월 근속 시 취업성공수당 50만·100만원이 별도로 있습니다. 수당은 취업활동계획 이행 보고 때마다 지급됩니다.",
      applyUrl: "https://www.work24.go.kr/",
      applyLabel: "고용24"
    },

    /* 11. 청년월세 지원 */
    {
      id: "youth-rent",
      name: "청년월세 지원",
      org: "국토교통부",
      types: ["youth", "worker", "free"],
      youthOnly: true,
      bucket: "cash",
      sumCash: false,
      apply: "upcoming",
      incomeBasis: "median",
      medianMax: 60,
      incomeFactor: 0.7,
      ageMin: 19,
      ageMax: 34,
      amountText: "월 최대 20만원 × 24개월",
      payText: "월 20만원(최대 480만원)",
      deadlineText: "2027년 상반기 모집 예정",
      headline: "부모와 따로 사는 무주택 청년의 월세",
      conditions: [
        "만 19~34세, 부모와 별도 거주 무주택",
        "청년가구 중위소득 60% 이하 + 원가구 중위소득 100% 이하",
        "청년가구 재산 1억 2,200만원, 원가구 4억 7,000만원 이하",
        "보증금 5,000만원·월세 60만원 이하 주택(환산 70만원 이하까지 허용) — 2026년 공고 기준",
        "30세 이상·혼인 등으로 별도보장가구로 인정되면 원가구 소득은 보지 않음"
      ],
      unknown: ["원가구 소득·재산", "무주택·임대차 요건"],
      docs: ["임대차계약서", "주민등록등본(전입일 확인)", "청년·원가구 소득금액증명원", "가족관계증명서", "통장 사본"],
      source: { label: "복지로 「2026년 청년월세 지원 신청 안내」", url: "https://www.bokjiro.go.kr/ssis-tbu/cms/pc/customer/notice/1309500_1141.html" },
      source2: { label: "정부24 「청년월세 지원」", url: "https://www.gov.kr/portal/service/serviceInfo/161300000099" },
      closeNote: "2026.3.30~5.29 접수 종료 · 2027년 상반기 재모집",
      note: "2024년 한시 특별지원에서는 보증금·월세 거주요건을 폐지했으므로 2027년 공고에서 다시 확인해야 합니다. 2027년 모집의 세부 기준·지원금액은 확정 전이지만, 2026-12-22 정부 「2027 경제정책방향」에서 청년월세 특별지원 소득요건을 기준중위소득 60%→100%로 완화하겠다고 발표했습니다. 이 도구는 2026년 공고 기준으로 판정하고 현금 합계에는 넣지 않았습니다. 2026년 신청은 3월 30일~5월 29일에 끝났습니다. 2027년 모집은 복지로 공지로 확인해야 하며, 지역별 선정 인원이 달라 배점 경쟁이 있습니다.",
      applyUrl: "https://www.bokjiro.go.kr/",
      applyLabel: "복지로"
    },

    /* 12. 청년일자리도약장려금 */
    {
      id: "youth-job",
      name: "청년일자리도약장려금",
      org: "고용노동부",
      employer: true,
      types: ["youth", "worker"],
      youthOnly: true,
      bucket: "cash",
      sumCash: false,
      apply: "closing",
      incomeBasis: "none",
      ageMin: 15,
      ageMax: 34,
      amountText: "기업 720만원 + 청년 근속인센티브 최대 720만원",
      payText: "기업 1년 / 청년 2년(비수도권)",
      deadlineText: "지역별 예산 소진 시 마감",
      headline: "청년을 정규직 채용한 사업주와 청년에게",
      conditions: [
        "5인 이상 우선지원대상기업이 정규직 채용 후 6개월 이상 고용 유지",
        "수도권은 취업애로청년(4개월 이상 실업, 고졸 이하 등) 요건 필요",
        "비수도권은 청년이면 요건 확대(일반 480만 / 우대 600만 / 특별 720만원)",
        "원칙은 청년 채용 전 기업이 고용24에서 참여 신청, 기업 신청일 이전 3개월 내 채용한 청년도 인정"
      ],
      unknown: ["기업의 참여 신청 여부", "취업애로청년 요건", "지역 구분"],
      docs: ["사업자등록증(기업)", "근로계약서", "4대보험 가입자 명부", "청년 신분증"],
      source: { label: "고용노동부 「2026년 청년일자리도약장려금」", url: "https://www.korea.kr/multi/visualNewsView.do?newsId=148961581" },
      source2: { label: "고용24 청년일자리도약장려금", url: "https://www.work24.go.kr/" },
      note: "지원금은 1차적으로 기업에 지급됩니다. 청년 몫은 비수도권 근속인센티브(6·12·18·24개월차 120~180만원)로, 수도권은 청년 직접 지원이 없습니다. 이 도구는 이 항목을 현금 합계에 넣지 않습니다.",
      applyUrl: "https://www.work24.go.kr/",
      applyLabel: "고용24"
    },

    /* 13. 기초연금 */
    {
      id: "basic-pension",
      name: "기초연금",
      org: "보건복지부",
      types: ["senior"],
      bucket: "cash",
      sumCash: true,
      apply: "now",
      incomeBasis: "none",
      ageMin: 65,
      pensionCap: true,
      amountText: "월 최대 34만 9,700원",
      payText: "매월 25일",
      deadlineText: "상시 신청(생일 전월부터)",
      headline: "65세 이상 저소득 노인의 매월 연금",
      conditions: [
        "만 65세 이상, 대한민국 국적",
        "소득인정액 단독 247만원 / 부부 395만 2,000원 이하",
        "공무원·사학·군인연금 수급권자(배우자 포함)는 원칙 제외",
        "국민연금 가입기간·수급액에 따라 감액될 수 있음"
      ],
      unknown: ["소득인정액(재산 환산)", "직역연금 수급 여부"],
      docs: ["신분증", "통장 사본", "가족관계증명서(배우자 확인)"],
      source: { label: "보건복지부 「2026년 기초연금 선정기준액」", url: "https://www.mohw.go.kr/board.es?act=view&bid=0027&list_no=1488478&mid=a10503000000" },
      source2: { label: "정부24 「기초연금」", url: "https://www.gov.kr/portal/service/serviceInfo/SSE000000170" },
      note: "부부가구 최대 559,520원입니다. 소득인정액은 근로소득·연금소득에 재산 환산액을 더해 계산하므로, 집이 있어도 기준 이하면 받을 수 있습니다. 2026-12-22 정부 「2027 경제정책방향」에서 2027년 4월 저소득층 하위 30%에 추가 지원하고, 7월부터 저소득층 하위 45%의 직역연금 수급자와 배우자까지 지급을 확대하겠다고 발표했습니다(기준·금액은 후속 고시 확인).",
      applyUrl: "https://www.bokjiro.go.kr/",
      applyLabel: "복지로"
    },

    /* 14. 노인일자리 */
    {
      id: "senior-job",
      name: "노인일자리 및 사회활동",
      org: "보건복지부·한국노인인력개발원",
      types: ["senior"],
      bucket: "cash",
      sumCash: true,
      apply: "seasonal",
      incomeBasis: "none",
      pensionCap: true,
      ageMin: 60,
      amountText: "월 29만원(공익활동) / 월 76만 1,000원(사회서비스형)",
      payText: "11개월(공익) / 10개월(사회서비스)",
      deadlineText: "매년 11~12월 집중 모집 + 수행기관 수시",
      headline: "어르신 공익활동·사회서비스 일자리",
      conditions: [
        "공익활동: 65세 이상 기초연금 수급자, 월 30시간",
        "사회서비스형: 65세 이상(일부 60세), 월 60시간",
        "생계급여 수급자·건강보험 직장가입자·장기요양 1~5등급은 참여 제한",
        "소득·활동역량·경력 기준 고득점자 순 선발"
      ],
      unknown: ["기초연금 수급 여부", "건강보험 자격", "수행기관 모집 상황"],
      docs: ["신분증", "주민등록등본", "기초연금 수급 확인(해당 시)"],
      source: { label: "보건복지부 「2026년 노인일자리 참여자 모집」", url: "https://www.mohw.go.kr/board.es?act=view&bid=0027&list_no=1488037&mid=a10503000000" },
      source2: { label: "노인일자리 여기", url: "https://www.seniorro.or.kr/" },
      note: "2026년 사업은 공익활동 709천 개·사회서비스형 197천 개 등 총 115만 2천 개 규모입니다. 급여는 사업유형·수행기관에 따라 조금씩 다르고, 생계급여 수급자는 참여할 수 없습니다.",
      applyUrl: "https://www.seniorro.or.kr/",
      applyLabel: "노인일자리 여기"
    },

    /* 15. 부모급여 */
    {
      id: "parent-benefit",
      name: "부모급여",
      org: "보건복지부",
      types: ["worker", "free", "small", "youth", "senior"],
      needChild: true,
      childMax: 2,
      bucket: "cash",
      sumCash: true,
      apply: "now",
      incomeBasis: "none",
      amountText: "0세 월 100만원 / 1세 월 50만원",
      payText: "매월 25일",
      deadlineText: "출생 60일 내 신청 시 출생월부터 소급",
      headline: "만 2세 미만 모든 아동의 양육비",
      conditions: [
        "만 2세 미만(0~23개월) 아동",
        "소득·재산 기준 없음(보편 지급)",
        "어린이집 이용 시 보육료 차감 후 차액만 현금(0세 41만 6,000원, 1세 차액 없음)",
        "출생일부터 60일 이내 신청해야 출생월부터 소급"
      ],
      unknown: ["자녀의 정확한 개월 수(0세·1세 구분)", "어린이집 이용 여부"],
      docs: ["출생증명서 또는 가족관계증명서", "신분증", "통장 사본", "보육료 지원 신청(어린이집 이용 시)"],
      source: { label: "보건복지부 「2026년 부모급여, 이렇게 지원합니다」", url: "https://www.korea.kr/news/policyFocusView.do?newsId=148957936" },
      source2: { label: "보건복지부 「부모급여 지급」", url: "https://www.mohw.go.kr/menu.es?mid=a10711030600" },
      note: "2026년 금액은 전년과 같습니다. 0세와 1세의 금액이 다르니 자녀 나이를 0세·1세로 나눠 선택하세요. 2026-12-02 국회 예산 확정으로 2027년 1월 1일 이후 출생아부터 아동기본수당·아이맞이지원금으로 통합 개편됩니다(2027년 7월 시행, 1~6월 출생아는 기존 급여를 받은 뒤 차액 정산). 올해까지 태어난 0~1세는 지금 금액(0세 100만·1세 50만원)이 계속 적용됩니다.",
      applyUrl: "https://www.bokjiro.go.kr/",
      applyLabel: "복지로"
    },

    /* 16. 아동수당 */
    {
      id: "child-allowance",
      name: "아동수당",
      org: "보건복지부",
      types: ["worker", "free", "small", "youth", "senior"],
      needChild: true,
      childMax: 9,
      bucket: "cash",
      sumCash: true,
      apply: "now",
      incomeBasis: "none",
      amountText: "월 10만원 (+지역 추가 최대 2만원)",
      payText: "매월 25일",
      deadlineText: "상시 신청(9세 미만)",
      headline: "9세 미만 아동 양육 가구",
      conditions: [
        "2026년 기준 만 9세 미만 아동",
        "소득·재산 기준 없음",
        "비수도권 +5,000원, 인구감소 우대지역 +1만원, 특별지역 +2만원",
        "인구감소지역에서 지역사랑상품권으로 받으면 1만원 추가"
      ],
      unknown: ["거주 지역 분류", "지자체 조례 시행 여부"],
      docs: ["신분증", "가족관계증명서", "통장 사본"],
      source: { label: "복지로 「아동수당 대상·금액 확대 시행」", url: "https://blog.bokjiro.go.kr/1815" },
      note: "2026년 3월 아동수당법 개정으로 8세 미만에서 9세 미만으로 넓어졌고, 2030년까지 13세 미만으로 매년 1세씩 확대됩니다. 지역 추가금(5천~2만원)의 구체 금액은 시행령·고시와 지자체 조례로 정해져 거주지 확인이 필요합니다. 2027년 1월 1일 이후 출생아부터는 아동기본수당(13세 미만, 기본지역 월 20만원·우대지역 월 30만원 — 절반은 지역사랑상품권, 가정보육 0~1세 월 30만원 추가)으로 개편됩니다(2026-12-02 국회 예산 확정, 7월 시행). 이미 태어난 아동은 기존 아동수당을 계속 받습니다.",
      applyUrl: "https://www.bokjiro.go.kr/",
      applyLabel: "복지로"
    },

    /* 17. 첫만남이용권 */
    {
      id: "first-meet",
      name: "첫만남이용권",
      org: "보건복지부",
      types: ["worker", "free", "small", "youth", "senior"],
      needChild: true,
      childMax: 2,
      bucket: "voucher",
      sumCash: false,
      apply: "now",
      incomeBasis: "none",
      amountText: "첫째 200만원 / 둘째 이상 300만원",
      payText: "1회(국민행복카드 포인트)",
      deadlineText: "출생일부터 2년 내 신청·사용",
      headline: "출생아 1인당 1회 지급",
      conditions: [
        "2024년 이후 출생아, 출생일부터 2년 이내",
        "출생순위 기준(첫째 200만원, 둘째 이상 300만원)",
        "이미 지급받은 아동은 제외",
        "국민행복카드 바코드 포인트로 지급, 유흥·사행·레저 일부 업종 사용 불가"
      ],
      unknown: ["출생순위(첫째·둘째)", "이미 지급받았는지 여부"],
      docs: ["출생증명서", "신분증", "국민행복카드"],
      source: { label: "정부24 「첫만남이용권」", url: "https://www.gov.kr/portal/service/serviceInfo/135200000001" },
      source2: { label: "복지로 「첫만남이용권」", url: "https://www.bokjiro.go.kr/" },
      note: "만 2세(24~35개월)는 출생일로부터 2년을 넘기면 신청·사용할 수 없어 제외했습니다. 2026-12-02 국회 예산 확정으로 2027년 1월 1일 이후 출생아부터는 아이맞이지원금(첫째 1,000만원·둘째 1,200만원·셋째 이상 1,500만원, 우대지역 +500만원, 4회 분할)으로 개편됩니다(7월 시행, 1~6월 출생아는 차액 정산). 바우처라서 현금 합계에는 넣지 않습니다.",
      applyUrl: "https://www.bokjiro.go.kr/",
      applyLabel: "복지로"
    },

    /* 18. 한부모가족 아동양육비 */
    {
      id: "single-parent",
      name: "한부모가족 아동양육비",
      org: "성평등가족부",
      types: ["worker", "free", "small", "youth", "senior"],
      singleParent: true,
      needChild: true,
      childMax: 18,
      bucket: "cash",
      sumCash: true,
      apply: "now",
      incomeBasis: "median",
      medianMax: 65,
      amountText: "자녀 1인당 월 23만원",
      payText: "매월",
      deadlineText: "연중 상시 신청",
      headline: "저소득 한부모가족 자녀 양육비",
      conditions: [
        "18세 미만 자녀(고등학교 재학 시 고3 12월까지, 22세 미만)를 양육하는 한부모·조손가족",
        "소득인정액 기준 중위소득 65% 이하(2026년 2인 272만 9,540원)",
        "35세 이상 미혼 한부모·조손가족의 5세 이하 아동은 월 10만원 추가",
        "청소년 한부모(24세 이하)는 2세 미만 40만원·2세 이상 37만원"
      ],
      unknown: ["소득인정액", "한부모가족증명 요건"],
      docs: ["신분증", "가족관계증명서", "소득·재산 확인서", "재학증명서(고등학교 재학 시)", "통장 사본"],
      source: { label: "성평등가족부 「한부모가족 자녀양육 지원」", url: "https://www.mogef.go.kr/sp/fam/sp_fam_f006.do?pageCd=WL0401050000&siteGubun=welfare" },
      source2: { label: "성평등가족부 고시 제2025-13호", url: "https://www.law.go.kr/LSW/flDownload.do?flSeq=160765685" },
      note: "초·중·고 자녀는 학용품비 연 10만원이 별도로 있습니다. 2026년부터 지원대상이 중위 65%로 확대되고 금액이 인상됐습니다.",
      applyUrl: "https://www.bokjiro.go.kr/",
      applyLabel: "복지로"
    },

    /* 19. 문화누리카드 */
    {
      id: "culture-card",
      name: "문화누리카드",
      org: "문화체육관광부",
      types: ["worker", "free", "small", "youth", "senior"],
      bucket: "voucher",
      sumCash: false,
      apply: "closed",
      incomeBasis: "median",
      medianMax: 50,
      minAge: 6,
      amountText: "연 15만원 (+생애주기 1만원)",
      payText: "1회 충전(12월 31일까지 사용)",
      deadlineText: "2026년 발급 11.30 종료 · 사용 12.31까지",
      headline: "기초생활수급자·차상위의 문화·여행·체육",
      conditions: [
        "6세 이상 기초생활수급자 또는 차상위계층",
        "2026년 1인당 연 15만원",
        "청소년(2008~2013년생)·준고령(1962~1966년생)은 1만원 추가",
        "주민등록지 예산 소진 시 조기 마감"
      ],
      unknown: ["수급·차상위 자격", "지역 예산 잔여"],
      docs: ["신분증", "수급자증명서 또는 차상위 확인서"],
      source: { label: "문화누리카드 「2026 카드 발급안내」", url: "https://www.mnuri.kr/munhwa/cardIssueGuide.do" },
      source2: { label: "문화체육관광부 보도자료(2026.2.2)", url: "https://www.mcst.go.kr/site/s_notice/press/pressView.jsp?pSeq=22224" },
      closeDate: "2026-11-30",
      note: "2026년 신규 발급은 11월 30일 종료됐습니다. 카드 사용은 12월 31일까지이며 잔액은 이월되지 않습니다. 2027년 발급은 보통 2월에 시작합니다.",
      applyUrl: "https://www.mnuri.kr/",
      applyLabel: "문화누리"
    },

    /* 20. 기초생활보장 생계급여 */
    {
      id: "basic-livelihood",
      name: "국민기초생활보장 생계급여",
      org: "보건복지부",
      types: ["worker", "free", "small", "youth", "senior"],
      bucket: "cash",
      sumCash: false,
      apply: "now",
      incomeBasis: "median",
      medianMax: 32,
      amountText: "1인 월 82만 556원 / 4인 월 207만 8,316원",
      payText: "매월(보충급여)",
      deadlineText: "연중 상시 신청",
      headline: "소득인정액이 중위 32% 이하인 가구",
      conditions: [
        "소득인정액이 기준 중위소득 32% 이하",
        "지급액은 선정기준액에서 소득인정액을 뺀 차액(보충급여)",
        "부양의무자 기준은 원칙 폐지했으나, 별거 1촌·배우자가 연소득 1.3억원 또는 일반재산 12억원을 넘으면 제한",
        "재산·부채·차량 기준을 함께 심사"
      ],
      unknown: ["소득인정액(재산 환산)", "부양의무자 고소득·고재산 해당 여부"],
      docs: ["신분증", "소득·재산 신고서", "금융정보 제공 동의서", "임대차계약서(해당 시)"],
      source: { label: "보건복지부 「2026년 기준 중위소득 및 급여별 선정기준」", url: "https://www.mohw.go.kr/menu.es?mid=a10708010300" },
      source2: { label: "보건복지부 고시 제2025-135호", url: "https://www.mohw.go.kr/board.es?act=view&bid=0026&list_no=1487112&mid=a10409020000" },
      note: "표시 금액은 선정기준액(최대 지급액)입니다. 실제 수령액은 소득인정액을 뺀 차액이라 소득이 있으면 줄고, 주거·의료·교육급여는 별도 신청입니다. 차액이라 현금 합계에는 넣지 않습니다. 2026-12-22 정부 「2027 경제정책방향」에서 2027년 1월부터 부모와 따로 사는 수급가구 청년에게 본인 몫의 생계급여를 직접 지급하겠다고 발표했습니다(대상 기준은 후속 안내 확인).",
      applyUrl: "https://www.bokjiro.go.kr/",
      applyLabel: "복지로"
    }
  ]
};
