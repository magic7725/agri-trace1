/* =========================================================
   后台管理模块（仅管理员可见）
   可查看并修改：产品 / 新闻 / 统计
   修改保存到 localStorage，下次打开自动恢复
   ========================================================= */

function renderAdmin() {
  if (!currentUser || currentUser.role !== "管理员") return;
  const box = $("#adminContent");
  if (!box) return;

  box.innerHTML = `
    <div class="admin-tabs">
      <button class="tab-btn active" data-tab="products">产品管理</button>
      <button class="tab-btn" data-tab="news">新闻管理</button>
      <button class="tab-btn" data-tab="stats">统计管理</button>
    </div>
    <div class="admin-panel" id="adminProducts"></div>
    <div class="admin-panel hidden" id="adminNews"></div>
    <div class="admin-panel hidden" id="adminStats"></div>
    <div class="admin-bar">
      <button class="btn btn-outline" id="adminResetBtn">恢复默认数据</button>
      <span class="muted small">数据保存在本机浏览器，修改后刷新页面不会丢失。</span>
    </div>
  `;

  $$("#adminContent .admin-tabs .tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      $$("#adminContent .admin-tabs .tab-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.tab;
      $("#adminProducts").classList.toggle("hidden", tab !== "products");
      $("#adminNews").classList.toggle("hidden", tab !== "news");
      $("#adminStats").classList.toggle("hidden", tab !== "stats");
    });
  });

  renderAdminProducts();
  renderAdminNews();
  renderAdminStats();

  $("#adminResetBtn").addEventListener("click", () => {
    if (confirm("确定恢复默认数据吗？当前后台的全部修改将丢失。")) {
      resetDb();
      location.reload();
    }
  });
}

/* ---------- 产品管理 ---------- */
function renderAdminProducts() {
  const el = $("#adminProducts");
  el.innerHTML = `
    <div class="admin-toolbar">
      <button class="btn btn-primary" id="adminAddProduct">新增产品</button>
      <span class="muted small">共 ${PRODUCTS.length} 个产品</span>
    </div>
    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead><tr><th>名称</th><th>类别</th><th>产地</th><th>品牌</th><th>价格</th><th>操作</th></tr></thead>
        <tbody>
          ${PRODUCTS.map(p => `<tr>
            <td>${esc(p.name)}</td>
            <td>${esc(p.category)}</td>
            <td>${esc(p.origin)}</td>
            <td>${esc(p.brand)}</td>
            <td>${esc(p.price)}</td>
            <td class="admin-ops">
              <button data-edit-product="${p.id}">编辑</button>
              <button data-del-product="${p.id}" class="danger">删除</button>
            </td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
  `;

  $("#adminAddProduct").addEventListener("click", () => openProductEditor(null));
  $$("#adminProducts [data-edit-product]").forEach(b =>
    b.addEventListener("click", () => openProductEditor(b.dataset.editProduct)));
  $$("#adminProducts [data-del-product]").forEach(b =>
    b.addEventListener("click", () => {
      if (!confirm("确认删除该产品？")) return;
      const i = PRODUCTS.findIndex(p => p.id === b.dataset.delProduct);
      if (i >= 0) PRODUCTS.splice(i, 1);
      saveDb();
      renderAdminProducts();
      renderProducts();
    }));
}

function openProductEditor(id) {
  const p = id ? getProductById(id) : null;
  $("#modalBody").innerHTML = `
    <button class="modal-close" id="modalClose">✕</button>
    <h2 style="margin-bottom:14px">${p ? "编辑产品" : "新增产品"}</h2>
    <div class="admin-form">
      <label>名称 <input id="aeName" value="${p ? esc(p.name) : ""}"></label>
      <label>类别 <input id="aeCategory" value="${p ? esc(p.category) : ""}"></label>
      <label>产地 <input id="aeOrigin" value="${p ? esc(p.origin) : ""}"></label>
      <label>品牌 <input id="aeBrand" value="${p ? esc(p.brand) : ""}"></label>
      <label>价格 <input id="aePrice" value="${p ? esc(p.price) : ""}"></label>
      <label class="full">描述 <textarea id="aeDesc" rows="3">${p ? esc(p.desc) : ""}</textarea></label>
      <label class="full">认证（用顿号分隔） <input id="aeCerts" value="${p ? esc(p.certs.join("、")) : ""}"></label>
      <label class="full">图片地址（可选，英文逗号分隔多个） <input id="aeImg" value="${p ? esc((PRODUCT_IMAGES[p.id] || []).slice(1).join(",")) : ""}"></label>
    </div>
    <div style="margin-top:16px;display:flex;gap:10px">
      <button class="btn btn-primary" id="aeSave">保存</button>
      <button class="btn btn-outline" id="aeCancel">取消</button>
    </div>
  `;
  $("#modalMask").classList.remove("hidden");
  $("#modalClose").addEventListener("click", closeModal);
  $("#aeCancel").addEventListener("click", closeModal);
  $("#aeSave").addEventListener("click", () => {
    const name = $("#aeName").value.trim();
    if (!name) { alert("名称不能为空"); return; }
    const data = {
      name,
      category: $("#aeCategory").value.trim() || "其他",
      origin: $("#aeOrigin").value.trim(),
      brand: $("#aeBrand").value.trim(),
      price: $("#aePrice").value.trim(),
      desc: $("#aeDesc").value.trim(),
      certs: $("#aeCerts").value.split(/[、,，]/).map(s => s.trim()).filter(Boolean),
    };
    let pid;
    if (p) {
      Object.assign(p, data);
      pid = p.id;
    } else {
      pid = "p" + Date.now();
      PRODUCTS.push({ id: pid, emoji: "🥬", color: "#e8f5e9", features: [], traceCodes: [], journey: [], ...data });
    }
    const imgStr = ($("#aeImg").value || "").trim();
    const urls = imgStr.split(/[,，]/).map(s => s.trim()).filter(Boolean);
    PRODUCT_IMAGES[pid] = ["images/products/" + pid + ".jpg"].concat(urls);
    saveDb();
    closeModal();
    renderAdminProducts();
    renderProducts();
  });
}

/* ---------- 新闻管理 ---------- */
function renderAdminNews() {
  const el = $("#adminNews");
  el.innerHTML = `
    <div class="admin-toolbar">
      <button class="btn btn-primary" id="adminAddNews">新增新闻</button>
      <span class="muted small">共 ${NEWS.length} 条新闻</span>
    </div>
    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead><tr><th>标题</th><th>分类</th><th>日期</th><th>操作</th></tr></thead>
        <tbody>
          ${NEWS.map(n => `<tr>
            <td>${esc(n.title)}</td>
            <td>${esc(n.category)}</td>
            <td>${esc(n.date)}</td>
            <td class="admin-ops">
              <button data-edit-news="${n.id}">编辑</button>
              <button data-del-news="${n.id}" class="danger">删除</button>
            </td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
  `;

  $("#adminAddNews").addEventListener("click", () => openNewsEditor(null));
  $$("#adminNews [data-edit-news]").forEach(b =>
    b.addEventListener("click", () => openNewsEditor(b.dataset.editNews)));
  $$("#adminNews [data-del-news]").forEach(b =>
    b.addEventListener("click", () => {
      if (!confirm("确认删除这条新闻？")) return;
      const i = NEWS.findIndex(n => n.id === b.dataset.delNews);
      if (i >= 0) NEWS.splice(i, 1);
      saveDb();
      renderAdminNews();
      renderNews();
    }));
}

function openNewsEditor(id) {
  const n = id ? NEWS.find(x => x.id === id) : null;
  $("#modalBody").innerHTML = `
    <button class="modal-close" id="modalClose">✕</button>
    <h2 style="margin-bottom:14px">${n ? "编辑新闻" : "新增新闻"}</h2>
    <div class="admin-form">
      <label>标题 <input id="anTitle" value="${n ? esc(n.title) : ""}"></label>
      <label>分类 <input id="anCategory" value="${n ? esc(n.category) : ""}"></label>
      <label>日期 <input id="anDate" value="${n ? esc(n.date) : ""}"></label>
      <label class="full">摘要 <input id="anSummary" value="${n ? esc(n.summary) : ""}"></label>
      <label class="full">正文 <textarea id="anFull" rows="4">${n ? esc(n.full) : ""}</textarea></label>
    </div>
    <div style="margin-top:16px;display:flex;gap:10px">
      <button class="btn btn-primary" id="anSave">保存</button>
      <button class="btn btn-outline" id="anCancel">取消</button>
    </div>
  `;
  $("#modalMask").classList.remove("hidden");
  $("#modalClose").addEventListener("click", closeModal);
  $("#anCancel").addEventListener("click", closeModal);
  $("#anSave").addEventListener("click", () => {
    const title = $("#anTitle").value.trim();
    if (!title) { alert("标题不能为空"); return; }
    const data = {
      title,
      category: $("#anCategory").value.trim() || "通知",
      date: $("#anDate").value.trim(),
      summary: $("#anSummary").value.trim(),
      full: $("#anFull").value.trim(),
    };
    if (n) {
      Object.assign(n, data);
    } else {
      NEWS.unshift({ id: "n" + Date.now(), ...data });
    }
    saveDb();
    closeModal();
    renderAdminNews();
    renderNews();
  });
}

/* ---------- 统计管理 ---------- */
function renderAdminStats() {
  const el = $("#adminStats");
  const fields = [
    ["totalProducts", "在库产品"],
    ["todayScans", "今日扫码"],
    ["traceBatches", "溯源批次"],
    ["certified", "认证覆盖率(%)"],
    ["baseCount", "合作基地"],
    ["farmerCount", "带动农户"],
    ["passRate", "抽检合格率(%)"],
    ["coldChainRate", "冷链覆盖率(%)"],
  ];
  el.innerHTML = `
    <h3>统计指标（保存后以管理员填写为准，不再每日自动变化）</h3>
    <div class="admin-form-grid">
      ${fields.map(([k, l]) => `<label>${l}<input id="as_${k}" type="number" step="0.1" value="${STATS[k]}"></label>`).join("")}
    </div>
    <div style="margin-top:16px">
      <button class="btn btn-primary" id="asSave">保存统计</button>
    </div>
  `;
  $("#asSave").addEventListener("click", () => {
    fields.forEach(([k]) => {
      const v = parseFloat($("#as_" + k).value);
      if (!isNaN(v)) STATS[k] = v;
    });
    saveDb();
    renderOverview();
    if ($("#page-stats") && $("#page-stats").classList.contains("active")) renderStats();
    alert("统计数据已保存");
  });
}

/* 管理员登录后自动初始化后台（admin.js 在 app.js 之后加载） */
if (currentUser && currentUser.role === "管理员") {
  renderAdmin();
}
