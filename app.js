/* AI Agent 交辦卡產生器 — 純前端，不送出任何輸入 */
(function () {
  "use strict";

  var MAIN = ["goal", "context", "constraints", "deliverables"];
  var ADV = ["acceptance", "resources", "canDo", "cannotDo", "checkpoints", "budget", "format", "report", "risks"];
  var TEXT = ["goal", "intent", "context", "constraints", "deliverables"].concat(ADV);
  var el = {};
  TEXT.forEach(function (id) { el[id] = document.getElementById(id); });
  var form = document.getElementById("cardForm");
  var preview = document.getElementById("preview");
  var statusEl = document.getElementById("status");
  var progressText = document.getElementById("progressText");
  var meterBar = document.getElementById("meterBar");
  var visualCount = document.getElementById("visualCount");
  var copyBtn = document.getElementById("copyBtn");
  var copyLabel = document.getElementById("copyLabel");
  var optionalBlock = document.getElementById("optionalBlock");
  var cueMode = document.getElementById("cueMode");
  var modeBadge = document.getElementById("modeBadge");
  var checklist = document.getElementById("checklist");
  var advCount = document.getElementById("advCount");

  var SAMPLE = {
    goal: "把現有的專案 README 整理成一份給新成員的上手指南，讓第一次加入的人能在半天內把開發環境跑起來。",
    intent: "減少資深同事重複回答安裝問題，讓新成員第一天就能自己把專案跑起來。",
    context: "讀者是第一次接觸這個專案的工程師，熟悉 Git 與命令列，但不了解專案結構。\n目前只有一份 README，內容偏功能介紹，缺少安裝順序與常見錯誤的處理方式。",
    constraints: "只使用 README 與專案內既有文件的資訊，不自行補充不存在的步驟\n使用正體中文，專有名詞保留原文\n全文不超過 800 字",
    deliverables: "一份上手指南，包含：適用對象、環境需求、安裝與啟動步驟、驗證方式、常見錯誤與排除。",
    acceptance: "每個步驟都附上可直接執行的指令\n照步驟操作能通過驗證方式那一段\n文件中沒有 README 以外的步驟；若有推測，已另外標示",
    resources: "附件：README.md 與專案內 docs/ 資料夾\n只讀取這些檔案",
    canDo: "閱讀提供的文件\n在工作區建立新的文件檔",
    cannotDo: "不要修改任何原始檔案或設定\n不要提交、推送或部署\n不要安裝需要系統權限的軟體",
    checkpoints: "整理前先列出指南大綱給我確認\n發現文件互相矛盾時停下來問我",
    budget: "同一問題嘗試 2 次仍失敗就停下來回報",
    format: "Markdown 檔 onboarding-guide.md，正體中文",
    report: "先附上完成的指南全文，再條列你不確定、需要人工確認的地方。",
    risks: "README 可能過時；若步驟與 docs/ 不一致，以 docs/ 為準並在回報中註明。",
    priority: "中"
  };

  function val(id) { return (el[id] && el[id].value || "").replace(/\r\n?/g, "\n").trim(); }
  function priority() {
    var c = form.querySelector('input[name="priority"]:checked');
    return c ? c.value : "";
  }
  function modeOn() { return !!(cueMode && cueMode.checked); }

  // 多行內容：若每行都不是清單格式，轉成條列
  function block(text, asList) {
    var lines = text.split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
    if (!asList || lines.length < 2) return text;
    var alreadyList = lines.every(function (l) { return /^([-*+]|\d+[.)]|\[[ xX]\])\s/.test(l); });
    if (alreadyList) return lines.join("\n");
    return lines.map(function (l) { return "- " + l; }).join("\n");
  }

  function filledFlags() {
    return MAIN.map(function (id) { return val(id).length > 0; });
  }

  var CUE_LINES = [
    "這張卡交給有自己雲端電腦工作區的 Cue／Manus Agent。",
    "可以使用的工具：在你的工作區使用瀏覽器、檔案與程式工具，查閱公開網頁、整理資料並產出檔案。",
    "帳號範圍：除非我在這張卡明確授權，不要登入我的私人帳號，也不要使用已連接的服務對外動作。",
    "來源：每個關鍵事實與數字都附上來源連結，並區分「來源寫明的事實」與「你的推論」；查不到的不要補。",
    "計畫：開始前先列出簡短的執行步驟或待辦清單，完成後逐項標示完成狀態。",
    "檢查點：寄信、打電話、傳訊息、付款、下單、發布、刪除，以及任何對外或不可逆的動作，執行前一律先停下來問我，等我確認。",
    "交付：把最終成果整理成可下載的檔案（依「交付格式」；未指定時用 Markdown，表格用 .csv 或 .xlsx），不要只留在對話裡。",
    "排程任務不要跳過確認：不要開啟「跳過確認」之類的設定，每次要寄送、發布或張貼前仍先問我。",
    "若這是排程或定期任務：建立排程後要檢查已儲存的內容、時間與來源。"
  ];

  function buildCard() {
    var flags = filledFlags();
    var any = TEXT.some(function (id) { return val(id); }) || priority();
    if (!any) {
      return "# AI Agent 交辦卡\n\n（在左側填寫內容，或按「載入範例」看看效果。\n交辦卡會隨著輸入即時更新。）";
    }
    var out = ["# AI Agent 交辦卡" + (modeOn() ? "（Cue／Manus）" : ""), "", "請依照以下交辦內容執行。若資訊不足或有衝突，先列出需要確認的問題，不要自行假設。"];
    var sections = [
      ["任務目標", "goal", false],
      ["意圖與期望終局", "intent", false],
      ["背景／必要脈絡", "context", false],
      ["可用資源與起點", "resources", true],
      ["執行要求或限制", "constraints", true],
      ["邊界：可以做", "canDo", true],
      ["邊界：不可以做", "cannotDo", true],
      ["成功標準／驗收條件", "acceptance", true],
      ["自主程度與檢查點", "checkpoints", true],
      ["預算／時間上限", "budget", true],
      ["交付成果", "deliverables", true],
      ["交付格式", "format", true],
      ["回報方式", "report", true],
      ["風險與已知坑", "risks", true]
    ];
    sections.forEach(function (s) {
      var v = val(s[1]);
      if (!v) return;
      out.push("", "## " + s[0], block(v, s[2]));
    });
    if (priority()) out.push("", "## 優先度", priority());
    if (modeOn()) {
      out.push("", "## Cue／Manus 執行約定");
      CUE_LINES.forEach(function (l) { out.push("- " + l); });
    }
    out.push("", "---", "完成後請對照「成功標準／驗收條件」自我檢查一次；最終是否採用，由我驗收決定。");
    return out.join("\n");
  }

  var CHECKS = [
    ["goal", "還沒寫任務目標"],
    ["intent", "還沒寫意圖與期望終局"],
    ["deliverables", "還沒寫交付成果"],
    ["acceptance", "還沒寫驗收標準"],
    ["cannotDo", "還沒設邊界（不可以做）"],
    ["checkpoints", "還沒設檢查點（何時停下問你）"],
    ["resources", "還沒給可用資源與起點"]
  ];

  function renderChecklist(any) {
    if (!checklist) return;
    if (!any) { checklist.hidden = true; checklist.innerHTML = ""; checklist.removeAttribute("data-sig"); return; }
    var missing = CHECKS.filter(function (c) { return !val(c[0]); });
    // 內容沒變就不重建，避免按下按鈕時因欄位 blur 觸發 change 而把按鈕換掉
    var sig = "m:" + missing.map(function (c) { return c[0]; }).join(",");
    checklist.hidden = false;
    if (checklist.getAttribute("data-sig") === sig) return;
    checklist.setAttribute("data-sig", sig);
    checklist.innerHTML = "";
    var title = document.createElement("p");
    title.className = "checklist-title";
    if (!missing.length) {
      checklist.classList.add("is-ok");
      if (checklist.getAttribute("data-sig") === "ok") return;
      checklist.setAttribute("data-sig", "ok");
      title.textContent = "交辦前檢查：重要項目都寫了。送出前仍請自己再看一次邊界與驗收條件。";
      checklist.appendChild(title);
      return;
    }
    checklist.classList.remove("is-ok");
    title.textContent = "交辦前檢查：還有 " + missing.length + " 項可以補強";
    checklist.appendChild(title);
    var ul = document.createElement("ul");
    missing.forEach(function (c) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "check-jump";
      b.textContent = c[1];
      b.setAttribute("data-target", c[0]);
      li.appendChild(b);
      ul.appendChild(li);
    });
    checklist.appendChild(ul);
  }

  if (checklist) {
    checklist.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".check-jump");
      if (!b) return;
      var t = document.getElementById(b.getAttribute("data-target"));
      if (!t) return;
      if (ADV.indexOf(t.id) >= 0) optionalBlock.open = true;
      t.focus({ preventScroll: true });
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      t.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    });
  }

  var currentText = "";
  function render() {
    var flags = filledFlags();
    var count = flags.filter(Boolean).length;
    var any = TEXT.some(function (id) { return val(id); }) || !!priority();
    currentText = buildCard();
    preview.textContent = currentText;
    preview.classList.toggle("is-empty", !any);
    progressText.textContent = "主要欄位已填 " + count + " / 4";
    meterBar.style.width = (count / 4 * 100) + "%";
    visualCount.textContent = String(count);
    document.querySelectorAll(".fb-card").forEach(function (c) {
      c.classList.toggle("is-filled", !!flags[+c.getAttribute("data-layer")]);
    });
    if (window.__handoffVisual) window.__handoffVisual.setFilled(flags);
    if (modeBadge) {
      modeBadge.textContent = modeOn() ? "Cue/Manus 模式" : "通用模式";
      modeBadge.classList.toggle("is-generic", !modeOn());
    }
    var advFilled = ADV.filter(function (id) { return val(id); }).length + (priority() ? 1 : 0);
    if (advCount) advCount.textContent = advFilled ? "已填 " + advFilled + " 項" : "";
    renderChecklist(any);
  }

  function setStatus(msg, isError) {
    statusEl.textContent = msg;
    statusEl.classList.toggle("is-error", !!isError);
  }

  form.addEventListener("input", function () { render(); });
  form.addEventListener("change", function () { render(); });
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  if (cueMode) cueMode.addEventListener("change", function () {
    render();
    setStatus(modeOn() ? "已開啟 Cue/Manus 模式，交辦卡加上 Cue／Manus 執行約定。" : "已切換為通用模式，交辦卡不含 Cue／Manus 專屬段落。");
  });

  function clearAll() {
    TEXT.forEach(function (id) { el[id].value = ""; });
    form.querySelectorAll('input[name="priority"]').forEach(function (r) { r.checked = r.value === ""; });
  }

  function applySample(sample) {
    clearAll();
    TEXT.forEach(function (id) { el[id].value = sample[id] || ""; });
    var p = sample.priority || "";
    var r = form.querySelector('input[name="priority"][value="' + p + '"]');
    if (r) r.checked = true;
    var hasAdv = ADV.some(function (id) { return !!sample[id]; }) || !!p;
    optionalBlock.open = hasAdv;
    render();
  }

  function scrollToTool() {
    el.goal.focus({ preventScroll: true });
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("tool").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  document.getElementById("loadSample").addEventListener("click", function () {
    applySample(SAMPLE);
    setStatus("已載入範例，可以直接修改成你的任務。");
  });

  document.getElementById("resetForm").addEventListener("click", function () {
    form.reset();
    clearAll();
    optionalBlock.open = false;
    render();
    setStatus("已清除所有欄位。");
    el.goal.focus();
  });

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "-9999px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    var ok = false;
    try {
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      ok = document.execCommand("copy");
    } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  function selectPreview() {
    try {
      var range = document.createRange();
      range.selectNodeContents(preview);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) {}
  }

  var copyTimer = null;
  copyBtn.addEventListener("click", async function () {
    var text = currentText;
    var ok = false;
    if (navigator.clipboard && window.isSecureContext) {
      try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; }
    }
    if (!ok) ok = fallbackCopy(text);
    if (ok) {
      setStatus("已複製交辦卡，可以手動貼給 Cue Agent 或其他 AI Agent。");
      copyLabel.textContent = "已複製";
      copyBtn.classList.add("is-done");
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () { copyLabel.textContent = "複製交辦卡"; copyBtn.classList.remove("is-done"); }, 1800);
    } else {
      selectPreview();
      setStatus("無法自動複製，已幫你選取預覽內容，請按 Ctrl/⌘ + C 複製。", true);
    }
  });

  document.getElementById("downloadBtn").addEventListener("click", function () {
    try {
      var blob = new Blob([currentText + "\n"], { type: "text/markdown;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "handoff-card.md";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      setStatus("已下載 handoff-card.md。");
    } catch (e) {
      setStatus("這個瀏覽器無法下載檔案，請改用複製。", true);
    }
  });

  var CUE_SAMPLES = {
    research: {
      goal: "為讀書會蒐集「混合辦公如何影響團隊協作」的主要觀點與公開研究資料。",
      intent: "讓後續整理與撰寫有可靠的資料基礎，參加者能在討論中引用有來源的觀點。",
      context: "這是讀書會介紹資料的第一步，交給負責研究的 Cue Agent。\n參加者是團隊主管，討論時間 60 分鐘。完成後會先由我核對，再交給資料整理 Agent。",
      constraints: "只使用可查證的公開來源，區分事實與推論\n無法確認的資訊要標示出來",
      deliverables: "Markdown 清單，列出 5 筆資料；每筆包含標題、來源連結與一句摘要。",
      acceptance: "共 5 筆，每筆都有可開啟的來源連結\n每筆摘要都能在來源中找到依據\n事實與推論已分開標示",
      cannotDo: "不要自行發布或傳給其他 Agent\n不要寄信或聯絡任何人\n不要登入需要帳號的資料庫",
      checkpoints: "完成後交回給我驗收，不要直接進入下一步",
      report: "先列出研究結果，再列出不確定、需要人工確認的地方。",
      priority: "中"
    },
    organize: {
      goal: "把讀書會研究資料去重，歸納成三個討論主題。",
      intent: "讓 60 分鐘的討論有清楚的三條主軸，並讓主持人知道哪些資料有爭議。",
      context: "這是讀書會介紹資料的第二步，交給負責資料整理的 Cue Agent。\n請在這裡附上已由負責人確認的研究清單與讀書會議程。",
      constraints: "只使用我提供的資料\n保留原始來源，不補入資料中沒有的結論",
      deliverables: "Markdown 表格，欄位為：討論主題、重點、來源。\n另一份清單列出互相矛盾或待確認的地方。",
      acceptance: "剛好三個討論主題\n每一列都保留原始來源\n沒有資料中不存在的結論",
      cannotDo: "不要自行發布\n不要修改我提供的原始資料檔",
      checkpoints: "完成後交回給我驗收",
      report: "先附上整理表，再列出待確認問題。",
      priority: "中"
    },
    draft: {
      goal: "寫一篇讓參加者在會前閱讀的讀書會介紹草稿。",
      intent: "讓參加者在會前 10 分鐘內讀完，並帶著問題來討論。",
      context: "這是讀書會介紹資料的第三步，交給負責撰寫草稿的 Cue Agent。\n讀者是參加讀書會的團隊主管。請在這裡附上已確認的整理表，以及讀書會時間與地點。",
      constraints: "使用正體中文，全文 800 字以內\n只根據已確認的整理資料撰寫",
      deliverables: "一份 Markdown 草稿，包含讀書會介紹、三個討論問題與參考來源。",
      acceptance: "800 字以內\n有三個討論問題\n每個引用的觀點都附參考來源",
      cannotDo: "不要自行對外發布或寄給參加者\n最終內容由負責人核准",
      checkpoints: "完成草稿後交回給我，由負責人決定是否採用",
      report: "先附上草稿全文，再列出需要人工核對的內容。",
      priority: "中"
    }
  };

  document.querySelectorAll("[data-cue-sample]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var sample = CUE_SAMPLES[btn.getAttribute("data-cue-sample")];
      if (!sample) return;
      applySample(sample);
      setStatus("已載入 Cue 流程範例，可以直接修改；完成後複製並手動貼給 Cue Agent。");
      scrollToTool();
    });
  });

  /* ---------- 跨產業範例 ---------- */
  var EXAMPLES = [
    {
      id: "competitor", cat: "研究", tag: "市場研究", principle: "給工具與邊界",
      title: "競品比較表",
      desc: "比較 5 個競品的定位、價格與功能，整理成表格並附來源。",
      data: {
        goal: "比較我們產品與 5 個主要競品，產出一份競品比較表與重點摘要。",
        intent: "下週產品會議要決定下一季優先做哪些功能；比較表要讓團隊看出競品有、我們沒有的功能。",
        context: "我們是提供中小企業使用的線上預約系統（虛構）。\n已知競品：A、B、C、D、E（請替換成實際名稱與網址）。\n讀者是產品與業務主管，不需要技術細節。",
        constraints: "只使用公開網頁上的資訊，價格以官網公告為準\n每個數字都附來源連結與查閱日期\n區分「官網寫明」與「你的推論」",
        deliverables: "一份競品比較表，以及一段 300 字內的重點摘要，列出 3 個值得注意的差距。",
        acceptance: "5 個競品都有資料，缺漏處標示「未公開」而不是留白\n比較欄位一致：定位、目標客群、方案價格、核心功能、整合\n每個價格都能對回來源連結\n摘要中的每個判斷都有表格資料支持",
        resources: "競品官網與公開價格頁\n我們產品的功能清單（附件）",
        canDo: "瀏覽公開網站\n下載公開的產品介紹 PDF\n在工作區建立表格與文件",
        cannotDo: "不要註冊試用或登入任何競品帳號\n不要填寫聯絡表單或向業務索取報價\n不要對外發布或分享結果",
        checkpoints: "先列出比較欄位與資料來源清單給我確認，再開始填表\n遇到價格需要詢價才能得知時，停下來標記",
        budget: "每個競品最多查 5 個頁面；同一頁失敗 2 次就跳過並註明",
        format: "比較表 .xlsx（另附 .csv），摘要 .md，正體中文",
        report: "先給比較表與摘要，再列出查不到或互相矛盾的資料。",
        risks: "價格頁可能依地區或幣別不同；請註明看到的幣別與方案條件。",
        priority: "高"
      }
    },
    {
      id: "earnings", cat: "研究", tag: "投資／財報", principle: "明確完成定義",
      title: "財報研究摘要",
      desc: "整理一家公司最近四季財報重點，只做資訊整理，不給投資建議。",
      data: {
        goal: "整理某上市公司最近四季的財報重點，產出一份研究摘要。",
        intent: "讓我在閱讀法說會資料前，先掌握營收、獲利與管理層說法的變化；這是資訊整理，不是投資建議。",
        context: "目標公司：（請填入公司名稱與股票代號）。\n我已有基本財務知識，想看趨勢與變化原因，而不是名詞解釋。",
        constraints: "只使用公司公告、財報原文與交易所公開資訊\n所有數字標明單位、幣別與期間\n不預測股價，不給買進或賣出建議",
        deliverables: "一份研究摘要：四季營收、毛利率、營業利益、淨利的表格，加上管理層提到的主要成長動能與風險。",
        acceptance: "表格包含四季數據，並附季增與年增變化\n每個數字都能對回原始財報或公告連結\n風險段落只整理公司揭露的內容\n文末註明「本摘要為資訊整理，非投資建議」",
        resources: "公司投資人關係網站、公開資訊觀測站或交易所公告",
        canDo: "下載公開財報 PDF\n在工作區用程式計算比率並製作表格",
        cannotDo: "不要登入券商或任何交易帳號\n不要下單或進行任何交易\n不要在社群或論壇發文詢問",
        checkpoints: "找到的財報版本若有重編或更正，先告訴我要用哪一版",
        budget: "以最近四季為範圍，不往前延伸",
        format: "摘要 .md 加數據表 .xlsx，正體中文",
        report: "先給摘要，再列出數據來源不一致或需要人工確認的地方。",
        risks: "不同網站的數字可能因會計準則或重編而不同；以公司原始公告為準。",
        priority: "中"
      }
    },
    {
      id: "social-calendar", cat: "商業", tag: "行銷", principle: "先寫意圖",
      title: "社群內容月曆",
      desc: "規劃一個月的社群貼文主題與草稿，不排程、不發布。",
      data: {
        goal: "規劃下個月的社群內容月曆，包含每週貼文主題與草稿。",
        intent: "讓小編不用每週臨時想主題，並讓內容圍繞「新品上市」這個主軸，帶動官網新品頁的瀏覽。",
        context: "品牌是一個虛構的手沖咖啡器具品牌，語氣親切、不誇大。\n平台：Instagram 與 Facebook，每週 3 篇。\n目標受眾：25–40 歲、剛開始接觸手沖咖啡的人。",
        constraints: "每篇草稿 120 字內，附 3 個建議 hashtag\n不使用「第一」「最強」等無法證明的說法\n不引用他人照片或文章內容",
        deliverables: "一份 4 週的內容月曆，共 12 篇，每篇包含日期、平台、主題、草稿與搭配素材建議。",
        acceptance: "共 12 篇，每週 3 篇\n至少 6 篇與新品上市相關\n每篇都有草稿與素材建議\n沒有誇大或無法證明的宣稱",
        resources: "品牌過去的貼文範例（附件）\n新品介紹頁（請填入連結）",
        canDo: "參考品牌公開的社群貼文\n在工作區建立表格",
        cannotDo: "不要登入任何社群帳號\n不要排程或發布任何貼文\n不要回覆留言或私訊",
        checkpoints: "先給我 4 週的主題架構確認，再寫每篇草稿",
        format: "內容月曆 .xlsx，另附每篇草稿的 .md",
        report: "先給月曆，再列出你不確定是否符合品牌語氣的地方。",
        priority: "中"
      }
    },
    {
      id: "leads", cat: "商業", tag: "業務", principle: "給工具與邊界",
      title: "潛在客戶名單整理",
      desc: "從公開資料整理潛在客戶名單，明確禁止聯絡任何人。",
      data: {
        goal: "從公開資料整理一份 30 家潛在客戶公司名單，供業務評估。",
        intent: "讓業務下週能從名單中挑出優先拜訪對象；這一步只做整理，不做任何接觸。",
        context: "我們提供虛構的企業員工教育訓練服務。\n目標：台灣北部、員工 50–300 人、近期有公開徵才或擴編訊息的公司。",
        constraints: "只使用公司官網、公開新聞與公開徵才頁\n只記錄公司層級的公開資訊，不蒐集個人的私人聯絡方式\n每筆附上資料來源連結",
        deliverables: "一份名單，欄位：公司名稱、產業、規模（若公開）、符合條件的依據、來源連結、備註。",
        acceptance: "最多 30 家，每家都有符合條件的依據與來源\n沒有重複的公司\n沒有個人手機、私人 email 等個人資料\n不符合條件的公司沒有列入",
        resources: "公開的公司名錄、新聞與徵才網站",
        canDo: "瀏覽公開網頁\n在工作區整理成表格",
        cannotDo: "不可寄信、打電話、傳訊息或在社群聯絡任何公司或個人\n不可填寫網站上的聯絡表單\n不可購買名單或登入付費資料庫",
        checkpoints: "先給我前 5 筆樣本確認欄位與判斷標準，再繼續整理",
        budget: "最多 30 家；找不到足夠符合的公司時，如實回報數量",
        format: "名單 .xlsx（另附 .csv），正體中文",
        report: "先給名單，再說明篩選方式與排除的情況。",
        risks: "公司規模資訊可能過時；請註明資料來源日期。",
        priority: "高"
      }
    },
    {
      id: "prd", cat: "產品與工程", tag: "產品經理", principle: "補上它看不到的背景",
      title: "PRD 初稿＋訪談整理",
      desc: "把使用者訪談紀錄整理成洞察，再寫出 PRD 初稿。",
      data: {
        goal: "整理 6 份使用者訪談紀錄，並根據整理結果寫出一份 PRD 初稿。",
        intent: "讓團隊在規劃會議上有共同的需求基礎，聚焦在使用者最常遇到的問題，而不是直接跳到解法。",
        context: "產品是虛構的團隊任務管理工具。\n附件是 6 份已去除個人姓名的訪談紀錄。\n讀者是工程、設計與業務主管。",
        constraints: "洞察必須能對回訪談原文，附上訪談編號\n不要加入訪談中沒有提到的需求\nPRD 中的功能建議要標明對應的洞察",
        deliverables: "一份訪談整理（主題、代表性引言、出現次數），以及一份 PRD 初稿（問題、目標、使用者故事、功能範圍、不在範圍內、待確認問題）。",
        acceptance: "每個洞察都附訪談編號與引言\nPRD 的每個功能建議都能對應到洞察\nPRD 有「不在範圍內」段落\n待確認問題另外列出",
        resources: "附件：interview-01 至 interview-06（已去識別化）\n現有產品功能列表（附件）",
        canDo: "閱讀附件\n在工作區建立文件",
        cannotDo: "不要把訪談內容上傳到其他外部服務\n不要聯絡受訪者\n不要修改附件原檔",
        checkpoints: "完成訪談整理後先交給我確認，再開始寫 PRD",
        format: "訪談整理 .md，PRD 初稿 .md，正體中文",
        report: "先給兩份文件，再列出訪談之間互相矛盾的地方。",
        priority: "高"
      }
    },
    {
      id: "tech-choice", cat: "產品與工程", tag: "工程", principle: "設檢查點",
      title: "技術選型評估報告",
      desc: "比較 3 個技術方案的優缺點，不改動任何正式環境。",
      data: {
        goal: "比較 3 個背景工作佇列方案，產出技術選型評估報告。",
        intent: "讓技術主管在架構討論時，能根據團隊現況做出選擇；報告提供比較與建議，不替團隊做決定。",
        context: "團隊使用 Python 與 PostgreSQL，部署在雲端容器環境（虛構）。\n候選方案：（請填入 3 個方案名稱）。\n重視：維運成本、重試機制、監控、與現有資料庫的整合。",
        constraints: "以官方文件與公開的原始碼庫為主要來源\n每個比較項目說明依據\n建議要寫出適用前提與不適用情況",
        deliverables: "一份評估報告：比較表、各方案優缺點、風險、建議與適用前提，以及概念驗證的建議步驟。",
        acceptance: "3 個方案都依相同項目比較\n每個關鍵說法附官方文件連結\n建議有寫出前提條件\n概念驗證步驟可以在測試環境執行",
        resources: "各方案官方文件\n目前系統架構說明（附件）",
        canDo: "閱讀公開文件\n在自己的工作區安裝套件做小型概念驗證",
        cannotDo: "不要連線到正式環境或測試環境的伺服器與資料庫\n不要修改任何專案程式碼或設定\n不要建立雲端資源或產生費用",
        checkpoints: "先給我比較項目清單確認\n若概念驗證需要任何帳號或金鑰，停下來問我",
        budget: "概念驗證以 1 個工作區內的最小範例為限",
        format: "報告 .md，比較表 .csv，正體中文，技術名詞保留原文",
        report: "先給報告，再列出無法確認或文件沒寫清楚的地方。",
        priority: "中"
      }
    },
    {
      id: "contract", cat: "專業服務", tag: "法務／合約", principle: "明確完成定義",
      title: "合約重點摘要",
      desc: "摘要合約的義務、期限與風險條款，註明非法律意見。",
      data: {
        goal: "摘要一份服務合約的重點條款，列出需要注意的地方。",
        intent: "讓業務負責人在與法務討論前，先掌握雙方義務、期限與可能的風險，準備好要問法務的問題。",
        context: "附件是一份虛構的 B2B 服務合約草稿。\n我們是服務提供方。\n讀者不是法律專業人員。",
        constraints: "只根據合約原文摘要，引用時附條號\n不判斷條款是否合法或是否應該簽署\n用一般人看得懂的說法",
        deliverables: "一份重點摘要：合約期間與終止、雙方義務、付款條件、責任限制、保密、需要注意的條款，以及建議詢問法務的問題。",
        acceptance: "每個重點都附條號\n沒有出現「可以簽」「沒有問題」這類判斷\n列出至少 3 個建議詢問法務的問題\n文末註明「本摘要非法律意見，請由合格專業人士審閱」",
        resources: "附件：service-agreement-draft.pdf",
        canDo: "閱讀附件\n在工作區建立文件",
        cannotDo: "不要把合約上傳到其他外部服務\n不要回覆或寄送任何與合約相關的信件\n不要修改合約內容",
        checkpoints: "完成摘要後交回給我，由我決定是否交給法務",
        format: "摘要 .md，正體中文",
        report: "先給摘要，再列出原文不清楚或可能有歧義的條款。",
        priority: "高"
      }
    },
    {
      id: "jd", cat: "專業服務", tag: "人資", principle: "補上它看不到的背景",
      title: "職缺 JD 與面試題",
      desc: "撰寫職缺說明與結構化面試題，避免涉及歧視性條件。",
      data: {
        goal: "撰寫一份「客戶成功經理」職缺說明，以及一組結構化面試題。",
        intent: "讓招募流程更一致，不同面試官能用相同標準評估候選人。",
        context: "公司是虛構的 40 人軟體公司，採混合辦公。\n這個職位需要與客戶開會、追蹤使用狀況、協助續約。\n附件是用人主管提供的工作內容重點。",
        constraints: "不寫年齡、性別、婚姻、外貌等與工作能力無關的條件\n薪資若未提供就寫「依經驗面議」\n面試題附上評估重點",
        deliverables: "一份職缺說明（角色介紹、工作內容、必要條件、加分條件、工作方式），以及 8 題結構化面試題與評分重點。",
        acceptance: "職缺說明包含上述五個部分\n共 8 題面試題，每題有評估重點\n沒有與工作能力無關的限制條件\n內容與附件的工作重點一致",
        resources: "附件：hiring-manager-notes.md",
        canDo: "閱讀附件\n參考公開的職缺說明寫法",
        cannotDo: "不要發布職缺到任何平台\n不要聯絡或搜尋特定求職者\n不要蒐集候選人個人資料",
        checkpoints: "先給我職缺說明草稿確認，再寫面試題",
        format: "職缺說明與面試題各一份 .md，正體中文",
        report: "先給成果，再列出附件中不清楚、需要用人主管補充的地方。",
        priority: "中"
      }
    },
    {
      id: "lesson", cat: "專業服務", tag: "教育", principle: "明確完成定義",
      title: "課程講義＋測驗",
      desc: "為一堂入門課準備講義與小測驗，附答案與對應段落。",
      data: {
        goal: "為一堂 50 分鐘的「資料視覺化入門」課準備講義與課後小測驗。",
        intent: "讓學員在課後能自己選對圖表類型，並用測驗確認是否理解。",
        context: "學員是沒有統計背景的大一學生（虛構課程）。\n授課方式為投影片搭配實作。\n老師希望內容生活化，多用日常例子。",
        constraints: "講義以條列為主，避免艱深術語；必要術語附解釋\n例子使用虛構或公開資料\n測驗題目要能在講義中找到依據",
        deliverables: "一份講義（學習目標、4 個單元、每單元重點與例子、常見錯誤），以及 10 題小測驗與答案。",
        acceptance: "講義有 4 個單元，每單元至少 1 個例子\n測驗共 10 題，每題附答案與對應的講義段落\n內容適合沒有統計背景的學員",
        resources: "老師提供的課程大綱（附件）",
        canDo: "閱讀附件\n參考公開的教學資料並附來源",
        cannotDo: "不要上傳到任何教學平台\n不要寄給學生\n不要使用有版權疑慮的圖片",
        checkpoints: "先給我講義大綱確認，再寫內容與測驗",
        format: "講義 .md（可另附簡報 .pptx），測驗與答案 .md",
        report: "先給成果，再列出可能超出學員程度的地方。",
        priority: "中"
      }
    },
    {
      id: "health-info", cat: "專業服務", tag: "醫療健康資訊", principle: "高風險交給人",
      title: "健康資訊整理",
      desc: "整理公開衛教資料的重點，註明非醫療建議，不做診斷。",
      data: {
        goal: "整理關於「成年人睡眠衛生」的公開衛教資訊，做成一份易讀的重點整理。",
        intent: "讓家人在和醫師討論前，先了解一般性的公開衛教建議；這不是診斷或個人化建議。",
        context: "讀者是一般成年人。\n希望內容中立，整理不同權威來源的共同建議。",
        constraints: "只使用政府衛生機關、醫院或專業學會的公開資料\n每個重點附來源連結\n不針對個人症狀給建議，不推薦藥物或劑量",
        deliverables: "一份重點整理，包含常見建議、各來源一致與不一致的地方，以及建議詢問醫師的問題。",
        acceptance: "每個重點都附權威來源連結\n沒有診斷、用藥或劑量建議\n文末註明「本整理非醫療建議，如有健康疑慮請諮詢醫療專業人員」",
        resources: "政府衛生機關、醫院與專業學會的公開衛教頁面",
        canDo: "瀏覽公開網頁\n在工作區建立文件",
        cannotDo: "不要登入任何醫療或健康 app 帳號\n不要預約門診\n不要在網路上詢問或分享個人健康資訊",
        checkpoints: "若來源之間建議互相矛盾，列出差異，不要自行選擇",
        format: "重點整理 .md，正體中文",
        report: "先給整理，再列出來源不一致或資料較舊的地方。",
        risks: "健康資訊可能更新；請註明來源的發布或更新日期。",
        priority: "中"
      }
    },
    {
      id: "trip", cat: "個人與生活", tag: "旅遊", principle: "高風險交給人",
      title: "旅遊行程規劃",
      desc: "規劃 5 天行程與交通、住宿選項，不下單、不付款。",
      data: {
        goal: "規劃一趟 5 天 4 夜的日本九州親子行程，附交通與住宿選項。",
        intent: "讓全家在訂票前比較不同安排，選出步調適合小孩、交通不累的方案。",
        context: "2 位大人、2 位小孩（6 歲、9 歲），從台北出發（虛構）。\n希望每天不超過 2 個主要景點，住宿希望有家庭房。\n預算上限：請填入。",
        constraints: "景點開放時間與交通資訊以官方網站為準，附來源\n交通時間要合理，避免當天多次換飯店\n價格標明查閱日期與幣別",
        deliverables: "一份每日行程表、2 個住宿選項比較，以及交通方式整理。",
        acceptance: "共 5 天，每天最多 2 個主要景點\n每天都有交通方式與預估時間\n住宿選項附價格、地點與來源\n列出需要提前預約的項目",
        resources: "景點與交通業者的官方網站\n家庭的日期與預算（請填入）",
        canDo: "瀏覽公開網站\n在工作區製作表格與文件",
        cannotDo: "不可訂票、訂房、下單或付款\n不可登入任何訂票或航空公司帳號\n不可寄信詢問業者",
        checkpoints: "先給我 2 種行程方向讓我選，再展開每日細節\n任何需要付款或預約的步驟都停下來交給我",
        format: "行程 .md 或 .pdf，比較表 .csv，正體中文",
        report: "先給行程，再列出價格可能變動或無法確認的資訊。",
        priority: "低"
      }
    },
    {
      id: "youtube", cat: "內容與創作", tag: "內容創作", principle: "先寫意圖",
      title: "YouTube 腳本研究",
      desc: "研究主題與觀眾常問的問題，寫出影片腳本初稿。",
      data: {
        goal: "研究「AI 工具如何協助個人整理筆記」這個主題，並寫出一支 8 分鐘 YouTube 影片的腳本初稿。",
        intent: "讓頻道吸引想提升工作效率的上班族，影片要讓觀眾看完後能馬上試一個方法。",
        context: "頻道是虛構的個人生產力頻道，風格輕鬆、實用。\n觀眾多半不是技術背景。\n過去影片平均 8–10 分鐘。",
        constraints: "腳本分成開場、3 個段落、結尾行動呼籲\n提到的工具功能要附來源\n不誇大效果，不使用未授權素材",
        deliverables: "一份主題研究摘要（觀眾常問的問題、相關影片的切入角度），以及一份腳本初稿（含畫面建議）。",
        acceptance: "研究摘要列出至少 5 個觀眾常問的問題，附來源\n腳本朗讀時間約 8 分鐘（約 2,000–2,400 字）\n每個段落都有畫面建議\n結尾有一個觀眾可以馬上試的行動",
        resources: "頻道過去的腳本範例（附件）\n公開的影片與文章",
        canDo: "瀏覽公開影片頁面與文章\n在工作區建立文件",
        cannotDo: "不要登入 YouTube 或任何社群帳號\n不要上傳、留言或發布\n不要下載他人影片素材",
        checkpoints: "完成研究摘要後先給我確認切入角度，再寫腳本",
        format: "研究摘要 .md，腳本 .md，正體中文",
        report: "先給成果，再列出需要查證的說法。",
        priority: "中"
      }
    },
    {
      id: "job-search", cat: "個人與生活", tag: "個人求職", principle: "給工具與邊界",
      title: "職缺整理",
      desc: "整理符合條件的職缺與要求，不投遞、不聯絡公司。",
      data: {
        goal: "整理目前公開的資深後端工程師職缺，做成比較表。",
        intent: "讓我在週末能快速挑出值得投遞的職缺，並知道每個職缺最重視的技能。",
        context: "我有 8 年後端經驗，熟悉 Go 與雲端服務（虛構）。\n希望在台北或遠端工作。\n不想考慮需要頻繁出差的職位。",
        constraints: "只使用公開的職缺頁面\n已關閉或過期的職缺不要列入\n每個職缺附原始連結與刊登日期（若有）",
        deliverables: "一份職缺比較表：公司、職稱、地點／遠端、主要技能要求、年資要求、出差要求、連結。",
        acceptance: "每個職缺都附可開啟的原始連結\n沒有過期職缺\n需要頻繁出差的職缺已排除或另外標示\n另附一段摘要，列出最常出現的 5 項技能要求",
        resources: "公開的求職網站與公司徵才頁",
        canDo: "瀏覽公開職缺頁面\n在工作區整理表格",
        cannotDo: "不可投遞任何職缺\n不可登入求職網站或 LinkedIn 帳號\n不可聯絡任何公司或招募人員",
        checkpoints: "整理完成後交給我，由我決定要投哪些",
        format: "比較表 .xlsx（另附 .csv），摘要 .md，正體中文",
        report: "先給比較表，再列出資訊不完整的職缺。",
        priority: "中"
      }
    },
    {
      id: "venue", cat: "個人與生活", tag: "活動籌辦", principle: "設檢查點",
      title: "活動場地比較",
      desc: "比較活動場地的容量、設備與價格，不聯絡廠商。",
      data: {
        goal: "比較 6 個適合 80 人工作坊的場地，產出比較表與推薦排序。",
        intent: "讓籌辦小組在開會時能從少數合適的場地中決定要詢問哪幾家；詢問與議價由人負責。",
        context: "活動是虛構的一日工作坊，需要投影設備、可移動桌椅與茶水區。\n地點希望在捷運站步行 10 分鐘內。\n預算上限：請填入。",
        constraints: "容量、設備與價格以場地方公開資訊為準，附來源\n沒有公開價格的標示「需詢價」\n推薦排序要說明理由",
        deliverables: "一份場地比較表與推薦前 3 名的理由。",
        acceptance: "6 個場地都有容量、設備、交通、價格（或需詢價）與來源\n推薦的場地都符合 80 人與設備需求\n每個推薦理由都能對回比較表",
        resources: "場地官網、公開場地租借平台",
        canDo: "瀏覽公開網頁\n在工作區整理表格",
        cannotDo: "不可寄信、打電話或填表單聯絡任何場地或廠商\n不可預約、下訂或付款\n不可註冊任何平台帳號",
        checkpoints: "先給我候選場地清單確認，再做詳細比較\n需要詢價才能知道的資訊，標記後交給我",
        format: "比較表 .xlsx，推薦說明 .md，正體中文",
        report: "先給比較表，再列出資訊不足的場地。",
        priority: "中"
      }
    }
  ];

  var CATS = ["全部", "研究", "商業", "產品與工程", "專業服務", "內容與創作", "個人與生活"];
  var filters = document.getElementById("exampleFilters");
  var grid = document.getElementById("exampleGrid");
  var exampleStatus = document.getElementById("exampleStatus");

  function renderExamples(cat) {
    if (!grid) return;
    grid.innerHTML = "";
    EXAMPLES.filter(function (ex) { return cat === "全部" || ex.cat === cat; }).forEach(function (ex) {
      var card = document.createElement("article");
      card.className = "example-card";
      card.setAttribute("data-example-id", ex.id);
      var top = document.createElement("div");
      top.className = "example-top";
      var tag = document.createElement("span");
      tag.className = "example-tag";
      tag.textContent = ex.tag;
      var pr = document.createElement("span");
      pr.className = "example-principle";
      pr.textContent = "原則：" + ex.principle;
      top.appendChild(tag); top.appendChild(pr);
      var h = document.createElement("h3");
      h.textContent = ex.title;
      var p = document.createElement("p");
      p.textContent = ex.desc;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-secondary load-example";
      b.setAttribute("data-example", ex.id);
      b.textContent = "載入這個範例";
      b.setAttribute("aria-label", "載入範例：" + ex.tag + "・" + ex.title);
      card.appendChild(top); card.appendChild(h); card.appendChild(p); card.appendChild(b);
      grid.appendChild(card);
    });
  }

  if (filters && grid) {
    CATS.forEach(function (cat, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = cat;
      b.setAttribute("data-cat", cat);
      b.setAttribute("aria-pressed", i === 0 ? "true" : "false");
      filters.appendChild(b);
    });
    filters.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".chip");
      if (!b) return;
      filters.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", c === b ? "true" : "false"); });
      renderExamples(b.getAttribute("data-cat"));
    });
    grid.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".load-example");
      if (!b) return;
      var ex = EXAMPLES.filter(function (x) { return x.id === b.getAttribute("data-example"); })[0];
      if (!ex) return;
      applySample(ex.data);
      var msg = "已載入範例「" + ex.tag + "・" + ex.title + "」，可以直接修改；完成後複製並手動貼給 Agent。";
      setStatus(msg);
      if (exampleStatus) exampleStatus.textContent = msg;
      scrollToTool();
    });
    renderExamples("全部");
  }

  document.querySelectorAll("[data-copy-invite]").forEach(function (btn) {
    btn.addEventListener("click", async function () {
      var prefix = btn.getAttribute("data-copy-invite");
      var code = document.getElementById(prefix + "Code");
      var msg = document.getElementById(prefix + "Status");
      var text = code.textContent.trim();
      var ok = false;
      if (navigator.clipboard && window.isSecureContext) {
        try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; }
      }
      if (!ok) {
        ok = fallbackCopy(text);
        btn.focus({ preventScroll: true });
      }
      msg.textContent = "";
      if (ok) {
        msg.textContent = "已複製邀請碼 " + text + "。";
      } else {
        try {
          var range = document.createRange();
          range.selectNodeContents(code);
          var sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        } catch (e) {}
        msg.textContent = "無法自動複製，已選取邀請碼，請手動複製 " + text + "。";
      }
    });
  });

  render();
})();

/* Three.js 視覺：四張疊起的卡片，對應四個主要欄位；填寫後該層會浮起。
   減少動態偏好、WebGL 不可用或 CDN 載入失敗時，保留靜態 CSS 卡片。 */
(function () {
  "use strict";
  var visual = document.getElementById("visual");
  var canvas = document.getElementById("scene");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;

  function webglOK() {
    try {
      var c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
    } catch (e) { return false; }
  }
  if (!webglOK()) return;

  var latest = [false, false, false, false];

  function timeout(ms) {
    return new Promise(function (_, rej) { setTimeout(function () { rej(new Error("timeout")); }, ms); });
  }

  Promise.race([import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"), timeout(8000)])
    .then(function (THREE) { init(THREE); })
    .catch(function () { /* 保留靜態替代 */ });

  function roundedRect(THREE, w, h, r) {
    var s = new THREE.Shape();
    var x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  function labelTexture(THREE, text, filled, accent) {
    var c = document.createElement("canvas");
    c.width = 512; c.height = 128;
    var g = c.getContext("2d");
    g.clearRect(0, 0, 512, 128);
    g.font = "600 44px 'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif";
    g.fillStyle = filled ? (accent ? "#b4531f" : "#1f2a37") : "#7b8593";
    g.textBaseline = "middle";
    g.fillText(text, 36, 66);
    if (filled) {
      g.beginPath();
      g.arc(470, 64, 16, 0, Math.PI * 2);
      g.fillStyle = "#2f6f6a";
      g.fill();
    }
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function init(THREE) {
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch (e) { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0.2, 8.6);
    camera.lookAt(0, 0.1, 0);

    scene.add(new THREE.HemisphereLight(0xffffff, 0xf0e8da, 2.2));
    var key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(3, 6, 4);
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xe8a15a, 0.5);
    rim.position.set(-4, 2, -3);
    scene.add(rim);

    var group = new THREE.Group();
    group.rotation.y = -0.22;
    group.rotation.x = 0.06;
    scene.add(group);

    var labels = ["01  任務目標", "02  背景／必要脈絡", "03  執行要求或限制", "04  交付成果"];
    var shape = roundedRect(THREE, 3.2, 2.1, 0.18);
    var geo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3, curveSegments: 10 });
    // 直立的卡片，正面朝向鏡頭

    var layers = labels.map(function (text, i) {
      var mat = new THREE.MeshStandardMaterial({ color: 0xfffdf9, roughness: 0.75, metalness: 0.02 });
      var mesh = new THREE.Mesh(geo, mat);
      var holder = new THREE.Group();
      holder.add(mesh);

      var lmat = new THREE.MeshBasicMaterial({ map: labelTexture(THREE, text, false, i === 0), transparent: true, depthWrite: false });
      var label = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), lmat);
      label.position.set(-0.15, 0.5, 0.11);
      holder.add(label);

      // 內容線條
      var lineMat = new THREE.MeshBasicMaterial({ color: 0xcfc6b5 });
      [1.9, 1.4].forEach(function (w, k) {
        var ln = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.07), lineMat);
        ln.position.set(-1.25 + w / 2, 0.02 - k * 0.26, 0.11);
        holder.add(ln);
      });

      var edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), new THREE.LineBasicMaterial({ color: 0xc9bfae, transparent: true, opacity: 0.8 }));
      holder.add(edge);

      holder.position.set((i - 1.5) * 0.46, (i - 1.5) * 0.36, -i * 0.16);
      group.add(holder);
      return { holder: holder, mat: mat, lmat: lmat, edge: edge, text: text, i: i, target: (i - 1.5) * 0.36, targetZ: -i * 0.16 };
    });

    // 地面柔和陰影（圓形漸層）
    var sc = document.createElement("canvas");
    sc.width = sc.height = 128;
    var sg = sc.getContext("2d");
    var grd = sg.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, "rgba(31,42,55,.22)");
    grd.addColorStop(1, "rgba(31,42,55,0)");
    sg.fillStyle = grd; sg.fillRect(0, 0, 128, 128);
    var shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    shadow.position.set(0, -1.55, -0.3);
    shadow.scale.set(1, 0.35, 1);
    group.add(shadow);

    function apply(flags) {
      latest = flags.slice();
      var lift = 0;
      layers.forEach(function (L, i) {
        var f = !!flags[i];
        L.target = (i - 1.5) * 0.36 + (f ? 0.12 : 0);
        L.targetZ = -i * 0.16 + (f ? 0.28 : 0);
        if (f) lift += 0.12;
        L.mat.color.set(f ? 0xfffaf3 : 0xf3efe7);
        L.edge.material.color.set(f ? 0xd9a77f : 0xc9bfae);
        var old = L.lmat.map;
        L.lmat.map = labelTexture(THREE, L.text, f, i === 0);
        L.lmat.needsUpdate = true;
        if (old) old.dispose();
      });
    }
    window.__handoffVisual = { setFilled: apply };
    apply(MAIN_FLAGS());

    function MAIN_FLAGS() {
      return ["goal", "context", "constraints", "deliverables"].map(function (id) {
        var e = document.getElementById(id);
        return !!(e && e.value.trim());
      });
    }

    function resize() {
      var w = visual.clientWidth, h = visual.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w < 420 ? 40 : 34;
      camera.updateProjectionMatrix();
    }
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(visual);
    else window.addEventListener("resize", resize);

    var pointer = { x: 0, y: 0 };
    window.addEventListener("pointermove", function (e) {
      pointer.x = (e.clientX / window.innerWidth - 0.5);
      pointer.y = (e.clientY / window.innerHeight - 0.5);
    }, { passive: true });

    var running = true;
    document.addEventListener("visibilitychange", function () { running = !document.hidden; if (running) tick(); });
    var start = performance.now();
    var shown = false;

    function tick() {
      if (!running) return;
      var t = (performance.now() - start) / 1000;
      layers.forEach(function (L) {
        L.holder.position.y += (L.target - L.holder.position.y) * 0.08;
        L.holder.position.z += (L.targetZ - L.holder.position.z) * 0.08;
      });
      group.rotation.y += ((-0.22 + Math.sin(t * 0.25) * 0.08 + pointer.x * 0.2) - group.rotation.y) * 0.04;
      group.position.y = Math.sin(t * 0.6) * 0.04 - 0.1;
      camera.position.y += ((0.2 - pointer.y * 0.3) - camera.position.y) * 0.04;
      camera.lookAt(0, 0.1, 0);
      renderer.render(scene, camera);
      if (!shown) { shown = true; visual.classList.add("is-3d"); }
      requestAnimationFrame(tick);
    }
    canvas.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      running = false;
      visual.classList.remove("is-3d");
    });
    tick();
  }
})();
