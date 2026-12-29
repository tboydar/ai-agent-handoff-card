/* AI Agent 交辦卡產生器 — 純前端，不送出任何輸入 */
(function () {
  "use strict";

  var MAIN = ["goal", "context", "constraints", "deliverables"];
  var ids = MAIN.concat(["report"]);
  var el = {};
  ids.forEach(function (id) { el[id] = document.getElementById(id); });
  var form = document.getElementById("cardForm");
  var preview = document.getElementById("preview");
  var statusEl = document.getElementById("status");
  var progressText = document.getElementById("progressText");
  var meterBar = document.getElementById("meterBar");
  var visualCount = document.getElementById("visualCount");
  var copyBtn = document.getElementById("copyBtn");
  var copyLabel = document.getElementById("copyLabel");
  var optionalBlock = document.getElementById("optionalBlock");

  var SAMPLE = {
    goal: "把現有的專案 README 整理成一份給新成員的上手指南，讓第一次加入的人能在半天內把開發環境跑起來。",
    context: "讀者是第一次接觸這個專案的工程師，熟悉 Git 與命令列，但不了解專案結構。\n目前只有一份 README，內容偏功能介紹，缺少安裝順序與常見錯誤的處理方式。",
    constraints: "只使用 README 與專案內既有文件的資訊，不自行補充不存在的步驟\n使用正體中文，專有名詞保留原文\n全文不超過 800 字\n不要修改任何原始檔案，只產出新文件",
    deliverables: "一份 Markdown 上手指南，包含：適用對象、環境需求、安裝與啟動步驟、驗證方式、常見錯誤與排除。",
    report: "先附上完成的指南全文，再條列你不確定、需要人工確認的地方。",
    priority: "中"
  };

  function val(id) { return (el[id].value || "").replace(/\r\n?/g, "\n").trim(); }
  function priority() {
    var c = form.querySelector('input[name="priority"]:checked');
    return c ? c.value : "";
  }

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

  function buildCard() {
    var flags = filledFlags();
    var any = flags.some(Boolean) || val("report") || priority();
    if (!any) {
      return "# AI Agent 交辦卡\n\n（在左側填寫內容，或按「載入範例」看看效果。\n交辦卡會隨著輸入即時更新。）";
    }
    var out = ["# AI Agent 交辦卡", "", "請依照以下交辦內容執行。若資訊不足或有衝突，先列出需要確認的問題，不要自行假設。"];
    var sections = [
      ["任務目標", val("goal"), false],
      ["背景／必要脈絡", val("context"), false],
      ["執行要求或限制", val("constraints"), true],
      ["交付成果", val("deliverables"), true],
      ["回報格式", val("report"), true]
    ];
    sections.forEach(function (s) {
      if (!s[1]) return;
      out.push("", "## " + s[0], block(s[1], s[2]));
    });
    if (priority()) out.push("", "## 優先度", priority());
    var missing = MAIN.filter(function (id, i) { return !flags[i]; });
    if (missing.length) {
      var names = { goal: "任務目標", context: "背景／必要脈絡", constraints: "執行要求或限制", deliverables: "交付成果" };
      out.push("", "---", "尚未填寫：" + missing.map(function (id) { return names[id]; }).join("、"));
    }
    return out.join("\n");
  }

  var currentText = "";
  function render() {
    var flags = filledFlags();
    var count = flags.filter(Boolean).length;
    var any = count > 0 || val("report") || priority();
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
  }

  function setStatus(msg, isError) {
    statusEl.textContent = msg;
    statusEl.classList.toggle("is-error", !!isError);
  }

  form.addEventListener("input", function () { render(); });
  form.addEventListener("change", function () { render(); });
  form.addEventListener("submit", function (e) { e.preventDefault(); });

  document.getElementById("loadSample").addEventListener("click", function () {
    ids.forEach(function (id) { el[id].value = SAMPLE[id]; });
    var r = form.querySelector('input[name="priority"][value="' + SAMPLE.priority + '"]');
    if (r) r.checked = true;
    optionalBlock.open = true;
    render();
    setStatus("已載入範例，可以直接修改成你的任務。");
  });

  document.getElementById("resetForm").addEventListener("click", function () {
    form.reset();
    ids.forEach(function (id) { el[id].value = ""; });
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
      context: "這是讀書會介紹資料的第一步，交給負責研究的 Cue Agent。\n參加者是團隊主管，討論時間 60 分鐘。完成後會先由我核對，再交給資料整理 Agent。",
      constraints: "只使用可查證的公開來源，區分事實與推論\n無法確認的資訊要標示出來\n完成後交回給我驗收，不要自行發布或傳給其他 Agent",
      deliverables: "Markdown 清單，列出 5 筆資料；每筆包含標題、來源連結與一句摘要。",
      report: "先列出研究結果，再列出不確定、需要人工確認的地方。",
      priority: "中"
    },
    organize: {
      goal: "把讀書會研究資料去重，歸納成三個討論主題。",
      context: "這是讀書會介紹資料的第二步，交給負責資料整理的 Cue Agent。\n請在這裡附上已由負責人確認的研究清單與讀書會議程。",
      constraints: "只使用我提供的資料\n保留原始來源，不補入資料中沒有的結論\n完成後交回給我驗收，不要自行發布",
      deliverables: "Markdown 表格，欄位為：討論主題、重點、來源。\n另一份清單列出互相矛盾或待確認的地方。",
      report: "先附上整理表，再列出待確認問題。",
      priority: "中"
    },
    draft: {
      goal: "寫一篇讓參加者在會前閱讀的讀書會介紹草稿。",
      context: "這是讀書會介紹資料的第三步，交給負責撰寫草稿的 Cue Agent。\n讀者是參加讀書會的團隊主管。請在這裡附上已確認的整理表，以及讀書會時間與地點。",
      constraints: "使用正體中文，全文 800 字以內\n只根據已確認的整理資料撰寫\n不要自行對外發布，最終內容由負責人核准",
      deliverables: "一份 Markdown 草稿，包含讀書會介紹、三個討論問題與參考來源。",
      report: "先附上草稿全文，再列出需要人工核對的內容。",
      priority: "中"
    }
  };

  document.querySelectorAll("[data-cue-sample]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var sample = CUE_SAMPLES[btn.getAttribute("data-cue-sample")];
      if (!sample) return;
      ids.forEach(function (id) { el[id].value = sample[id]; });
      var r = form.querySelector('input[name="priority"][value="' + sample.priority + '"]');
      if (r) r.checked = true;
      optionalBlock.open = true;
      render();
      setStatus("已載入 Cue 流程範例，可以直接修改；完成後複製並手動貼給 Cue Agent。");
      el.goal.focus({ preventScroll: true });
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById("tool").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
  });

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
