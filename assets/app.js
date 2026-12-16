/* 혜택돋보기 — 판정 엔진
   원칙: 입력값은 이 브라우저 안에서만 계산한다. 저장·전송·쿠키 없음. */
(function () {
  "use strict";

  var D = window.BENEFIT_DATA;
  var P = D.programs;

  var won = function (n) { return n.toLocaleString("ko-KR"); };
  var man = function (n) { return Math.round(n / 10000); };

  /* ── 입력 상태 ───────────────────────────────────────────── */
  var S = {
    type: "worker",
    age: 32,
    income: 250,        // 가구 월소득 합계(세전, 만원)
    household: "single", // single | couple | family | oneparent
    size: 1,
    region: "metro",     // metro | nonmetro
    child: ""            // "" | infant | toddler | kid | teen | adult
  };

  var INCOME_STEPS = [
    { v: 80, label: "100만 미만" },
    { v: 150, label: "100~200" },
    { v: 250, label: "200~300" },
    { v: 350, label: "300~400" },
    { v: 450, label: "400~500" },
    { v: 600, label: "500~700" },
    { v: 800, label: "700 이상" }
  ];
  var HOUSEHOLDS = [
    { v: "single", label: "1인 가구", size: 1 },
    { v: "couple", label: "부부(자녀 없음)", size: 2 },
    { v: "family", label: "자녀 있음", size: 3 },
    { v: "oneparent", label: "한부모", size: 2 }
  ];
  var CHILDREN = [
    { v: "infant", label: "영아(0~2세)" },
    { v: "toddler", label: "유아(3~6세)" },
    { v: "kid", label: "초등(7~12세)" },
    { v: "teen", label: "중·고등(13~18세)" },
    { v: "adult", label: "성인(19세 이상)" }
  ];

  function calc() {
    var size = Math.min(6, Math.max(1, S.size));
    var median = D.median[size];
    var monthly = S.income * 10000;
    var pct = monthly / median * 100;
    return {
      size: size,
      median: median,
      monthly: monthly,
      annual: monthly * 12,
      pct: pct,
      youth: S.age >= 19 && S.age <= 34,
      hasChild: S.household === "family" || S.household === "oneparent",
      couple: S.household === "couple" || S.household === "family"
    };
  }

  /* 근로·자녀장려금 가구유형: 1인=단독, 그 외 홑벌이(배우자 소득 0 가정) */
  function eitcTier() {
    if (S.household === "single" && !S.child) return { key: "단독", ceiling: 2200, max: 1650000, plateau: [400, 900] };
    return { key: "홑벌이", ceiling: 3200, max: 2850000, plateau: [700, 1400] };
  }

  /* ── 입력만으로 판정할 수 없는 핵심 조건(심사·공고 확인) ── */
  var GATES = {
    "eitc": function () { return ["가구원 전체 재산 2.4억원 미만"]; },
    "ctc": function () { return ["가구원 전체 재산 2.4억원 미만"]; },
    "durunuri": function (c) { return c.size > 1 ? ["사업장 10인 미만", "직전 1년 가입 이력 없음(본인 소득 기준 필요)"] : ["사업장 10인 미만", "직전 1년 가입 이력 없음"]; },
    "living-loan": function (c) { return ["용도별 사유 발생", "신용보증 심사"].concat(c.size > 1 ? ["본인 소득 기준(가구 합계로 입력)"] : []); },
    "naeil-card": function () { return ["소속 기업 규모·재학 여부"]; },
    "yellow-umbrella": function () { return ["업종 제한", "사업소득금액 구간"]; },
    "sbiz-fund": function () { return ["보증기관·은행 심사", "분기 예산 잔여"]; },
    "youth-future": function () { return ["가구 중위 200% 이하(가구 구성 전체 소득)", "금융소득종합과세 이력"]; },
    "youth-savings": function () { return ["소득인정액(재산 환산)", "근로활동 지속"]; },
    "kua": function () { return ["재산 4억원(청년 5억원) 이하", "최근 2년 취업경험 100일", "구직급여 수급 이력"]; },
    "youth-rent": function () { return ["원가구 소득·재산", "무주택·임대차 요건"]; },
    "youth-job": function (c) { return ["기업의 사전 참여 신청", "취업애로청년 요건"].concat(S.region === "nonmetro" ? [] : ["수도권은 청년 직접 지원 없음(기업 지원)" ]); },
    "basic-pension": function () { return ["소득인정액(재산 환산)", "직역연금 수급 여부"]; },
    "senior-job": function () { return ["기초연금 수급 여부", "수행기관 모집 상황"]; },
    "parent-benefit": function () { return ["자녀의 정확한 개월 수", "어린이집 이용 여부"]; },
    "child-allowance": function () { return S.region === "nonmetro" ? ["지자체 추가금 시행 여부"] : []; },
    "first-meet": function () { return ["출생순위(첫째·둘째)"].concat(S.child === "infant" ? [] : ["2024년 이후 출생아"]);
    },
    "single-parent": function () { return ["소득인정액(재산 환산)", "한부모가족증명 요건"]; },
    "culture-card": function () { return ["수급·차상위 자격"]; },
    "basic-livelihood": function () { return ["소득인정액(재산 환산)", "재산·차량 기준"]; }
  };

  /* ── 항목별 금액(연 환산) ─────────────────────────────── */
  function amountOf(prog, c) {
    var id = prog.id;
    if (id === "eitc") {
      var t = eitcTier();
      return {
        main: "최대 " + man(t.max) + "만원",
        sub: t.key + " 가구 · 소득 " + won(t.ceiling) + "만원 미만",
        cash: t.max, fixed: false
      };
    }
    if (id === "ctc") {
      return { main: "자녀 1인당 최대 100만원", sub: "최소 50만원 ~ 최대 100만원", cash: 1000000, fixed: false };
    }
    if (id === "durunuri") {
      return { main: "보험료 80%", sub: "근로자 몫 월 최대 103,960원", cash: 1247520, fixed: false };
    }
    if (id === "living-loan") {
      return { main: "최대 2,000만원", sub: "연 1.5% · 1년 거치 3~4년", cash: 0, fixed: false };
    }
    if (id === "naeil-card") {
      return { main: "300만원 (+200만원)", sub: "5년 · 본인부담 15~55%", cash: 0, fixed: false };
    }
    if (id === "yellow-umbrella") {
      return { main: "소득공제 600만원", sub: "사업소득 4,000만원 이하 기준", cash: 0, fixed: false };
    }
    if (id === "sbiz-fund") {
      return { main: "연 7,000만원", sub: "4분기 연 4.72% · 5년", cash: 0, fixed: false };
    }
    if (id === "youth-future") {
      return { main: "기여금 최대 216만원", sub: "3년 납입 1,800만원 + 비과세", cash: 720000, fixed: false };
    }
    if (id === "youth-savings") {
      return { main: "3년 1,440만원", sub: "정부 월 30만원 + 본인 저축", cash: 3600000, fixed: true };
    }
    if (id === "kua") {
      return { main: "월 60만원 × 6개월", sub: "부양가족 1인당 월 10만원 추가", cash: 3600000, fixed: true };
    }
    if (id === "youth-rent") {
      return { main: "월 20만원 × 24개월", sub: "생애 1회 · 최대 480만원", cash: 2400000, fixed: true };
    }
    if (id === "youth-job") {
      if (S.region === "nonmetro") {
        return { main: "청년 최대 720만원", sub: "비수도권 근속인센티브(2년) · 기업 별도 720만원", cash: 3600000, fixed: false };
      }
      return { main: "기업 최대 720만원", sub: "수도권은 청년 직접 지원 없음", cash: 0, fixed: false };
    }
    if (id === "basic-pension") {
      return { main: "월 34만 9,700원", sub: "부부가구 최대 55만 9,520원", cash: 4196400, fixed: true };
    }
    if (id === "senior-job") {
      return { main: "월 29만원", sub: "공익활동 월 30시간 · 11개월 (사회서비스형 월 76.1만원)", cash: 3190000, fixed: false };
    }
    if (id === "parent-benefit") {
      return { main: "월 100만원", sub: "0세 기준 · 1세는 월 50만원", cash: 12000000, fixed: false };
    }
    if (id === "child-allowance") {
      var add = S.region === "nonmetro" ? 5000 : 0;
      return { main: "월 " + won(100000 + add) + "원", sub: S.region === "nonmetro" ? "비수도권 +5,000원 반영" : "지역 추가금 별도", cash: (100000 + add) * 12, fixed: true };
    }
    if (id === "first-meet") {
      return { main: "200만원", sub: "둘째 이상 300만원 · 1회", cash: 2000000, fixed: true };
    }
    if (id === "single-parent") {
      return { main: "월 23만원", sub: "자녀 1인당 · 연 276만원", cash: 2760000, fixed: true };
    }
    if (id === "culture-card") {
      return { main: "연 15만원", sub: "+생애주기 1만원", cash: 150000, fixed: true };
    }
    if (id === "basic-livelihood") {
      var v = Math.round(D.median[c.size] * 0.32);
      return { main: "월 " + won(v) + "원", sub: c.size + "인 가구 선정기준(최대 지급액)", cash: v * 12, fixed: false };
    }
    return { main: prog.amountText, sub: "", cash: 0, fixed: false };
  }

  /* ── 판정 ─────────────────────────────────────────────── */
  var TYPE_NAME = { worker: "직장인", free: "프리랜서·1인사업자", small: "소상공인·자영업", youth: "청년", senior: "시니어·돌봄가구" };

  function judge(prog, c) {
    var res = { prog: prog, amt: null, status: "ok", reason: "", gaps: [] };

    /* 연령 */
    if (prog.ageMin != null && S.age < prog.ageMin) { res.status = "out"; res.reason = "만 " + prog.ageMin + "세 이상 대상"; return res; }
    if (prog.ageMax != null && S.age > prog.ageMax) { res.status = "out"; res.reason = "만 " + prog.ageMax + "세 이하 대상"; return res; }

    /* 자녀 */
    if (prog.needChild && !c.hasChild) { res.status = "out"; res.reason = "자녀가 있는 가구 대상"; return res; }
    if (prog.newborn && c.hasChild && S.child !== "infant") { res.status = "out"; res.reason = "2024년 이후 출생아 대상"; return res; }
    if (prog.childAgeMax && c.hasChild) {
      var map = { infant: 0, toddler: 3, kid: 7, teen: 13, adult: 19 };
      if (map[S.child] >= prog.childAgeMax) { res.status = "out"; res.reason = "자녀 나이 기준 초과"; return res; }
    }
    if (prog.singleParent && S.household !== "oneparent") { res.status = "out"; res.reason = "한부모·조손가구 대상"; return res; }

    /* 대상 유형 */
    var applies = prog.types.indexOf(S.type) >= 0 || (prog.youthOnly && c.youth);
    if (!applies) {
      res.status = "out";
      res.reason = prog.types.map(function (t) { return TYPE_NAME[t]; }).join("·") + " 대상";
      return res;
    }

    /* 소득 */
    var basis = prog.incomeBasis;
    if (basis === "householdAnnual") {
      var ceil = prog.id === "ctc" ? 7000 : eitcTier().ceiling;
      var inc = c.annual / 10000;
      if (inc >= ceil) { res.status = "out"; res.reason = "가구 연소득 " + won(Math.round(inc)) + "만원 ≥ 기준 " + won(ceil) + "만원"; return res; }
      if (inc > ceil * 0.85) res.near = true;
    } else if (basis === "median") {
      var lim = prog.medianMax;
      if (prog.id === "kua" && c.youth && prog.youthMedianMax) lim = prog.youthMedianMax;
      if (prog.id === "single-parent" && S.age <= 24) lim = 72;
      if (c.pct > lim) { res.status = "out"; res.reason = "가구 소득 중위 " + Math.round(c.pct) + "% > 기준 " + lim + "%"; return res; }
      if (c.pct > lim * 0.9) res.near = true;
    } else if (basis === "personalAnnual") {
      if (c.annual > prog.incomeMax) { res.status = "out"; res.reason = "연소득 " + won(man(c.annual)) + "만원 > 기준 " + won(man(prog.incomeMax)) + "만원"; return res; }
    } else if (basis === "personalMonthly") {
      var cap = prog.id === "durunuri" ? 270 : 268;
      var monthlyMan = c.monthly / 10000;
      if (monthlyMan >= cap) { res.status = "out"; res.reason = "월 소득 " + won(Math.round(monthlyMan)) + "만원 ≥ 기준 " + cap + "만원"; return res; }
    }

    /* 유형(왜 나왔는지) */
    res.viaYouth = !!prog.youthOnly && c.youth && prog.types.indexOf(S.type) < 0;

    res.amt = amountOf(prog, c);
    var fresh = function (x) { return x; };
    res.gaps = fresh((GATES[prog.id] || function () { return []; })(c));
    if (res.gaps.length) res.status = "check";
    if (res.near) res.status = "near";
    return res;
  }

  function run() {
    var c = calc();
    var out = [];
    var bl = P.filter(function (x) { return x.id === "basic-livelihood"; })[0];
    var blr = judge(bl, c);
    P.forEach(function (prog) {
      var r = judge(prog, c);
      /* 생계급여 수급자는 국민취업지원제도 참여 불가 */
      if (prog.id === "kua" && r.status !== "out" && blr.status !== "out" && c.pct <= 32) {
        r.status = "out";
        r.reason = "생계급여 수급자는 참여할 수 없음";
      }
      out.push(r);
    });
    return { c: c, list: out };
  }

  /* ── 렌더 ─────────────────────────────────────────────── */
  var el = function (tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };

  function chipRow(host, items, cur, onPick, cls) {
    host.innerHTML = "";
    items.forEach(function (it) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pick" + (cls ? " " + cls : "") + (it.v === cur ? " on" : "");
      b.setAttribute("aria-pressed", it.v === cur ? "true" : "false");
      b.innerHTML = '<b>' + it.label + "</b>" + (it.desc ? "<i>" + it.desc + "</i>" : "");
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

    chipRow(document.getElementById("pick-income"), INCOME_STEPS.map(function (s) {
      return { v: s.v, label: s.label };
    }), S.income, function (v) { S.income = v; renderInputs(); render(); });

    chipRow(document.getElementById("pick-house"), HOUSEHOLDS.map(function (h) {
      return { v: h.v, label: h.label };
    }), S.household, function (v) {
      S.household = v;
      var h = HOUSEHOLDS.filter(function (x) { return x.v === v; })[0];
      S.size = h.size;
      if (v !== "family" && v !== "oneparent") S.child = "";
      if ((v === "family" || v === "oneparent") && !S.child) S.child = "kid";
      syncHouse();
      renderInputs(); render();
    });

    chipRow(document.getElementById("pick-region"), [
      { v: "metro", label: "수도권" }, { v: "nonmetro", label: "비수도권" }
    ], S.region, function (v) { S.region = v; renderInputs(); render(); });

    var cw = document.getElementById("child-wrap");
    cw.hidden = !(S.household === "family" || S.household === "oneparent");
    if (!cw.hidden) {
      chipRow(document.getElementById("pick-child"), CHILDREN.map(function (x) {
        return { v: x.v, label: x.label };
      }), S.child, function (v) { S.child = v; renderInputs(); render(); });
    }
    syncHouse();
  }

  function syncAge() {
    document.getElementById("age").value = S.age;
    document.getElementById("age-out").textContent = "만 " + S.age + "세";
  }
  function syncHouse() {
    var sel = document.getElementById("size");
    sel.value = String(S.size);
  }

  var FILTER = "all";
  function statusChip(st) {
    if (st === "check") return '<span class="st check">확인 필요</span>';
    if (st === "near") return '<span class="st near">경계</span>';
    return '<span class="st ok">조건 충족</span>';
  }

  function cardHTML(r, c) {
    var p = r.prog, a = r.amt;
    var kind = D.kinds[p.kind];
    var gaps = r.gaps.length ? '<p class="gaps"><b>공고·심사로 확인할 것</b> ' + r.gaps.join(" · ") + "</p>" : "";
    var conds = p.conditions.map(function (x) { return "<li>" + x + "</li>"; }).join("");
    return '' +
      '<li class="card" data-kind="' + p.kind + '">' +
        '<div class="card-top">' +
          '<div class="card-name"><b>' + p.name + '</b><span>' + p.org + "</span></div>" +
          '<span class="kind ' + kind.tone + '">' + kind.label + "</span>" +
        "</div>" +
        '<p class="card-amt">' + a.main + (a.sub ? '<small>' + a.sub + "</small>" : "") + "</p>" +
        '<div class="card-rows">' +
          "<div><dt>신청 시기</dt><dd>" + p.deadlineText + "</dd></div>" +
          '<div><dt>신청처</dt><dd><a href="' + p.applyUrl + '" target="_blank" rel="noopener">' + p.applyLabel + " ↗</a></dd></div>" +
          "<div><dt>출처 확인일</dt><dd>" + D.checked + "</dd></div>" +
        "</div>" +
        '<div class="card-state">' + statusChip(r.status) +
          (r.viaYouth ? '<span class="via">청년 연령이라 함께 판독</span>' : "") +
        "</div>" +
        gaps +
        '<details class="card-more"><summary>판정 근거·조건 ' + p.conditions.length + "개</summary>" +
          "<ul>" + conds + "</ul>" +
          '<p class="src">출처 <a href="' + p.source.url + '" target="_blank" rel="noopener">' + p.source.label + "</a>" +
          (p.source2 ? ' · <a href="' + p.source2.url + '" target="_blank" rel="noopener">' + p.source2.label + "</a>" : "") + "</p>" +
          (p.note ? '<p class="note">' + p.note + "</p>" : "") +
        "</details>" +
      "</li>";
  }

  function render() {
    var res = run();
    var c = res.c;
    var list = res.list;

    /* 판정 요약 */
    var live = list.filter(function (r) { return r.status !== "out"; });
    var out = list.filter(function (r) { return r.status === "out"; });
    var fixed = live.reduce(function (s, r) { return s + (r.amt.fixed ? r.amt.cash : 0); }, 0);
    var max = live.reduce(function (s, r) { return s + r.amt.cash; }, 0);

    var vmax = document.getElementById("v-max");
    vmax.innerHTML = man(max) > 0
      ? "연 <em>" + won(man(max)) + "만원</em>"
      : "현금 항목 없음";
    document.getElementById("v-sub").innerHTML = man(max) > 0
      ? "이 중 <b>" + won(man(fixed)) + "만원</b>은 금액이 정해진 항목, 나머지는 소득·심사에 따라 달라집니다."
      : "선택하신 조건에서는 현금성 항목이 없습니다. 아래 융자·훈련 항목을 확인하세요.";

    var counts = { cash: 0, voucher: 0, loan: 0, training: 0, saving: 0 };
    live.forEach(function (r) { counts[r.prog.kind]++; });
    document.getElementById("v-stats").innerHTML =
      "<div><dt>판독 항목</dt><dd>" + live.length + "건<small>전체 " + list.length + "건 중</small></dd></div>" +
      "<div><dt>현금성</dt><dd>" + (counts.cash + counts.saving) + "건<small>현금·자산형성</small></dd></div>" +
      "<div><dt>감면·바우처</dt><dd>" + (counts.voucher + counts.training) + "건<small>보험료·훈련·문화</small></dd></div>";

    var top = live.slice().sort(function (a, b) { return b.amt.cash - a.amt.cash; })[0];
    var soon = live.filter(function (r) { return r.prog.deadlineState === "upcoming" || r.prog.deadlineState === "closing" || r.prog.deadlineState === "seasonal"; });
    document.getElementById("v-note").innerHTML =
      (top && top.amt.cash > 0 ? "가장 큰 항목은 <b>" + top.prog.name + "</b>(" + top.amt.main + "). " : "") +
      (soon.length ? "신청 시기가 정해진 항목이 " + soon.length + "건 있습니다." : "대부분 상시 신청 항목입니다.");

    /* 내 소득 위치 */
    var pct = Math.min(250, Math.max(0, c.pct));
    var bar = document.getElementById("median-bar");
    bar.querySelector(".marker").style.left = (pct / 250 * 100) + "%";
    document.getElementById("median-now").innerHTML = "가구 월소득 <b>" + won(S.income) + "만원</b> · 중위소득 <b>" + Math.round(c.pct) + "%</b> (" + c.size + "인 가구 기준 " + won(man(c.median)) + "만원)";

    /* 카드 */
    var host = document.getElementById("cards");
    host.innerHTML = "";
    var shown = live.slice().sort(function (a, b) {
      var rank = { ok: 0, near: 1, check: 2 };
      if (b.amt.cash !== a.amt.cash) return b.amt.cash - a.amt.cash;
      return rank[a.status] - rank[b.status];
    });
    if (FILTER !== "all") shown = shown.filter(function (r) { return r.prog.kind === FILTER; });
    if (!shown.length) {
      host.innerHTML = '<li class="empty">이 분류에 해당하는 항목이 없습니다. 위에서 다른 유형을 골라 보세요.</li>';
    } else {
      host.innerHTML = shown.map(function (r) { return cardHTML(r, c); }).join("");
    }

    /* 해당 없음 */
    var exHost = document.getElementById("excluded");
    document.getElementById("excluded-count").textContent = out.length;
    exHost.innerHTML = out.length ? out.map(function (r) {
      return "<li><b>" + r.prog.name + "</b><span>" + r.reason + "</span></li>";
    }).join("") : "<li class=\"empty\">해당 없음으로 판정된 항목이 없습니다.</li>";

    /* 필터 카운트 */
    document.querySelectorAll("[data-filter]").forEach(function (b) {
      var k = b.getAttribute("data-filter");
      var n = k === "all" ? live.length : live.filter(function (r) { return r.prog.kind === k; }).length;
      b.querySelector("i").textContent = n;
    });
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
    b.className = "linkbtn";
    b.style.cssText = "background:none;border:0;padding:0;color:#FFC79B;font:inherit;text-decoration:underline;cursor:pointer";
    b.textContent = "이메일로 알려주기";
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
    var size = document.getElementById("size");
    size.addEventListener("change", function () {
      S.size = parseInt(size.value, 10);
      render();
    });
    document.querySelectorAll("[data-filter]").forEach(function (b) {
      b.addEventListener("click", function () {
        FILTER = b.getAttribute("data-filter");
        document.querySelectorAll("[data-filter]").forEach(function (x) { x.classList.toggle("on", x === b); });
        render();
      });
    });
    document.getElementById("reset").addEventListener("click", function () {
      S = { type: "worker", age: 32, income: 250, household: "single", size: 1, region: "metro", child: "" };
      FILTER = "all";
      document.querySelectorAll("[data-filter]").forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-filter") === "all"); });
      syncAge(); renderInputs(); render();
    });
    syncAge();
    renderInputs();
    render();
    document.body.classList.add("ready");
    document.dispatchEvent(new CustomEvent("benefit:ready"));
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
