/* =========================================================
   后台管理模块（仅管理员可见）
   可查看并修改：产品 / 新闻 / 统计 / 用户 / 百科
   所有修改经 API 持久化到本地数据库 agri.db
   ========================================================= */

async function renderAdmin() {
  if (!currentUser || currentUser.role !== "管理员") return;
  const box = $("#adminContent");
  if (!box) return;

  box.innerHTML = `
    <div class="admin-tabs">
      <button class="tab-btn active" data-tab="products">产品管理</button>
      <button class="tab-btn" data-tab="news">新闻管理</button>
      <button class="tab-btn" data-tab="stats">统计管理</button>
      <button class="tab-btn" data-tab="users">用户管理</button>
      <button class="tab-btn" data-tab="knowledge">百科管理</button>
    </div>
    <div class="admin-panel" id="adminProducts"></div>
    <div class="admin-panel hidden" id="adminNews"></div>
    <div class="admin-panel hidden" id="adminStats"></div>
    <div class="admin-panel hidden" id="adminUsers"></div>
    <div class="admin-panel hidden" id="adminKnowledge"></div>
    <div class="admin-bar">
      <button class="btn btn-outline" id="adminResetBtn">恢复默认数据</button>
      <span class="muted small">数据保存在本地数据库 agri.db，修改后刷新页面不会丢失。</span>
    </div>
  `;

  $$("#adminContent .admin-tabs .tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      $$("#adminContent .admin-tabs .tab-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.tab;
      ["products", "news", "stats", "users", "knowledge"].forEach(t => {
        $("#admin" + t[0].toUpperCase() + t.slice(1)).classList.toggle("hidden", tab !== t);
      });
    });
  });

  renderAdminProducts();
  renderAdminNews();
  renderAdminStats();
  renderAdminKnowledge();
  await renderAdminUsers();

  $("#adminResetBtn").addEventListener("click", async () => {
    if (confirm("确定恢复默认数据吗？当前后台的全部修改将丢失。")) {
      try {
        await fetch(API_BASE + "/reset", { method: "POST", headers: apiAuthHeaders() });
      } catch (e) {}
      resetDb(); // 清理本地回退数据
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
  // 展示溯源码：编辑=现有码，新建=预生成一个（保存时才真正占用）
  const previewCode = p ? (p.traceCodes[0] || "—") : ensureUniqueTraceCode();
  $("#modalBody").innerHTML = `
    <button class="modal-close" id="modalClose">✕</button>
    <h2 style="margin-bottom:14px">${p ? "编辑产品" : "新增产品"}</h2>
    <div class="admin-form">
      <label>名称 <input id="aeName" value="${p ? esc(p.name) : ""}"></label>
      <label>类别 <input id="aeCategory" value="${p ? esc(p.category) : ""}"></label>
      <label>产地 <input id="aeOrigin" value="${p ? esc(p.origin) : ""}"></label>
      <label>品牌 <input id="aeBrand" value="${p ? esc(p.brand) : ""}"></label>
      <label>价格 <input id="aePrice" value="${p ? esc(p.price) : ""}"></label>
      <label>溯源码 <input id="aeCode" value="${esc(previewCode)}" readonly title="新增时自动生成"></label>
      <label class="full">描述 <textarea id="aeDesc" rows="3">${p ? esc(p.desc) : ""}</textarea></label>
      <label class="full">认证（用顿号分隔） <input id="aeCerts" value="${p ? esc((p.certs || []).join("、")) : ""}"></label>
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
      // 自动补齐溯源码与完整溯源流程，保证扫码 / 追踪立即可用
      PRODUCTS.push({ id: pid, ...buildProductDefaults(data, $("#aeCode").value.trim()), ...data });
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
  // 系统每日自动更新（模拟数据，只读，不可编辑）
  const derived = [
    ["totalProducts", "在库产品(个)"],
    ["todayScans", "今日扫码(次)"],
    ["traceBatches", "溯源批次(个)"],
  ];
  // 管理员维护的产业事实（保存后写入 stats_meta 表）
  const fields = [
    ["certified", "认证覆盖率(%)"],
    ["baseCount", "合作基地(个)"],
    ["farmerCount", "带动农户(户)"],
    ["passRate", "抽检合格率(%)"],
    ["coldChainRate", "冷链覆盖率(%)"],
  ];
  el.innerHTML = `
    <h3>统计指标</h3>
    <p class="muted small">上区为系统每日自动生成的模拟统计（不可编辑，跨天自动变化）；下区为管理员维护的产业事实，保存后固定为管理员设定值并写入数据库。</p>
    <div class="admin-form-grid">
      ${derived.map(([k, l]) => `<label>${l}<input type="number" step="0.1" value="${STATS[k]}" disabled></label>`).join("")}
    </div>
    <div class="admin-form-grid">
      ${fields.map(([k, l]) => `<label>${l}<input id="as_${k}" type="number" step="0.1" value="${STATS[k]}"></label>`).join("")}
    </div>
    <div style="margin-top:16px">
      <button class="btn btn-primary" id="asSave">保存统计</button>
    </div>
  `;
  $("#asSave").addEventListener("click", async () => {
    fields.forEach(([k]) => {
      const v = parseFloat($("#as_" + k).value);
      if (!isNaN(v)) STATS[k] = v;
    });
    await saveDb();
    // 保存成功后用后端最新统计刷新界面
    refreshStats().then(() => {
      renderOverview();
      if ($("#page-stats") && $("#page-stats").classList.contains("active")) renderStats();
    });
    alert("统计数据已保存到数据库");
  });
}

/* ---------- 用户管理 ---------- */
async function renderAdminUsers() {
  const el = $("#adminUsers");
  const users = await getUsers();
  const me = currentUser.username;
  el.innerHTML = `
    <div class="admin-toolbar">
      <span class="muted small">共 ${users.length} 个账号（角色修改后，对方下次登录生效）</span>
    </div>
    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead><tr><th>用户名</th><th>昵称</th><th>角色</th><th>操作</th></tr></thead>
        <tbody>
          ${users.map(u => `
            <tr>
              <td>${esc(u.username)}${u.username === me ? ' <span class="badge green">我</span>' : ""}</td>
              <td>${esc(u.nickname || "")}</td>
              <td>${esc(u.role || "普通用户")}</td>
              <td class="admin-ops">
                ${u.username === me
                  ? '<span class="muted small">不可对自己操作</span>'
                  : `
                    ${u.role === "管理员"
                      ? `<button data-user-role="${esc(u.username)}" data-role="普通用户">设为普通用户</button>`
                      : `<button data-user-role="${esc(u.username)}" data-role="管理员">设为管理员</button>`}
                    <button data-user-reset="${esc(u.username)}">重置密码</button>
                    <button data-user-del="${esc(u.username)}" class="danger">删除</button>`
                }
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>
  `;

  $$("#adminUsers [data-user-role]").forEach(b =>
    b.addEventListener("click", async () => {
      if (b.dataset.userRole === me) return;
      await fetch(API_BASE + "/users/" + encodeURIComponent(b.dataset.userRole) + "/role", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...apiAuthHeaders() },
        body: JSON.stringify({ role: b.dataset.role }),
      }).catch(() => {});
      renderAdminUsers();
    }));

  $$("#adminUsers [data-user-reset]").forEach(b =>
    b.addEventListener("click", async () => {
      if (b.dataset.userReset === me) return;
      if (!confirm(`将 ${b.dataset.userReset} 的密码重置为 123456？`)) return;
      await fetch(API_BASE + "/users/" + encodeURIComponent(b.dataset.userReset) + "/reset", {
        method: "POST",
        headers: apiAuthHeaders(),
      }).catch(() => {});
      renderAdminUsers();
    }));

  $$("#adminUsers [data-user-del]").forEach(b =>
    b.addEventListener("click", async () => {
      if (b.dataset.userDel === me) return;
      if (!confirm(`确认删除账号 ${b.dataset.userDel}？该操作不可恢复。`)) return;
      await fetch(API_BASE + "/users/" + encodeURIComponent(b.dataset.userDel), {
        method: "DELETE",
        headers: apiAuthHeaders(),
      }).catch(() => {});
      renderAdminUsers();
    }));
}

/* ---------- 百科管理 ---------- */
function renderAdminKnowledge() {
  const el = $("#adminKnowledge");
  el.innerHTML = `
    <div class="admin-toolbar">
      <button class="btn btn-primary" id="adminAddKnowledge">新增百科</button>
      <span class="muted small">共 ${KNOWLEDGE.length} 篇</span>
    </div>
    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead><tr><th>标题</th><th>分类</th><th>操作</th></tr></thead>
        <tbody>
          ${KNOWLEDGE.map(k => `<tr>
            <td>${esc(k.icon || "")} ${esc(k.title)}</td>
            <td>${esc(k.category)}</td>
            <td class="admin-ops">
              <button data-edit-knowledge="${esc(k.id)}">编辑</button>
              <button data-del-knowledge="${esc(k.id)}" class="danger">删除</button>
            </td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
  `;

  $("#adminAddKnowledge").addEventListener("click", () => openKnowledgeEditor(null));
  $$("#adminKnowledge [data-edit-knowledge]").forEach(b =>
    b.addEventListener("click", () => openKnowledgeEditor(b.dataset.editKnowledge)));
  $$("#adminKnowledge [data-del-knowledge]").forEach(b =>
    b.addEventListener("click", () => {
      if (!confirm("确认删除这篇百科？")) return;
      const i = KNOWLEDGE.findIndex(k => k.id === b.dataset.delKnowledge);
      if (i >= 0) KNOWLEDGE.splice(i, 1);
      saveDb();
      renderAdminKnowledge();
      renderKnowledge();
    }));
}

function openKnowledgeEditor(id) {
  const k = id ? KNOWLEDGE.find(x => x.id === id) : null;
  $("#modalBody").innerHTML = `
    <button class="modal-close" id="modalClose">✕</button>
    <h2 style="margin-bottom:14px">${k ? "编辑百科" : "新增百科"}</h2>
    <div class="admin-form">
      <label>标题 <input id="akTitle" value="${k ? esc(k.title) : ""}"></label>
      <label>分类 <input id="akCategory" value="${k ? esc(k.category) : ""}"></label>
      <label>图标（emoji） <input id="akIcon" value="${k ? esc(k.icon || "") : ""}"></label>
      <label class="full">摘要 <input id="akSummary" value="${k ? esc(k.summary) : ""}"></label>
      <label class="full">正文（支持段落，空行分隔；"- " 开头为列表项） <textarea id="akContent" rows="8">${k ? esc(k.content) : ""}</textarea></label>
    </div>
    <div style="margin-top:16px;display:flex;gap:10px">
      <button class="btn btn-primary" id="akSave">保存</button>
      <button class="btn btn-outline" id="akCancel">取消</button>
    </div>
  `;
  $("#modalMask").classList.remove("hidden");
  $("#modalClose").addEventListener("click", closeModal);
  $("#akCancel").addEventListener("click", closeModal);
  $("#akSave").addEventListener("click", () => {
    const title = $("#akTitle").value.trim();
    if (!title) { alert("标题不能为空"); return; }
    const data = {
      title,
      category: $("#akCategory").value.trim() || "其他",
      icon: $("#akIcon").value.trim() || "📄",
      summary: $("#akSummary").value.trim(),
      content: $("#akContent").value.trim(),
    };
    if (k) {
      Object.assign(k, data);
    } else {
      KNOWLEDGE.unshift({ id: "k" + Date.now(), ...data });
    }
    saveDb();
    closeModal();
    renderAdminKnowledge();
    renderKnowledge();
  });
}

/* 管理员登录后自动初始化后台（admin.js 在 app.js 之后加载） */
if (currentUser && currentUser.role === "管理员") {
  renderAdmin();
}
