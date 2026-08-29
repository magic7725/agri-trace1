/* =========================================================
   主应用逻辑 - 概览 / 产品 / 扫码 / 追踪 / 统计 / 新闻 / 社区
   ========================================================= */

/* ---------- 会话守卫：未登录跳转回登录页 ---------- */
const currentUser = getCurrentUser();
if (!currentUser) {
  // 未登录：跳转登录页，下方初始化逻辑将被跳过
  location.replace("index.html");
}

/* ---------- 通用 DOM 工具 ---------- */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

/* =========================================================
   1. 侧边栏导航与用户信息
   ========================================================= */
function initShell() {
  // 用户信息
  $("#sideName").textContent = currentUser.nickname || currentUser.username;
  $("#sideRole").textContent = currentUser.role || "普通用户";
  $("#sideAvatar").textContent = (currentUser.nickname || currentUser.username).slice(0, 1);
  $("#postAsName").textContent = currentUser.nickname || currentUser.username;

  // 顶部日期
  const now = new Date();
  $("#topbarDate").textContent =
    `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 ` +
    "星期" + "日一二三四五六"[now.getDay()];

  // 导航切换
  const pageTitles = {
    overview: "系统概览", products: "农产品介绍", scan: "扫码检索",
    track: "追踪监视", stats: "数据统计", news: "新闻公告",
    knowledge: "农业百科", community: "用户交流", admin: "后台管理",
  };

  // 管理员可见「后台管理」入口
  if (currentUser.role === "管理员") {
    const navAdmin = document.getElementById("navAdmin");
    if (navAdmin) navAdmin.style.display = "";
  }
  $$(".nav-item").forEach(item => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      $$(".nav-item").forEach(n => n.classList.remove("active"));
      item.classList.add("active");
      const page = item.dataset.page;
      $$(".page").forEach(p => p.classList.remove("active"));
      $("#page-" + page).classList.add("active");
      $("#pageTitle").textContent = pageTitles[page] || "";
      if (page === "stats") renderStats(); // 进入统计页时再绘制图表，保证 canvas 可见
    });
  });

  // 退出登录
  $("#logoutBtn").addEventListener("click", () => {
    logout();
    location.href = "index.html";
  });
}

/* =========================================================
   2. 系统概览
   ========================================================= */
function renderOverview() {
  // 今日节气条幅
  const term = getCurrentSolarTerm();
  const ti = SOLAR_TERMS.findIndex(t => t.name === term.name);
  const next = SOLAR_TERMS[(ti + 1) % SOLAR_TERMS.length];
  $("#overviewSolar").innerHTML = `
    <div class="solar-head">
      <div class="solar-icon">🌗</div>
      <div>
        <div class="solar-label">今日节气</div>
        <div class="solar-name">${term.name}</div>
        <div class="solar-tip">${term.tip}</div>
      </div>
      <div class="solar-side">
        <span class="solar-next">下一节气：${next.name}（${formatSolarMoment(next.name)}）</span>
        <button class="btn btn-outline btn-sm" data-go="knowledge">进入农业百科</button>
      </div>
    </div>`;
  const goBtn = $("#overviewSolar [data-go]");
  if (goBtn) goBtn.addEventListener("click", () => switchPage("knowledge"));

  $("#overviewStats").innerHTML = `
    <div class="stat-card"><div class="stat-icon">🥬</div><div><div class="num">${STATS.totalProducts}</div><div class="label">在库农产品</div></div></div>
    <div class="stat-card"><div class="stat-icon">📷</div><div><div class="num" data-scan-num>${getTodayScansDisplay()}</div><div class="label">今日扫码次数</div></div></div>
    <div class="stat-card"><div class="stat-icon">📦</div><div><div class="num">${STATS.traceBatches}</div><div class="label">溯源批次</div></div></div>
    <div class="stat-card"><div class="stat-icon">🏅</div><div><div class="num">${STATS.certified}%</div><div class="label">认证覆盖率</div></div></div>
    <div class="stat-card"><div class="stat-icon">🏡</div><div><div class="num">${STATS.baseCount}</div><div class="label">合作生产基地</div></div></div>
    <div class="stat-card"><div class="stat-icon">🧪</div><div><div class="num">${STATS.passRate}%</div><div class="label">抽检合格率</div></div></div>
  `;

  $("#quickActions").innerHTML = `
    <button class="btn btn-primary" data-go="scan">扫码溯源</button>
    <button class="btn btn-outline" data-go="products">浏览产品</button>
    <button class="btn btn-outline" data-go="track">追踪监视</button>
    <button class="btn btn-outline" data-go="stats">数据统计</button>
  `;
  $$("#quickActions [data-go]").forEach(btn => {
    btn.addEventListener("click", () => switchPage(btn.dataset.go));
  });

  $("#overviewNews").innerHTML = NEWS.slice(0, 4).map(n =>
    `<li><span>${n.title}</span><span class="muted small">${n.date}</span></li>`
  ).join("");
}

function switchPage(page) {
  const nav = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (nav) nav.click();
}

/* =========================================================
   3. 农产品介绍
   ========================================================= */
function renderProducts() {
  // 分类筛选
  const cats = getAllCategories();
  $("#categoryChips").innerHTML = cats.map(c =>
    `<span class="chip ${c === "全部" ? "active" : ""}" data-cat="${c}">${c}</span>`
  ).join("");

  let activeCat = "全部";
  $$("#categoryChips .chip").forEach(chip => {
    chip.addEventListener("click", () => {
      $$("#categoryChips .chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      activeCat = chip.dataset.cat;
      drawProductGrid();
    });
  });

  $("#productSearch").addEventListener("input", drawProductGrid);

  function drawProductGrid() {
    const kw = $("#productSearch").value.trim();
    const list = PRODUCTS.filter(p =>
      (activeCat === "全部" || p.category === activeCat) &&
      (p.name.includes(kw) || p.origin.includes(kw) || p.category.includes(kw))
    );
    $("#productGrid").innerHTML = list.map(p => `
      <div class="product-card" data-id="${p.id}">
        <div class="product-cover" style="background:${p.color}">
          <span class="cover-emoji">${p.emoji}</span>
          <img class="cover-img" data-srcs='${JSON.stringify(PRODUCT_IMAGES[p.id] || [])}' alt="${esc(p.name)}" loading="lazy" />
        </div>
        <div class="product-body">
          <h4>${esc(p.name)}</h4>
          <div class="origin">📍 ${esc(p.origin)} · ${esc(p.brand)}</div>
          <div class="badges">
            ${(p.certs || []).map(c => `<span class="badge green">${esc(c)}</span>`).join("")}
          </div>
        </div>
      </div>
    `).join("") || `<p class="muted">未找到匹配的产品。</p>`;

    $$("#productGrid .product-card").forEach(card => {
      card.addEventListener("click", () => showProductModal(card.dataset.id));
    });
    bindCoverImages("#productGrid");
  }
  drawProductGrid();
}

function showProductModal(id) {
  const p = getProductById(id);
  if (!p) return;
  $("#modalBody").innerHTML = `
    <button class="modal-close" id="modalClose">✕</button>
    <div class="modal-hero" style="background:${p.color}">
      <span class="cover-emoji">${p.emoji}</span>
      <img class="cover-img" data-srcs='${JSON.stringify(PRODUCT_IMAGES[p.id] || [])}' alt="${esc(p.name)}" />
    </div>
    <h2>${esc(p.name)}</h2>
    <div class="origin">📍 ${esc(p.origin)} · ${esc(p.brand)} · ${esc(p.price)}</div>
    <div class="badges" style="margin-bottom:14px">
      ${(p.certs || []).map(c => `<span class="badge green">${esc(c)}</span>`).join("")}
      ${(p.features || []).map(f => `<span class="badge blue">${esc(f)}</span>`).join("")}
    </div>
    <p style="font-size:14px;margin-bottom:14px">${esc(p.desc)}</p>
    <h3 style="font-size:14px;color:var(--green-dark);margin-bottom:8px">溯源流程</h3>
    <div class="timeline">
      ${(p.journey || []).length
        ? p.journey.map(n => `
          <div class="tl-node ${n.status}">
            <div class="tl-title">${n.stage}</div>
            <div class="tl-meta">${n.time} · ${n.location} · ${n.operator}</div>
            <div class="tl-note">${n.note}</div>
            ${n.env ? `<div class="tl-env">${n.env}</div>` : ""}
          </div>`).join("")
        : '<p class="muted small">该产品暂无溯源流程数据。</p>'}
    </div>
    <div style="margin-top:16px">
      <button class="btn btn-primary" data-scan="${p.traceCodes[0]}">扫码溯源此产品</button>
    </div>
  `;
  $("#modalMask").classList.remove("hidden");
  bindCoverImages("#modalBody");
  $("#modalClose").addEventListener("click", closeModal);
  const scanBtn = $("#modalBody [data-scan]");
  if (scanBtn) scanBtn.addEventListener("click", () => {
    closeModal();
    switchPage("scan");
    $("#traceInput").value = scanBtn.dataset.scan;
    queryTrace();
  });
}

function closeModal() {
  $("#modalMask").classList.add("hidden");
}

/* =========================================================
   4. 扫码检索
   ========================================================= */
function initScan() {
  // 演示码
  $("#demoCodes").innerHTML = getAllDemoCodes().map(c =>
    `<span class="chip" data-code="${c}">${c}</span>`
  ).join("");
  $$("#demoCodes .chip").forEach(chip => {
    chip.addEventListener("click", () => {
      $("#traceInput").value = chip.dataset.code;
      queryTrace();
    });
  });

  $("#scanManualBtn").addEventListener("click", queryTrace);
  $("#traceInput").addEventListener("keydown", (e) => { if (e.key === "Enter") queryTrace(); });

  // 摄像头扫码
  $("#scanCameraBtn").addEventListener("click", toggleCamera);
  $("#cameraCloseBtn").addEventListener("click", stopCamera);

  // 扫码历史容器（动态插入，避免改动 app.html 结构）
  if (!document.getElementById("scanHistory")) {
    const historyBox = document.createElement("div");
    historyBox.id = "scanHistory";
    const sr = document.getElementById("scanResult");
    if (sr) sr.after(historyBox);
  }
  renderScanHistory();
}

let scanner = null;
async function toggleCamera() {
  if (scanner) { stopCamera(); return; }
  if (typeof Html5Qrcode === "undefined") {
    alert("摄像头扫码库加载失败（可能离线）。请使用手动输入溯源码查询。");
    return;
  }
  $("#cameraBox").classList.remove("hidden");
  try {
    scanner = new Html5Qrcode("qrReader");
    await scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      (decodedText) => {
        $("#traceInput").value = decodedText;
        stopCamera();
        queryTrace();
      },
      () => {} // 忽略未识别帧
    );
    $("#scanCameraBtn").textContent = "停止扫码";
  } catch (err) {
    alert("无法启动摄像头，请检查权限或改用电脑摄像头。");
    stopCamera();
  }
}

async function stopCamera() {
  if (scanner) {
    try { await scanner.stop(); scanner.clear(); } catch (e) {}
    scanner = null;
  }
  $("#cameraBox").classList.add("hidden");
  $("#scanCameraBtn").textContent = "摄像头扫码";
}

function queryTrace() {
  const code = $("#traceInput").value.trim();
  if (!code) { alert("请输入溯源防伪码"); return; }
  const p = getProductByCode(code);
  const box = $("#scanResult");

  if (!p) {
    box.innerHTML = `
      <div class="result-card">
        <div class="result-head">
          <div>
            <div class="tl-title" style="font-size:18px">溯源码：${esc(code)}</div>
            <div class="muted small">查询时间：${new Date().toLocaleString()}</div>
          </div>
          <span class="verify-tag fake">⚠️ 未查到记录 · 疑似假冒</span>
        </div>
        <div class="result-body">
          <p>该溯源码不在官方数据库内，请谨慎购买，并可通过用户交流板块向我们举报。</p>
        </div>
      </div>`;
    return;
  }

  box.innerHTML = `
    <div class="result-card">
      <div class="result-head">
        <div>
          <div class="tl-title" style="font-size:20px">${p.emoji} ${esc(p.name)}</div>
          <div class="muted small">溯源码：${esc(code)} · 查询时间：${new Date().toLocaleString()}</div>
        </div>
        <span class="verify-tag genuine">✅ 正品 · 溯源有效</span>
      </div>
      <div class="result-body">
        <div class="info-grid">
          <div class="item"><span>产地：</span>${esc(p.origin)}</div>
          <div class="item"><span>品牌：</span>${esc(p.brand)}</div>
          <div class="item"><span>类别：</span>${esc(p.category)}</div>
          <div class="item"><span>认证：</span>${esc((p.certs || []).join("、"))}</div>
        </div>
        <h3 style="font-size:15px;color:var(--green-dark);margin:18px 0 10px">全链路溯源</h3>
        <div class="timeline">
          ${(p.journey || []).length
            ? p.journey.map(n => `
              <div class="tl-node ${n.status}">
                <div class="tl-title">${n.stage}</div>
                <div class="tl-meta">${n.time} · ${n.location} · ${n.operator}</div>
                <div class="tl-note">${n.note}</div>
                ${n.env ? `<div class="tl-env">${n.env}</div>` : ""}
              </div>`).join("")
            : '<p class="muted small">该产品暂无溯源流程数据。</p>'}
        </div>
      </div>
    </div>`;

  // 记录本次有效扫码（真实计数 + 个人历史）
  logScan(code, p.name);
  updateTodayScansUI();
  renderScanHistory();
}

/* 产品真实图片加载：本地优先，失败依次回退，全部失败则移除露出 emoji */
function bindCoverImages(scope) {
  $$(`${scope} .cover-img`).forEach(img => {
    let srcs = [];
    try { srcs = JSON.parse(img.dataset.srcs); } catch (e) {}
    loadCover(img, srcs);
  });
}

function loadCover(img, srcs) {
  let i = 0;         // 当前图片来源索引
  let tryCount = 0;  // 当前来源已尝试次数
  const RETRY_TIMES = 2;   // 每个来源最多尝试次数
  const RETRY_WAIT = 300;  // 重试间隔（毫秒）

  function next() {
    if (i >= srcs.length) { img.remove(); return; }
    img.onerror = () => {
      tryCount++;
      if (tryCount >= RETRY_TIMES) {
        tryCount = 0;
        i++;
        next();
      } else {
        setTimeout(() => next(), RETRY_WAIT);
      }
    };
    const url = srcs[i];
    // 重试时追加时间戳强制重新请求，避免命中浏览器缓存的错误响应
    img.src = tryCount > 0 ? url + (url.includes("?") ? "&" : "?") + "_t=" + Date.now() : url;
  }
  next();
}

/* 简单 HTML 转义，防止 XSS */
function esc(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* 刷新所有"今日扫码"数字（真实扫码后调用） */
function updateTodayScansUI() {
  $$("[data-scan-num]").forEach(el => { el.textContent = getTodayScansDisplay(); });
}

/* 渲染"我的扫码记录" */
function renderScanHistory() {
  const box = document.getElementById("scanHistory");
  if (!box) return;
  const mine = getMyScanHistory(currentUser.username);
  if (!mine.length) {
    box.innerHTML = `<div class="card"><h3>我的扫码记录</h3><p class="muted small">还没有扫码记录，去扫码试试吧～</p></div>`;
    return;
  }
  box.innerHTML = `
    <div class="card">
      <h3>我的扫码记录（${mine.length} 次）</h3>
      <ul class="list">
        ${mine.map(s => `
          <li>
            <span>${esc(s.name)} <span class="muted small">${esc(s.code)}</span></span>
            <span class="muted small">${s.time}</span>
          </li>`).join("")}
      </ul>
      <div style="margin-top:10px">
        <button class="btn btn-outline btn-sm" id="clearScanHistory">清空记录</button>
      </div>
    </div>`;
  $("#clearScanHistory").addEventListener("click", () => {
    if (confirm("确定清空全部扫码记录？")) {
      clearScanLog();
      renderScanHistory();
      updateTodayScansUI();
    }
  });
}

/* =========================================================
   5. 追踪监视
   ========================================================= */
let trackIndex = 0;
function renderTrack() {
  $("#trackBatchChips").innerHTML = PRODUCTS.map((p, i) =>
    `<span class="chip ${i === trackIndex ? "active" : ""}" data-i="${i}">${p.emoji} ${p.name}</span>`
  ).join("");

  $$("#trackBatchChips .chip").forEach(chip => {
    chip.addEventListener("click", () => {
      $$("#trackBatchChips .chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      trackIndex = Number(chip.dataset.i);
      drawTrackDetail();
    });
  });
  drawTrackDetail();
}

function drawTrackDetail() {
  const p = PRODUCTS[trackIndex];
  const journey = p.journey || [];
  const current = journey.find(n => n.status === "current") || journey[0] || { stage: "暂无", location: "—", operator: "—" };
  const code = (p.traceCodes && p.traceCodes[0]) || "—";

  $("#trackDetail").innerHTML = `
    <div class="card">
      <h3>批次实时状态</h3>
      <p style="margin-bottom:12px">
        <span class="status-pill running">● 运输中</span>
        <span class="muted small" style="margin-left:8px">${esc(p.name)} · 批次 ${esc(code)}</span>
      </p>
      <div class="env-tiles">
        <div class="env-tile"><div class="v">${(4 + Math.random() * 2).toFixed(1)}℃</div><div class="k">车厢温度</div></div>
        <div class="env-tile"><div class="v">${(85 + Math.random() * 8).toFixed(0)}%</div><div class="k">环境湿度</div></div>
        <div class="env-tile"><div class="v">${(60 + Math.random() * 30).toFixed(0)} km/h</div><div class="k">当前车速</div></div>
        <div class="env-tile"><div class="v">${(3 + Math.random() * 2).toFixed(1)} 小时</div><div class="k">预计到达</div></div>
      </div>
      <p class="muted small" style="margin-top:12px">📍 当前位置：${esc(current.location)}（数据每 30 秒自动刷新）</p>
    </div>
    <div class="card">
      <h3>批次档案</h3>
      <div class="info-grid">
        <div class="item"><span>产品名称：</span>${esc(p.name)}</div>
        <div class="item"><span>溯源码：</span>${esc((p.traceCodes || []).join(" / "))}</div>
        <div class="item"><span>产地：</span>${esc(p.origin)}</div>
        <div class="item"><span>品牌：</span>${esc(p.brand)}</div>
        <div class="item"><span>当前环节：</span>${esc(current.stage)}</div>
        <div class="item"><span>负责人：</span>${esc(current.operator)}</div>
      </div>
    </div>
  `;

  $("#trackTimeline").innerHTML = journey.length
    ? journey.map(n => `
      <div class="tl-node ${n.status}">
        <div class="tl-title">${n.stage}${n.status === "current" ? ' <span class="status-pill running">当前</span>' : ""}</div>
        <div class="tl-meta">${n.time} · ${n.location} · ${n.operator}</div>
        <div class="tl-note">${n.note}</div>
        ${n.env ? `<div class="tl-env">${n.env}</div>` : ""}
      </div>
    `).join("")
    : '<p class="muted">该产品暂无溯源流程数据。</p>';
}

/* =========================================================
   6. 数据统计仪表盘（毛玻璃 Glassmorphism + Chart.js）
   布局：4 KPI 卡 → 折线/柱状双图 → 最近活跃列表
   ========================================================= */
let charts = [];
let dashTimer = null;

/* 莫兰迪风灰调柱状图配色（已通过 validate_palette 校验：色相地板/相邻色差/正常色觉全部达标） */
const DASH_COLORS = ["#C95B4B", "#3A6FC0", "#D98A3D", "#2BA3A0", "#7B5FAF", "#3F9E6A", "#A8B0BC"];

function renderStats() {
  const root = document.getElementById("dashRoot");
  if (!root) return;

  // 清理上一次的定时器与图表
  if (dashTimer) clearTimeout(dashTimer);
  charts.forEach(c => c.destroy());
  charts = [];

  // 1) 骨架屏（模拟数据加载闪烁）
  root.innerHTML = `
    <div class="dash-bg">
      <div class="dash-inner">
        <div class="dash-kpi">
          ${[1, 2, 3, 4].map(() => `
            <div class="glass skel-kpi-card">
              <div class="skel skel-icon"></div>
              <div style="flex:1">
                <div class="skel skel-line short"></div>
                <div class="skel skel-line wide"></div>
                <div class="skel skel-line short"></div>
              </div>
            </div>`).join("")}
        </div>
        <div class="dash-charts">
          <div class="glass chart-card"><h3>近 7 日扫码趋势</h3><div class="skel skel-chart"></div></div>
          <div class="glass chart-card"><h3>品类对比（在库产品）</h3><div class="skel skel-chart"></div></div>
        </div>
        <div class="glass dash-bottom">
          <h3>最近活跃</h3>
          <div class="skel skel-row"></div>
          <div class="skel skel-row"></div>
          <div class="skel skel-row"></div>
          <div class="skel skel-row"></div>
        </div>
      </div>
    </div>`;

  // 2) 稍后渲染真实数据（演示骨架屏效果）
  dashTimer = setTimeout(() => {
    dashTimer = null;
    buildDashboard(root);
  }, 500);
}

function buildDashboard(root) {
  if (typeof Chart === "undefined") {
    root.innerHTML = `<p class="muted">图表库未加载（离线），请联网后刷新。</p>`;
    return;
  }

  const kpis = getKpis();
  root.innerHTML = `
    <div class="dash-bg">
      <div class="dash-inner">
        <div class="dash-kpi">
          ${kpis.map(k => `
            <div class="glass kpi-card">
              <div class="kpi-icon">${k.icon}</div>
              <div class="kpi-body">
                <div class="kpi-label">${k.label}</div>
                <div class="kpi-value">${k.value}${k.suffix}</div>
                <div class="kpi-delta ${k.delta >= 0 ? "up" : "down"}">
                  ${k.delta >= 0 ? "▲" : "▼"} ${Math.abs(k.delta).toFixed(1)}%<span>较昨日</span>
                </div>
              </div>
            </div>`).join("")}
        </div>
        <div class="dash-charts">
          <div class="glass chart-card">
            <h3>近 7 日扫码趋势</h3>
            <div class="chart-box"><canvas id="chartTrend"></canvas></div>
          </div>
          <div class="glass chart-card">
            <h3>品类对比（在库产品）</h3>
            <div class="chart-box"><canvas id="chartCategory"></canvas></div>
          </div>
        </div>
        <div class="glass dash-bottom">
          <h3>最近活跃</h3>
          ${activityHtml()}
        </div>
      </div>
    </div>`;

  buildTrendChart();
  buildCategoryChart();
}

/* ---------- KPI 数据 ---------- */
function getKpis() {
  const trend = STATS.scanTrend || [];
  const today = getTodayScansDisplay();
  const yest = trend.length > 1 ? trend[trend.length - 2] : today;
  const scanMom = yest ? Math.round(((today - yest) / yest) * 1000) / 10 : 0;
  const r = seedFromDate(new Date()); // 稳定的每日微调
  return [
    { icon: "📷", label: "今日扫码", value: today.toLocaleString(), suffix: "", delta: scanMom },
    { icon: "🥬", label: "在库产品", value: STATS.totalProducts.toLocaleString(), suffix: "", delta: +(1 + Math.round(r * 30) / 10).toFixed(1) },
    { icon: "📦", label: "溯源批次", value: STATS.traceBatches.toLocaleString(), suffix: "", delta: +(2 + Math.round(r * 25) / 10).toFixed(1) },
    { icon: "🏅", label: "认证覆盖率", value: STATS.certified, suffix: "%", delta: +(-(0.5 + Math.round(r * 12) / 10)).toFixed(1) },
  ];
}

/* ---------- 折线图：近 7 日扫码趋势 ---------- */
function buildTrendChart() {
  const trendLabels = [];
  const _n = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(_n);
    d.setDate(_n.getDate() - i);
    trendLabels.push((d.getMonth() + 1) + "/" + d.getDate());
  }
  const canvas = document.getElementById("chartTrend");
  if (!canvas) return;
  charts.push(new Chart(canvas, {
    type: "line",
    data: {
      labels: trendLabels,
      datasets: [{
        label: "扫码次数",
        data: STATS.scanTrend,
        borderColor: "#10B981",
        backgroundColor: (ctx) => {
          const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height || 300);
          g.addColorStop(0, "rgba(16,185,129,0.22)");
          g.addColorStop(1, "rgba(16,185,129,0)");
          return g;
        },
        fill: true,
        tension: 0.4,
        borderWidth: 2.5,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: "#10B981",
        pointBorderColor: "#fff",
        pointBorderWidth: 2,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "rgba(30,41,59,0.92)",
          padding: 10,
          cornerRadius: 8,
          displayColors: false,
          titleFont: { size: 12 },
          bodyFont: { size: 13 },
          callbacks: { label: c => " " + c.parsed.y + " 次" },
        },
      },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { color: "#94A3B8", font: { size: 11 } } },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: "rgba(148,163,184,0.16)" },
          ticks: { color: "#94A3B8", font: { size: 11 }, maxTicksLimit: 6 },
        },
      },
    },
  }));
}

/* ---------- 柱状图：品类对比（莫兰迪灰调） ---------- */
function buildCategoryChart() {
  const dist = getCategoryDistribution();
  const canvas = document.getElementById("chartCategory");
  if (!canvas) return;
  charts.push(new Chart(canvas, {
    type: "bar",
    data: {
      labels: dist.map(d => d.cat),
      datasets: [{
        label: "在库产品",
        data: dist.map(d => d.count),
        backgroundColor: DASH_COLORS,
        borderRadius: 8,
        borderSkipped: false,
        barPercentage: 0.68,
        categoryPercentage: 0.75,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "rgba(30,41,59,0.92)",
          padding: 10,
          cornerRadius: 8,
          displayColors: false,
          callbacks: { label: c => " " + c.parsed.y + " 个" },
        },
      },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { color: "#64748B", font: { size: 11 } } },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: "rgba(148,163,184,0.16)" },
          ticks: { color: "#94A3B8", font: { size: 11 }, precision: 0 },
        },
      },
    },
  }));
}

/* ---------- 最近活跃（扫码记录 + 社区动态） ---------- */
function activityHtml() {
  const items = [];
  (getScanLog().scans || []).forEach(s => {
    items.push({ type: "scan", icon: "📷", who: s.user, text: s.name, code: s.code, time: s.time, kind: "扫码" });
  });
  (getPosts() || []).slice(0, 30).forEach(p => {
    items.push({ type: "post", icon: p.type === "topic" ? "💬" : "📝", who: p.nickname, text: p.content, time: p.time, kind: p.type === "topic" ? "话题" : "留言" });
  });
  items.sort((a, b) => new Date(b.time) - new Date(a.time));
  const list = items.slice(0, 6);
  if (!list.length) {
    return `<p class="muted small">暂无活跃记录，去扫码或参与社区讨论吧～</p>`;
  }
  return list.map(it => `
    <div class="activity-item">
      <div class="act-icon">${it.icon}</div>
      <div class="act-main">
        <div class="act-text"><b>${esc(it.who)}</b> ${it.type === "scan" ? "扫码查询了" : "发布了"}「${esc(it.text)}」${it.code ? ` <span class="muted small">${esc(it.code)}</span>` : ""}</div>
        <div class="act-meta">${it.time}</div>
      </div>
      <span class="act-type ${it.type === "post" ? "post" : ""}">${it.kind}</span>
    </div>`).join("");
}

/* =========================================================
   7. 新闻公告
   ========================================================= */
function renderNews() {
  const cats = ["全部", ...new Set(NEWS.map(n => n.category))];
  $("#newsCategoryChips").innerHTML = cats.map(c =>
    `<span class="chip ${c === "全部" ? "active" : ""}" data-cat="${c}">${c}</span>`
  ).join("");

  let activeCat = "全部";
  $$("#newsCategoryChips .chip").forEach(chip => {
    chip.addEventListener("click", () => {
      $$("#newsCategoryChips .chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      activeCat = chip.dataset.cat;
      drawNews();
    });
  });

  function drawNews() {
    const list = NEWS.filter(n => activeCat === "全部" || n.category === activeCat);
    $("#newsList").innerHTML = list.map(n => `
      <div class="news-card" data-id="${n.id}">
        <div class="news-meta">
          <span class="badge blue">${n.category}</span>
          <span>📅 ${n.date}</span>
        </div>
        <h4>${n.title}</h4>
        <div class="news-summary">${n.summary}</div>
        <div class="news-full">${n.full}</div>
      </div>
    `).join("");

    $$("#newsList .news-card").forEach(card => {
      card.addEventListener("click", () => card.classList.toggle("open"));
    });
  }
  drawNews();
}

/* =========================================================
   8. 农业百科
   ========================================================= */
function renderKnowledge() {
  // 今日节气卡片
  const term = getCurrentSolarTerm();
  const ti = SOLAR_TERMS.findIndex(t => t.name === term.name);
  const next = SOLAR_TERMS[(ti + 1) % SOLAR_TERMS.length];
  $("#solarCard").innerHTML = `
    <div class="solar-head">
      <div class="solar-icon">🌗</div>
      <div>
        <div class="solar-label">今日节气 · ${new Date().getMonth() + 1} 月 ${new Date().getDate()} 日</div>
        <div class="solar-name">${term.name}</div>
        <div class="solar-tip">${term.tip}</div>
      </div>
      <div class="solar-side">
        <span class="solar-next">下一节气：${next.name}（${formatSolarMoment(next.name)}）</span>
        <span class="muted small">二十四节气 × 农事指南</span>
      </div>
    </div>`;

  // 分类筛选
  const cats = ["全部", ...new Set(KNOWLEDGE.map(k => k.category))];
  $("#knowledgeChips").innerHTML = cats.map(c =>
    `<span class="chip ${c === "全部" ? "active" : ""}" data-cat="${c}">${c}</span>`
  ).join("");
  let activeCat = "全部";
  $$("#knowledgeChips .chip").forEach(chip => {
    chip.addEventListener("click", () => {
      $$("#knowledgeChips .chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      activeCat = chip.dataset.cat;
      drawKnowledge();
    });
  });

  function drawKnowledge() {
    const list = KNOWLEDGE.filter(k => activeCat === "全部" || k.category === activeCat);
    $("#knowledgeGrid").innerHTML = list.map(k => `
      <div class="knowledge-card" data-id="${k.id}">
        <div class="k-head">
          <span class="k-icon">${k.icon}</span>
          <span class="badge blue">${k.category}</span>
        </div>
        <h4>${k.title}</h4>
        <div class="k-summary">${k.summary}</div>
        <div class="k-body">${renderKnowledgeBody(k.content)}</div>
      </div>
    `).join("") || `<p class="muted">该分类下暂无内容。</p>`;

    $$("#knowledgeGrid .knowledge-card").forEach(card => {
      card.addEventListener("click", () => card.classList.toggle("open"));
    });
  }
  drawKnowledge();
}

/** 将科普正文（支持段落与 "- " 列表）渲染为 HTML */
function renderKnowledgeBody(content) {
  return String(content).split("\n\n").map(block => {
    const lines = block.split("\n");
    if (lines[0].trim().startsWith("- ")) {
      return `<ul>${lines.map(l => `<li>${esc(l.trim().replace(/^-\s+/, ""))}</li>`).join("")}</ul>`;
    }
    return `<p>${esc(block)}</p>`;
  }).join("");
}

/* =========================================================
   9. 用户交流社区
   ========================================================= */
const POST_KEY = "agri_posts";
let communityTab = "board";

function getPosts() {
  try { return JSON.parse(localStorage.getItem(POST_KEY)) || []; } catch (e) { return []; }
}
function savePosts(posts) {
  localStorage.setItem(POST_KEY, JSON.stringify(posts));
}

function renderCommunity() {
  $$("#communityTabs .tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      $$("#communityTabs .tab-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      communityTab = btn.dataset.tab;
      drawPosts();
    });
  });

  $("#postSubmitBtn").addEventListener("click", () => {
    const content = $("#postInput").value.trim();
    if (!content) { alert("请先输入内容"); return; }
    const posts = getPosts();
    posts.unshift({
      id: Date.now(),
      type: communityTab,
      nickname: currentUser.nickname || currentUser.username,
      role: currentUser.role || "普通用户",
      time: new Date().toLocaleString(),
      content,
      likes: 0,
    });
    savePosts(posts);
    $("#postInput").value = "";
    drawPosts();
  });

  drawPosts();
}

function drawPosts() {
  const posts = getPosts().filter(p => p.type === communityTab);
  $("#communityList").innerHTML = posts.length
    ? posts.map(p => `
      <div class="post-item" data-id="${p.id}">
        <div class="post-head">
          <span class="avatar">${esc(p.nickname.slice(0, 1))}</span>
          <div>
            <strong>${esc(p.nickname)}</strong>
            <span class="badge ${p.type === "topic" ? "tag-topic" : "tag-board"}" style="margin-left:6px">${p.type === "topic" ? "话题" : "留言"}</span>
            <div class="time">${p.time}</div>
          </div>
        </div>
        <div class="post-content">${esc(p.content)}</div>
        ${(p.replies || []).map(r => `
          <div class="post-reply"><b>${esc(r.nickname)}</b>：${esc(r.content)}<span class="muted small" style="margin-left:6px">${r.time}</span></div>
        `).join("")}
        <div class="post-foot">
          <button data-like="${p.id}">👍 赞 ${p.likes || ""}</button>
          <button data-reply="${p.id}">💬 回复${(p.replies || []).length ? " (" + p.replies.length + ")" : ""}</button>
        </div>
        <div class="reply-box hidden" data-replybox="${p.id}">
          <input type="text" class="reply-input" placeholder="写下您的回复..." />
          <button class="btn btn-primary btn-sm" data-send="${p.id}">发送</button>
        </div>
      </div>`).join("")
    : `<p class="muted">暂无内容，快来发布第一条${communityTab === "topic" ? "话题" : "留言"}吧～</p>`;

  $$("#communityList [data-like]").forEach(btn => {
    btn.addEventListener("click", () => {
      const posts = getPosts();
      const p = posts.find(x => x.id === Number(btn.dataset.like));
      if (p) { p.likes = (p.likes || 0) + 1; savePosts(posts); drawPosts(); }
    });
  });

  $$("#communityList [data-reply]").forEach(btn => {
    btn.addEventListener("click", () => {
      const box = document.querySelector(`[data-replybox="${btn.dataset.reply}"]`);
      if (box) box.classList.toggle("hidden");
    });
  });

  $$("#communityList [data-send]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.send);
      const input = document.querySelector(`[data-replybox="${id}"] .reply-input`);
      const content = (input ? input.value : "").trim();
      if (!content) { alert("请先输入回复内容"); return; }
      const posts = getPosts();
      const p = posts.find(x => x.id === id);
      if (p) {
        p.replies = p.replies || [];
        p.replies.push({ nickname: currentUser.nickname || currentUser.username, content, time: new Date().toLocaleString() });
        savePosts(posts);
        drawPosts();
      }
    });
  });
}

/* =========================================================
   初始化（仅当已登录时执行）
   ========================================================= */
if (currentUser) {
  initShell();
  renderOverview();
  renderProducts();
  initScan();
  renderTrack();
  renderNews();
  renderKnowledge();
  renderCommunity();

  // 点击遮罩空白处关闭弹窗
  $("#modalMask").addEventListener("click", (e) => {
    if (e.target === $("#modalMask")) closeModal();
  });

  // 追踪监视：环境数据每 30 秒自动刷新（仅当追踪页可见时）
  setInterval(() => {
    if ($("#page-track").classList.contains("active")) drawTrackDetail();
  }, 30000);

  // 每日刷新：跨天后重新生成统计数据、节气显示（每 60 秒检查一次）
  let lastDay = new Date().toDateString();
  setInterval(() => {
    const ds = new Date().toDateString();
    if (ds !== lastDay) {
      lastDay = ds;
      refreshStats();
      renderOverview();
      renderKnowledge();
      if ($("#page-stats").classList.contains("active")) renderStats();
    }
  }, 60000);
}
