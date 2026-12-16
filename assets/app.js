/* 혜택돋보기 — 판정 엔진 v2
   원칙: 입력값은 이 브라우저 안에서만 계산한다. 저장·전송·쿠키 없음.
   현금(통장 입금) / 감면 / 바우처 / 자산형성 / 융자 / 훈련을 섞지 않는다. */
(function () {
  "use strict";

  var D = window.BENEFIT_DATA;
  var P = D.programs;

  var won = function (n) { return Math.round(n).toLocaleString("ko-KR"); };
  var man = function (n) { return Math.round(n / 10000); };

  /* ── 입력 상태 ───────────────────────────────────────────── */
  var DEFAULT = { type: "worker", age: 32, income: 250, my: 0, household: "single", size: 1, region: "metro", child: "", kids: 1 };
  var S = Object.assign({}, DEFAULT);

  var INCOME_STEPS = [
    { v: 80, label: "100만 미만", desc: "월 80만 가정" },
    { v: 150, label: "100~199만", desc: "월 150만 가정" },
    { v: 250, label: "200~299만", desc: "월 250만 가정" },
    { v: 350, label: "300~399만", desc: "월 350만 가정" },
    { v: 450, label: "400~499만", desc: "월 450만 가정" },
    { v: 600, label: "500~699만", desc: "월 600만 가정" },
    { v: 850, label: "700만 이상", desc: "월 850만 가정" }
  ];
  var HOUSEHOLDS = [
    { v: "single", label: "1인 가구", size: 1 },
    { v: "couple", label: "부부(자녀 없음)", size: 2 },
    { v: "family", label: "자녀 있음", size: 3 },
    { v: "oneparent", label: "한부모", size: 2 }
  ];
  var CHILDREN = [
    { v: "a0", label: "0세", num: 0 },
    { v: "a1", label: "1세", num: 1 },
    { v: "a2", label: "2세", num: 2 },
    { v: "a35", label: "3~5세", num: 4 },
    { v: "a68", label: "6~8세", num: 7 },
    { v: "a912", label: "9~12세", num: 10 },
    { v: "a1318", label: "13~18세", num: 15 }
  ];
  var KIDS = [{ v: 1, label: "1명" }, { v: 2, label: "2명" }, { v: 3, label: "3명" }];

  function childNum() {
    var f = CHILDREN.filter(function (x) { return x.v === S.child; })[0];
    return f ? f.num : 0;
  }

  function calc() {
    var size = Math.min(7, Math.max(1, S.size));
    var median = D.median[size];
    var monthly = S.income * 10000;
    var own = (S.my > 0 ? S.my : S.income) * 10000;
    return {
      own: own,
      size: size,
      median: median,
      monthly: monthly,
      annual: monthly * 12,
      pct: monthly / median * 100,
      youth: S.age >= 19 && S.age <= 34,
      hasChild: S.household === "family" || S.household === "oneparent",
      childNum: childNum(),
      kids: S.kids,
      couple: S.household === "couple" || S.household === "family"
    };
  }

  /* 근로장려금 가구유형: 1인=단독, 그 외 홑벌이(배우자 소득 0 가정) */
  function eitcTier() {
    if (S.household === "single" && !S.child) return { key: "단독", ceiling: 2200, max: 1650000, from: 400, to: 900 };
    return { key: "홑벌이", ceiling: 3200, max: 2850000, from: 700, to: 1400 };
  }

  /* ── 입력만으로 판정할 수 없는 핵심 조건 ── */
  var GATES = {
    "eitc": function () { return ["가구원 전체 재산 2.4억원 미만", "배우자 소득(맞벌이 여부)"]; },
    "ctc": function () { return ["가구원 전체 재산 2.4억원 미만"]; },
    "durunuri": function () { return ["사업장 10인 미만", "직전 1년 가입 이력 없음", "재산·종합소득 제외 기준"]; },
    "living-loan": function () { return ["용도별 사유 발생", "신용보증 심사"]; },
    "naeil-card": function () { return ["소속 기업 규모·재학 여부", "사업기간·연매출"]; },
    "yellow-umbrella": function () { return ["업종 제한", "사업소득금액 구간"]; },
    "sbiz-fund": function () { return ["보증기관·은행 심사", "분기 예산 잔여"]; },
    "youth-future": function () { return ["가구 중위 200% 이하(가구 전체 소득)", "금융소득종합과세 이력", "우대형 요건(중소기업 재직·매출)"]; },
    "youth-savings": function () { return ["소득인정액(재산 환산)", "근로활동 지속"]; },
    "kua": function (c) {
      var g = ["재산 4억원(청년 5억원) 이하", "최근 2년 취업경험 100일", "구직급여 수급 이력", "실제 미취업 상태"];
      if (c.own / 10000 > 153.8543) g.push("본인 월소득 153만 8,543원 초과 시 참여 불가");
      return g;
    },
    "youth-rent": function () { return ["원가구 소득·재산", "무주택·임대차 요건"]; },
    "youth-job": function () { return ["기업의 참여 신청", "취업애로청년 요건(수도권)"]; },
    "basic-pension": function () { return ["소득인정액(재산 환산)", "직역연금 수급 여부"]; },
    "senior-job": function () { return ["기초연금 수급 여부", "수행기관 모집 상황"]; },
    "parent-benefit": function () { return ["자녀의 정확한 개월 수", "어린이집 이용 여부"]; },
    "child-allowance": function () { return S.region === "nonmetro" ? ["지자체 추가금 시행 여부"] : []; },
    "first-meet": function () { return ["출생순위(첫째·둘째)", "이미 지급받았는지"]; },
    "single-parent": function () { return ["소득인정액(재산 환산)", "한부모가족증명 요건"]; },
    "culture-card": function () { return ["수급·차상위 자격", "지역 예산 잔여"]; },
    "basic-livelihood": function () { return ["소득인정액(재산 환산)", "부양의무자 고소득·고재산"]; }
  };

  /* ── 항목별 금액 ─────────────────────────────────────── */
  function amountOf(prog, c) {
    var id = prog.id;
    var out = function (main, sub, unit, value, sumCash) {
      return { main: main, sub: sub, unit: unit, value: value, sum: !!sumCash };
    };
    if (id === "eitc") {
      var t = eitcTier();
      var inc = c.annual / 10000;
      var inPlateau = inc >= t.from && inc <= t.to;
      return out("최대 " + man(t.max) + "만원",
        t.key + " 가구 · " + (inPlateau ? "최대 지급구간" : "소득구간에 따라 감소(합계 미포함)"),
        "연", t.max, inPlateau);
    }
    if (id === "ctc") {
      var v = 1000000 * c.kids;
      return out("자녀 1인당 최대 100만원", c.kids === 1 ? "1명 기준 연 최대 100만원" : c.kids + "명 기준 연 최대 " + man(v) + "만원" + (c.kids === 3 ? "(4명 이상은 3명으로 계산)" : ""), "연", v, true);
    }
    if (id === "durunuri") {
      return out("보험료 80%", "근로자 몫 월 103,960원 · 사업주 108,560원", "월", 103960, false);
    }
    if (id === "living-loan") {
      return out("최대 2,000만원", "연 1.5% · 1년 거치 3~4년", "최대", 20000000, false);
    }
    if (id === "naeil-card") {
      return out("300만원 (+200만원)", "5년 · 본인부담 15~55%", "최대", 3000000, false);
    }
    if (id === "yellow-umbrella") {
      return out("소득공제 600만원", "사업소득 4,000만원 이하 기준", "연", 6000000, false);
    }
    if (id === "sbiz-fund") {
      return out("연 7,000만원", "4분기 연 4.72% · 5년", "최대", 70000000, false);
    }
    if (id === "youth-future") {
      return out("기여금 6% = 108만원", "우대형 12%면 216만원 · 3년 납입 1,800만원", "3년", 1080000, false);
    }
    if (id === "youth-savings") {
      return out("정부지원 1,080만원", "3년 만기 1,440만원(본인 저축 360만원 포함)", "3년", 10800000, false);
    }
    if (id === "kua") {
      return out("월 60만원 × 6개월", "총 360만원 · 미취업 요건 충족 시", "6개월", 3600000, false);
    }
    if (id === "youth-rent") {
      return out("월 20만원 × 24개월", "생애 1회 · 최대 480만원", "연", 2400000, true);
    }
    if (id === "youth-job") {
      if (S.region === "nonmetro") {
        return out("청년 최대 720만원", "비수도권 근속인센티브(2년) · 기업 별도 720만원", "2년", 7200000, false);
      }
      return out("기업 최대 720만원", "수도권은 청년 직접 지원 없음(기업 지원)", "1년", 0, false);
    }
    if (id === "basic-pension") {
      return out("월 34만 9,700원", "부부가구 최대 55만 9,520원", "연", 4196400, true);
    }
    if (id === "senior-job") {
      return out("월 29만원", "공익활동 월 30시간·11개월 / 사회서비스형 월 76.1만원", "연", 3190000, true);
    }
    if (id === "parent-benefit") {
      if (c.childNum === 1) return out("월 50만원", "1세 · 가정양육 기준 연 600만원(어린이집은 보육료로 대체)", "연", 6000000, true);
      return out("월 100만원", "0세 · 가정양육 기준 연 1,200만원 / 어린이집 이용 시 월 41만 6,000원 차액", "연", 12000000, true);
    }
    if (id === "child-allowance") {
      var add = S.region === "nonmetro" ? 5000 : 0;
      var m = (100000 + add) * c.kids;
      return out("월 " + won(100000 + add) + "원", (S.region === "nonmetro" ? "비수도권 +5,000원 반영" : "지역 추가금 별도") + (c.kids > 1 ? " · " + c.kids + "명 기준 월 " + won(m) + "원" : ""), "연", m * 12, true);
    }
    if (id === "first-meet") {
      return out("첫째 200만원", "둘째 이상 300만원 · 1회 · 바우처", "1회", 2000000, false);
    }
    if (id === "single-parent") {
      var sp = 230000 * c.kids;
      return out("월 23만원", "자녀 1인당" + (c.kids > 1 ? " · " + c.kids + "명 월 " + won(sp) + "원" : " · 연 276만원"), "연", sp * 12, true);
    }
    if (id === "culture-card") {
      return out("연 15만원", "+생애주기 1만원 · 바우처", "연", 150000, false);
    }
    if (id === "basic-livelihood") {
      var bl = Math.round(D.median[c.size] * 0.32);
      return out("월 " + won(bl) + "원", c.size + "인 가구 선정기준(차액 지급)", "월", bl, false);
    }
    return out(prog.amountText, "", "연", 0, false);
  }

  var TYPE_NAME = { worker: "직장인", free: "프리랜서·1인사업자", small: "소상공인·자영업", youth: "청년", senior: "시니어·돌봄가구" };

  /* ── 판정 ─────────────────────────────────────────────── */
  function judge(prog, c) {
    var res = { prog: prog, amt: null, status: "ok", reason: "", gaps: [], conditional: false };

    if (prog.ageMin != null && S.age < prog.ageMin) { res.status = "out"; res.reason = "만 " + prog.ageMin + "세 이상 대상"; return res; }
    if (prog.ageMax != null && S.age > prog.ageMax) { res.status = "out"; res.reason = "만 " + prog.ageMax + "세 이하 대상(병역 이행 시 최대 6년 차감)"; return res; }
    if (prog.needChild && !c.hasChild) { res.status = "out"; res.reason = "자녀가 있는 가구 대상"; return res; }
    if (prog.singleParent && S.household !== "oneparent") { res.status = "out"; res.reason = "한부모·조손가구 대상"; return res; }
    if (prog.childMax != null && c.hasChild) {
      if (c.childNum >= prog.childMax) {
        res.status = "out";
        res.reason = "자녀 나이 기준 초과(만 " + prog.childMax + "세 미만 대상)";
        return res;
      }
    }

    if (prog.pensionCap) {
      var capP = (S.household === "couple" || S.household === "family") ? 3952000 : 2470000;
      if (c.monthly > capP * 2) {
        res.status = "out";
        res.reason = "가구 월소득 " + won(c.monthly / 10000) + "만원 > 선정기준액의 2배(" + won(capP * 2 / 10000) + "만원)";
        return res;
      }
      if (c.monthly > capP) {
        res.status = "check";
        res.uncertain = true;
        res.gaps = ["근로소득공제 반영 소득인정액 확인 필요 — 소득만으로는 판단 불가"];
        res.amt = amountOf(prog, c);
        return res;
      }
    }

    var applies = prog.types.indexOf(S.type) >= 0 || (prog.youthOnly && c.youth);
    if (!applies) {
      res.status = "out";
      res.reason = prog.types.map(function (t) { return TYPE_NAME[t]; }).join("·") + " 대상";
      return res;
    }

    var basis = prog.incomeBasis;
    if (basis === "householdAnnual") {
      var ceil = prog.id === "ctc" ? 7000 : eitcTier().ceiling;
      var inc = c.annual / 10000;
      var dualDone = false;
      /* 부부·자녀 가구는 배우자 소득에 따라 맞벌이 기준(4,400만원)이 적용될 수 있다 */
      if (prog.id === "eitc" && S.household !== "single" && inc >= ceil && inc < 4400) {
        ceil = 4400; dualDone = true;
      }
      if (inc >= ceil) { res.status = "out"; res.reason = "가구 연소득 " + won(inc) + "만원 ≥ 기준 " + won(ceil) + "만원"; return res; }
      if (inc > ceil * 0.85) res.near = true;
      res.dualNote = dualDone;
    } else if (basis === "median") {
      var lim = prog.medianMax;
      if (prog.id === "kua" && c.youth && prog.youthMedianMax) lim = prog.youthMedianMax;
      if (prog.id === "single-parent" && S.age <= 24) lim = 72;
      var eff = c.pct * (prog.incomeFactor || 1);
      if (eff > lim) {
        if (eff <= lim * 1.4) {
          res.status = "check";
          res.uncertain = true;
          res.gaps = (prog.incomeFactor
            ? ["근로소득 " + Math.round(prog.incomeFactor * 100) + "% 반영 기준으로 계산 — 소득인정액 확인 필요"]
            : ["소득인정액(근로소득공제·재산 환산)에 따라 달라질 수 있음 — 소득만으로는 판단 불가"]);
          res.amt = amountOf(prog, c);
          return res;
        }
        res.status = "out";
        res.reason = "소득 중위 " + Math.round(eff) + "% > 기준 " + lim + "%(1.4배 초과)";
        return res;
      }
      if (eff > lim * 0.9) res.near = true;
    } else if (basis === "personalAnnual") {
      if (c.own > prog.incomeMax) {
        if (c.size > 1 && S.my === 0) res.gaps = ["가구 소득만 입력됨 — 본인 총급여 확인 필요"];
        else { res.status = "out"; res.reason = "본인 연소득 " + won(man(c.own)) + "만원 > 기준 " + won(man(prog.incomeMax)) + "만원"; return res; }
      }
    } else if (basis === "personalMonthly") {
      var cap = prog.id === "durunuri" ? 270 : 268;
      var mm = c.own / 10000;
      if (mm >= cap) {
        if (c.size > 1 && S.my === 0) res.gaps = ["가구 소득만 입력됨 — 본인 월보수 확인 필요"];
        else { res.status = "out"; res.reason = "본인 월소득 " + won(mm) + "만원 ≥ 기준 " + cap + "만원"; return res; }
      }
    }

    res.viaYouth = !!prog.youthOnly && c.youth && prog.types.indexOf(S.type) < 0;

    /* 상호 배제·조건부 */
    var poor = c.pct <= 32;
    if (prog.id === "senior-job" && poor) {
      res.conditional = true;
      res.gaps = ["생계급여 수급 중이면 참여 제한"];
    }
    if (prog.id === "kua" && c.own / 10000 > 153.8543 && !(c.size > 1 && S.my === 0)) {
      res.status = "out";
      res.reason = "본인 월소득 " + won(c.own / 10000) + "만원 > Ⅰ유형 상한 153만 8,543원(Ⅱ유형은 수당 없음)";
      return res;
    }
    if (prog.id === "kua" && poor) {
      res.gaps = ["생계급여 수급 중이면 참여 불가", "실제 미취업 상태"];
    }

    res.amt = amountOf(prog, c);
    var gate = (GATES[prog.id] || function () { return []; })(c);
    if (prog.id === "first-meet" && c.childNum === 2) gate = gate.concat(["만 2세는 출생일부터 2년 이내에만 신청·사용 가능"]);
    if (prog.id === "parent-benefit") gate = gate.concat(["향후 12개월 연령 변동(0세→1세)"]);
    if (prog.id === "youth-future") gate = gate.concat(["가입 가능 조건과 기여금 지급 조건이 다름"]);
    if (S.type === "senior" && (prog.id === "durunuri" || prog.id === "living-loan")) gate = gate.concat(["현재 근로 중인지"]);
    if (prog.id === "senior-job") gate = gate.concat(["선발(모집)되면 지급되는 활동비"]);
    if (res.dualNote) gate = gate.concat(["배우자 소득이 300만원 이상이면 맞벌이 기준(4,400만원) 적용"]);
    var seen = {};
    res.gaps = (res.gaps || []).concat(gate).filter(function (g) {
      if (seen[g]) return false;
      seen[g] = 1;
      return true;
    });
    if (res.gaps.length) res.status = "check";
    if (res.near) res.status = "near";
    return res;
  }

  function run() {
    var c = calc();
    return { c: c, list: P.map(function (prog) { return judge(prog, c); }) };
  }

  /* ── 렌더 유틸 ─────────────────────────────────────────── */
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function chipRow(host, items, cur, onPick, cls) {
    host.innerHTML = "";
    items.forEach(function (it) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pick" + (cls ? " " + cls : "") + (it.v === cur ? " on" : "");
      b.setAttribute("aria-pressed", it.v === cur ? "true" : "false");
      b.innerHTML = "<b>" + it.label + "</b>" + (it.desc ? "<i>" + it.desc + "</i>" : "");
      b.addEventListener("click", function () { onPick(it.v); });
      host.appendChild(b);
    });
  }

  function renderInputs() {
    chipRow(document.getElementById("pick-type"), D.types.map(function (t) {
      return { v: t.id, label: t.name, desc: t.desc };
    }), S.type, function (v) {
      S.type = v;
      if (v === "youth" && (S.age < 19 || S.age > 34)) { S.age = 27; syncAge(); }
      if (v === "senior" && S.age < 60) { S.age = 67; syncAge(); }
      renderInputs(); render();
    }, "type");

    var inc = document.getElementById("income");
    if (document.activeElement !== inc) inc.value = S.income;
    chipRow(document.getElementById("pick-income"), INCOME_STEPS.map(function (s) {
      return { v: s.v, label: s.label, desc: s.desc };
    }), S.income, function (v) { S.income = v; renderInputs(); render(); });

    chipRow(document.getElementById("pick-house"), HOUSEHOLDS.map(function (h) {
      return { v: h.v, label: h.label };
    }), S.household, function (v) {
      S.household = v;
      var h = HOUSEHOLDS.filter(function (x) { return x.v === v; })[0];
      S.size = h.size;
      if (v !== "family" && v !== "oneparent") S.child = "";
      if ((v === "family" || v === "oneparent") && !S.child) S.child = "a35";
      syncHouse(); renderInputs(); render();
    });

    var mw = document.getElementById("my-wrap");
    if (mw) {
      mw.hidden = S.size <= 1;
      if (!mw.hidden) {
        var mi = document.getElementById("my-income");
        if (document.activeElement !== mi) mi.value = S.my > 0 ? S.my : "";
      }
    }

    chipRow(document.getElementById("pick-region"), [
      { v: "metro", label: "수도권" }, { v: "nonmetro", label: "비수도권" }
    ], S.region, function (v) { S.region = v; renderInputs(); render(); });

    var cw = document.getElementById("child-wrap");
    cw.hidden = !(S.household === "family" || S.household === "oneparent");
    if (!cw.hidden) {
      chipRow(document.getElementById("pick-child"), CHILDREN.map(function (x) {
        return { v: x.v, label: x.label };
      }), S.child, function (v) { S.child = v; renderInputs(); render(); });
      chipRow(document.getElementById("pick-kids"), KIDS.map(function (k) {
        return { v: k.v, label: k.label };
      }), S.kids, function (v) { S.kids = v; renderInputs(); render(); });
    }
    syncHouse();
  }

  function encodeState() {
    var h = ["t=" + S.type, "a=" + S.age, "i=" + S.income, "h=" + S.household, "s=" + S.size,
      "c=" + (S.child || ""), "k=" + S.kids, "r=" + S.region].join("&");
    return "#" + h;
  }
  function readHash() {
    if (!location.hash || location.hash.length < 4) return;
    var q = {};
    location.hash.slice(1).split("&").forEach(function (kv) {
      var b = kv.split("=");
      q[b[0]] = decodeURIComponent(b[1] || "");
    });
    if (q.t && D.types.some(function (x) { return x.id === q.t; })) S.type = q.t;
    var a = parseInt(q.a, 10); if (a >= 15 && a <= 99) S.age = a;
    var i = parseInt(q.i, 10); if (i >= 0 && i <= 3000) S.income = i;
    if (HOUSEHOLDS.some(function (x) { return x.v === q.h; })) S.household = q.h;
    var sz = parseInt(q.s, 10); if (sz >= 1 && sz <= 7) S.size = sz;
    if (CHILDREN.some(function (x) { return x.v === q.c; })) S.child = q.c;
    var k = parseInt(q.k, 10); if (k >= 1 && k <= 3) S.kids = k;
    if (q.r === "metro" || q.r === "nonmetro") S.region = q.r;
  }

  function syncAge() {
    document.getElementById("age").value = S.age;
    document.getElementById("age-out").textContent = "만 " + S.age + "세";
  }
  function syncHouse() {
    var sel = document.getElementById("size");
    var fixed = {
      single: 1,
      couple: 2,
      oneparent: 1 + (S.kids || 1),
      family: 2 + (S.kids || 1)
    }[S.household];
    if (fixed != null) {
      var lock = S.household === "single" || S.household === "couple";
      if (lock || S.size < fixed) S.size = Math.min(7, fixed);
      Array.prototype.forEach.call(sel.options, function (o) {
        o.disabled = parseInt(o.value, 10) < fixed;
      });
      sel.value = String(S.size);
      sel.disabled = lock;
    } else {
      sel.disabled = false;
    }
  }

  var FILTER = "all";
  function matchFilter(r, k) {
    if (k === "dv") return r.prog.bucket === "discount" || r.prog.bucket === "voucher";
    return r.prog.bucket === k;
  }
  function statusChip(st, r) {
    if (st === "check") {
      if (r && r.uncertain) return '<span class="st check">확인 필요</span>';
      return '<span class="st gate">심사 확인</span>';
    }
    if (st === "near") return '<span class="st near">경계</span>';
    return '<span class="st ok">입력 기준 충족</span>';
  }
  function applyChip(p) {
    var a = D.applyState[p.apply];
    return '<span class="ap ' + a.tone + '">' + a.label + "</span>";
  }

  function dday(iso) {
    if (!iso) return "";
    var t = new Date(iso + "T23:59:59+09:00").getTime();
    var now = Date.now();
    var d = Math.ceil((t - now) / 86400000);
    if (d < 0) return '<span class="dd past">마감 ' + Math.abs(d) + "일 지남</span>";
    if (d === 0) return '<span class="dd hot">오늘 마감</span>';
    if (d <= 14) return '<span class="dd hot">D-' + d + "</span>";
    return '<span class="dd">D-' + d + "</span>";
  }

  function cardHTML(r) {
    var p = r.prog, a = r.amt;
    var b = D.buckets[p.bucket];
    var gaps = r.gaps.length ? '<p class="gaps"><b>공고·심사로 확인할 것</b> ' + r.gaps.join(" · ") + "</p>" : "";
    var conds = p.conditions.map(function (x) { return "<li>" + x + "</li>"; }).join("");
    var basisTxt = {
      householdAnnual: "가구 연 총소득 기준",
      median: "가구 중위소득 " + (p.id === "kua" ? (calc().youth ? "120% (청년)" : "60%")
        : p.id === "single-parent" ? "65%" : p.medianMax + "%") + " 이하 기준",
      personalAnnual: "본인 연소득 기준",
      personalMonthly: "본인 월소득 기준",
      none: "소득 기준 없음"
    }[p.incomeBasis] || "";
    if (p.id === "basic-pension") basisTxt = "소득인정액·재산 심사";
    if (p.id === "senior-job") basisTxt = "소득 기준 없음(수급 여부로 제한)";
    return '' +
      '<li class="card" data-bucket="' + p.bucket + '">' +
        '<div class="card-top">' +
          '<div class="card-name"><b>' + p.name + '</b><span>' + p.org + " · " + basisTxt + "</span></div>" +
          '<span class="kind ' + b.tone + '">' + b.label + "</span>" +
        "</div>" +
        '<p class="card-amt">' + a.main + (a.sub ? "<small>" + a.sub + "</small>" : "") + "</p>" +
        '<div class="card-state">' + applyChip(p) + statusChip(r.status, r) + dday(p.closeDate) +
          (p.employer ? '<span class="via emp">기업 신청</span>' : "") +
          (r.viaYouth ? '<span class="via">청년 연령이라 함께 판독</span>' : "") +
          (r.conditional ? '<span class="via">수급 중이면 제한</span>' : "") +
        "</div>" +
        '<div class="card-rows">' +
          "<div><dt>신청 시기</dt><dd>" + p.deadlineText + "</dd></div>" +
          '<div><dt>신청처</dt><dd><a href="' + p.applyUrl + '" target="_blank" rel="noopener">' + p.applyLabel + " ↗</a></dd></div>" +
        "</div>" +
        gaps +
        '<details class="card-more"><summary>판정 근거·조건 ' + p.conditions.length + "개 · 필요 서류 " + p.docs.length + "개</summary>" +
          "<ul>" + conds + "</ul>" +
          '<p class="docs-h"><b>챙길 서류</b> <span>기관 확인에 따라 달라질 수 있습니다</span></p>' +
          '<ul class="docs">' + p.docs.map(function (d) { return "<li><span>" + d + "</span></li>"; }).join("") + "</ul>" +
          (p.closeNote ? '<p class="src">신청 기간 · ' + p.closeNote + "</p>" : "") +
          '<p class="src">출처 <a href="' + p.source.url + '" target="_blank" rel="noopener">' + p.source.label + "</a>" +
          (p.source2 ? ' · <a href="' + p.source2.url + '" target="_blank" rel="noopener">' + p.source2.label + "</a>" : "") +
          " · 확인일 " + D.checked + "</p>" +
          (p.note ? '<p class="note">' + p.note + "</p>" : "") +
        "</details>" +
      "</li>";
  }

  function isSummed(r) {
    return r.prog.bucket === "cash" && r.amt.sum && r.prog.sumCash && !r.conditional && !r.uncertain &&
      r.prog.apply !== "closed" && !isAnnual(r);
  }
  function isAnnual(r) {
    return r.prog.id === "eitc" || r.prog.id === "ctc";
  }

  function bucketSummary(live) {
    var groups = [
      { key: "cash", label: "현금" },
      { key: "annual", label: "차년도 신청 장려금" },
      { key: "cond", label: "조건부·합계 제외" },
      { key: "discount", label: "감면" },
      { key: "voucher", label: "바우처" },
      { key: "asset", label: "자산형성" },
      { key: "loan", label: "융자" },
      { key: "training", label: "훈련" }
    ];
    return groups.map(function (g) {
      var items = live.filter(function (r) {
        if (g.key === "cond") return r.prog.bucket === "cash" && !isSummed(r) && !isAnnual(r);
        if (g.key === "cash") return isSummed(r);
        if (g.key === "annual") return r.prog.bucket === "cash" && isAnnual(r) && r.amt.sum;
        return r.prog.bucket === g.key;
      });
      if (!items.length) return "";
      var top = items.slice().sort(function (a, b) { return b.amt.value - a.amt.value; })[0];
      return "<li><b>" + g.label + "</b> " + items.length + "건<span>" + top.amt.main + "</span></li>";
    }).join("");
  }

  function render() {
    var res = run();
    var c = res.c;
    var list = res.list;
    var live = list.filter(function (r) { return r.status !== "out"; });
    var out = list.filter(function (r) { return r.status === "out"; });

    var cashItems = live.filter(isSummed);
    var cashYear = cashItems.reduce(function (s, r) { return s + r.amt.value; }, 0);

    document.getElementById("v-max").innerHTML = cashYear > 0
      ? "연 <em>" + won(man(cashYear)) + "만원</em>"
      : "현재 입력으로 합산 가능한 현금 없음";
    var annualItems = live.filter(function (r) { return isAnnual(r) && r.amt.sum; });
    var annualSum = annualItems.reduce(function (s2, r) { return s2 + r.amt.value; }, 0);
    var ann = document.getElementById("v-annual");
    if (ann) {
      ann.innerHTML = annualSum > 0
        ? "＋ 2027년 5월 신청 장려금(2026년 귀속) 최대 <b>" + won(man(annualSum)) + "만원</b> · " +
          annualItems.map(function (r) { return r.prog.name; }).join(", ")
        : "";
      ann.hidden = annualSum === 0;
    }

    document.getElementById("v-sub").innerHTML = cashYear > 0
      ? "조건에 맞는 <b>" + live.length + "건</b>(마감·조건부 포함) 중 통장에 들어오는 현금 " + cashItems.length +
        "건의 연 환산 최대치입니다. 감면·바우처·자산형성·융자는 아래에 따로 표시합니다."
      : "이 조건에서는 바로 받는 현금이 없습니다. 감면·바우처·자산형성 항목을 확인하세요.";

    var soon = live.filter(function (r) { return r.prog.apply === "upcoming" || r.prog.apply === "closing" || r.prog.apply === "seasonal"; });
    var nowCnt = live.filter(function (r) { return r.prog.apply === "now"; });
    var closed = list.filter(function (r) { return r.prog.apply === "closed" && r.status !== "out"; });
    document.getElementById("v-note").innerHTML =
      "지금 신청 <b>" + nowCnt.length + "</b>건 · 차기 모집 <b>" + soon.length + "</b>건" +
      (closed.length ? " · 2026 접수 종료 <b>" + closed.length + "</b>건" : "") +
      ". 합계는 제도별 최대액을 더한 값이라 실제 수령액·중복 수급과 다릅니다.";

    document.getElementById("v-buckets").innerHTML = bucketSummary(live);

    var pct = Math.min(250, Math.max(0, c.pct));
    document.getElementById("median-bar").querySelector(".marker").style.left = (pct / 250 * 100) + "%";
    document.getElementById("median-now").innerHTML = "가구 월소득 <b>" + won(S.income) + "만원</b> · 중위소득 <b>" +
      Math.round(c.pct) + "%</b> (" + c.size + "인 가구 기준 " + won(man(c.median)) + "만원)";

    var host = document.getElementById("cards");
    var shown = live.slice().sort(function (a, b) {
      if ((a.prog.employer ? 1 : 0) !== (b.prog.employer ? 1 : 0)) return (a.prog.employer ? 1 : 0) - (b.prog.employer ? 1 : 0);
      var oa = ORDER[a.prog.bucket] + (isAnnual(a) ? 0.5 : 0);
      var ob = ORDER[b.prog.bucket] + (isAnnual(b) ? 0.5 : 0);
      if (oa !== ob) return oa - ob;
      if ((a.uncertain ? 1 : 0) !== (b.uncertain ? 1 : 0)) return (a.uncertain ? 1 : 0) - (b.uncertain ? 1 : 0);
      if (b.amt.value !== a.amt.value) return b.amt.value - a.amt.value;
      return 0;
    });
    if (FILTER !== "all") shown = shown.filter(function (r) { return matchFilter(r, FILTER); });
    host.innerHTML = shown.length
      ? shown.map(cardHTML).join("")
      : '<li class="empty">이 분류에 해당하는 항목이 없습니다. 다른 유형을 골라 보세요.</li>';

    document.getElementById("excluded-count").textContent = out.length;
    document.getElementById("excluded").innerHTML = out.length ? out.map(function (r) {
      return "<li><b>" + r.prog.name + "</b><span>" + r.reason + "</span></li>";
    }).join("") : '<li class="empty">해당 없음으로 판정된 항목이 없습니다.</li>';

    document.querySelectorAll("[data-filter]").forEach(function (b) {
      var k = b.getAttribute("data-filter");
      var n = k === "all" ? live.length : live.filter(function (r) { return matchFilter(r, k); }).length;
      b.querySelector("i").textContent = n;
    });
  }

  /* ── A4 요약(인쇄·PDF) ─────────────────────────────────── */
  var ORDER = { cash: 0, discount: 1, voucher: 1, asset: 2, loan: 3, training: 4 };

  function renderPrint() {
    var res = run(), c = res.c, list = res.list;
    var live = list.filter(function (r) { return r.status !== "out"; });
    var cashItems = live.filter(isSummed);
    var cashYear = cashItems.reduce(function (s2, r) { return s2 + r.amt.value; }, 0);
    var h = HOUSEHOLDS.filter(function (x) { return x.v === S.household; })[0];
    var ch = CHILDREN.filter(function (x) { return x.v === S.child; })[0];

    var head = '<div class="ps-head"><div><b>혜택돋보기</b><span>BENEFIT LENS · 판독 요약</span></div>' +
      "<div class=\"ps-date\">" + new Date().toLocaleDateString("ko-KR") + " 출력</div></div>";

    var inputs = '<p class="ps-inputs">대상 <b>' + TYPE_NAME[S.type] + "</b> · 만 <b>" + S.age + "세</b> · " +
      h.label + (ch ? "(자녀 " + ch.label + " · " + S.kids + "명)" : "") + " · " + c.size + "인 가구 · 월소득 <b>" +
      won(S.income) + "만원</b>(중위 " + Math.round(c.pct) + "%) · " + (S.region === "metro" ? "수도권" : "비수도권") + "</p>";

    var annualItems2 = live.filter(function (r) { return isAnnual(r) && r.amt.sum; });
    var annualSum2 = annualItems2.reduce(function (s2, r) { return s2 + r.amt.value; }, 0);
    var total = '<div class="ps-total"><span>받을 수 있는 현금(연 환산·최대)</span><b>' +
      (cashYear > 0 ? won(man(cashYear)) + "만원" : "없음") + "</b></div>" +
      (annualSum2 > 0 ? '<div class="ps-total alt"><span>차년도(2027년 5월) 신청 장려금 최대</span><b>' + won(man(annualSum2)) + "만원</b></div>" : "");

    var rows = live.filter(function (r) { return r.amt.value > 0; }).sort(function (a, b) {
      var oa = ORDER[a.prog.bucket] + (isAnnual(a) ? 0.5 : 0);
      var ob = ORDER[b.prog.bucket] + (isAnnual(b) ? 0.5 : 0);
      if (oa !== ob) return oa - ob;
      return b.amt.value - a.amt.value;
    }).map(function (r) {
      var p = r.prog;
      var note = (r.prog.bucket === "cash" && !isSummed(r)) ? '<span class="ps-off">합계 미포함</span>' : "";
      return "<tr><td><b>" + p.name + "</b><span>" + D.buckets[p.bucket].label + " · " + p.org + "</span></td>" +
        "<td>" + r.amt.main + (r.amt.sub ? "<span>" + r.amt.sub + "</span>" : "") + note + "</td>" +
        "<td>" + p.deadlineText + "</td>" +
        "<td>" + p.applyLabel + "</td>" +
        "<td>" + p.docs.map(function (d) { return "□ " + d; }).join("<br>") + "</td></tr>";
    }).join("");

    var rest = live.filter(function (r) { return r.prog.bucket !== "cash"; });

    document.getElementById("print-sheet").innerHTML = head + inputs + total +
      '<table class="ps-tbl"><thead><tr><th>지원 항목</th><th>금액</th><th>신청 시기</th><th>신청처</th><th>챙길 서류</th></tr></thead><tbody>' +
      rows + "</tbody></table>" +
      (rest.length ? '<p class="ps-note">감면·바우처·자산형성·융자·훈련 ' + rest.length + "건은 현금이 아니라 위 합계에 넣지 않았습니다.</p>" : "") +
      (function () {
        var cond = live.filter(function (r) { return r.prog.bucket === "cash" && !isSummed(r); });
        if (!cond.length) return "";
        return '<p class="ps-note">조건부·차액이라 합계에서 뺀 현금 항목: ' + cond.map(function (r) { return r.prog.name; }).join(", ") +
          " — 위 표의 금액은 상한이며, 실제 수령은 심사·소득인정액에 따라 달라집니다.</p>";
      })() +
      '<p class="ps-note">이 요약은 입력 조건에 따른 사전 자가진단이며 공식 판정이 아닙니다. 최종 자격·금액은 신청 기관 심사로 정해지고, 항목끼리 중복 수령이 제한될 수 있습니다. 금액은 제도별 최대치입니다.</p>' +
      '<p class="ps-src">출처: 정부24·복지로·국세청·고용24·근로복지공단·서민금융진흥원·보건복지부 등 1차 자료(확인일 ' + D.checked + ") · benefit.pickteller.com</p>";
  }

  /* ── 출처 표 ───────────────────────────────────────────── */
  function renderSources() {
    var host = document.getElementById("src-body");
    if (!host) return;
    host.innerHTML = P.map(function (p) {
      return "<tr><td><b>" + p.name + "</b><br><span style=\"font-size:12px;color:#9A8B7C\">" + p.org + "</span></td>" +
        '<td><a href="' + p.source.url + '" target="_blank" rel="noopener">' + p.source.label + "</a>" +
        (p.source2 ? ' · <a href="' + p.source2.url + '" target="_blank" rel="noopener">' + p.source2.label + "</a>" : "") +
        "</td><td>" + D.checked + "</td></tr>";
    }).join("");
  }

  function renderContact() {
    var host = document.getElementById("contact");
    if (!host) return;
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = "이메일로 알려주기";
    b.style.cssText = "background:none;border:0;padding:0;color:#FFC79B;font:inherit;text-decoration:underline;cursor:pointer";
    b.addEventListener("click", function () {
      window.location.href = "mailto:" + ["help", "pickteller.com"].join("@") + "?subject=" + encodeURIComponent("혜택돋보기 오류 신고");
    });
    host.appendChild(b);
  }

  /* ── 이벤트 ───────────────────────────────────────────── */
  function init() {
    renderSources();
    renderContact();

    var age = document.getElementById("age");
    age.addEventListener("input", function () {
      S.age = parseInt(age.value, 10);
      document.getElementById("age-out").textContent = "만 " + S.age + "세";
      render();
    });

    var inc = document.getElementById("income");
    inc.addEventListener("input", function () {
      var v = parseInt(String(inc.value).replace(/[^0-9]/g, ""), 10);
      if (!isNaN(v) && v >= 0 && v <= 3000) { S.income = v; render(); }
    });
    inc.addEventListener("change", function () {
      var v = parseInt(String(inc.value).replace(/[^0-9]/g, ""), 10);
      S.income = isNaN(v) ? DEFAULT.income : Math.min(3000, v);
      inc.value = S.income;
      render();
    });

    var my = document.getElementById("my-income");
    if (my) {
      my.addEventListener("input", function () {
        var v = parseInt(String(my.value).replace(/[^0-9]/g, ""), 10);
        S.my = isNaN(v) ? 0 : Math.min(3000, v);
        render();
      });
    }

    var size = document.getElementById("size");
    size.addEventListener("change", function () {
      S.size = parseInt(size.value, 10);
      render();
    });

    document.querySelectorAll("[data-filter]").forEach(function (b) {
      b.addEventListener("click", function () {
        FILTER = b.getAttribute("data-filter");
        document.querySelectorAll("[data-filter]").forEach(function (x) {
          x.classList.toggle("on", x === b);
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        render();
      });
    });

    var pb = document.getElementById("print-btn");
    if (pb) pb.addEventListener("click", function () { renderPrint(); window.print(); });

    var sb = document.getElementById("share-btn");
    if (sb) sb.addEventListener("click", function () {
      var url = location.origin + location.pathname + encodeState();
      var done = function () { sb.textContent = "링크 복사됨"; setTimeout(function () { sb.textContent = "조건 링크 복사"; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { window.prompt("아래 링크를 복사하세요", url); });
      else window.prompt("아래 링크를 복사하세요", url);
    });

    document.getElementById("reset").addEventListener("click", function () {
      S = Object.assign({}, DEFAULT);
      FILTER = "all";
      document.querySelectorAll("[data-filter]").forEach(function (x) {
        var on = x.getAttribute("data-filter") === "all";
        x.classList.toggle("on", on);
        x.setAttribute("aria-pressed", on ? "true" : "false");
      });
      syncAge(); renderInputs(); render();
    });

    readHash();
    syncAge();
    renderInputs();
    render();
    document.body.classList.add("ready");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
