/* =========================================================
   认证模块 - 登录 / 注册 / 会话管理
   后端：SQLite（users / sessions 表），登录成功返回 token
   无后端时回退到浏览器 localStorage（兼容纯静态打开）
   ========================================================= */

const AUTH_KEYS = {
  users: "agri_users",
  current: "agri_current_user",
  token: "agri_token",
};

/** 后端 API 统一前缀（data.js / app.js / admin.js 共用） */
const API_BASE = "/agri-trace1/api";

/** 请求头：携带登录 token（后端会话校验用） */
function apiAuthHeaders() {
  const token = getToken();
  return token ? { Authorization: "Bearer " + token } : {};
}

function getToken() {
  try { return localStorage.getItem(AUTH_KEYS.token) || ""; } catch (e) { return ""; }
}
function setToken(token) {
  localStorage.setItem(AUTH_KEYS.token, token || "");
}

/* ---------- 默认账号（仅纯静态回退时使用；正常走数据库种子） ---------- */
function ensureDefaultUsers() {
  let users = getUsersLocal();
  if (users.length === 0) {
    users = [
      { username: "admin", password: "123456", nickname: "管理员", role: "管理员" },
      { username: "user",  password: "123456", nickname: "农小真", role: "普通用户" },
    ];
    localStorage.setItem(AUTH_KEYS.users, JSON.stringify(users));
  }
  return users;
}

function getUsersLocal() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEYS.users)) || [];
  } catch (e) {
    return [];
  }
}

function saveUsersLocal(users) {
  localStorage.setItem(AUTH_KEYS.users, JSON.stringify(users));
}

/** 用户列表（管理员后台；后端不可用时回退 localStorage） */
async function getUsers() {
  try {
    const res = await fetch(API_BASE + "/users", { headers: apiAuthHeaders() });
    const data = await res.json();
    if (data && Array.isArray(data.users)) return data.users;
  } catch (e) {}
  return getUsersLocal();
}

/** 保留原签名：静态回退时整体保存 */
function saveUsers(users) {
  saveUsersLocal(users);
}

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEYS.current)) || null;
  } catch (e) {
    return null;
  }
}

function setCurrentUser(user) {
  localStorage.setItem(AUTH_KEYS.current, JSON.stringify(user));
}

function clearCurrentUser() {
  localStorage.removeItem(AUTH_KEYS.current);
  localStorage.removeItem(AUTH_KEYS.token);
}

/* ---------- 业务逻辑 ---------- */
async function register(username, nickname, password) {
  try {
    const res = await fetch(API_BASE + "/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, nickname, password }),
    });
    return await res.json();
  } catch (e) {
    // 后端不可用：回退到 localStorage
    const users = getUsersLocal();
    if (users.some(u => u.username === username)) {
      return { ok: false, msg: "用户名已存在，请更换后重试" };
    }
    users.push({ username, password, nickname: nickname || username, role: "普通用户" });
    saveUsersLocal(users);
    return { ok: true, msg: "注册成功，请登录" };
  }
}

async function login(username, password) {
  try {
    const res = await fetch(API_BASE + "/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (data.ok) {
      // 会话中不保存密码
      setCurrentUser(data.user);
      setToken(data.token);
    }
    return data;
  } catch (e) {
    // 后端不可用：回退到 localStorage
    const users = getUsersLocal();
    const user = users.find(u => u.username === username && u.password === password);
    if (!user) return { ok: false, msg: "用户名或密码错误" };
    setCurrentUser({ username: user.username, nickname: user.nickname, role: user.role });
    setToken("");
    return { ok: true, msg: "登录成功" };
  }
}

async function logout() {
  const token = getToken();
  clearCurrentUser();
  if (token) {
    try {
      await fetch(API_BASE + "/auth/logout", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
      });
    } catch (e) {}
  }
}

/** 打开应用页时后台校验会话是否仍有效；失效则退回登录页 */
async function revalidateSession() {
  const token = getToken();
  if (!token || !getCurrentUser()) return;
  try {
    const res = await fetch(API_BASE + "/auth/me", {
      headers: { Authorization: "Bearer " + token },
    });
    if (!res.ok) {
      clearCurrentUser();
      location.replace("index.html");
    }
  } catch (e) {
    // 后端不可达（纯静态打开）时保留本地会话
  }
}

/* =========================================================
   页面初始化逻辑
   ========================================================= */
if (document.getElementById("loginForm")) {
  ensureDefaultUsers();
  const msgEl = document.getElementById("loginMsg");

  // Tab 切换
  document.querySelectorAll(".login-tabs .tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".login-tabs .tab-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const isLogin = btn.dataset.tab === "login";
      document.getElementById("loginForm").classList.toggle("hidden", !isLogin);
      document.getElementById("registerForm").classList.toggle("hidden", isLogin);
      msgEl.textContent = "";
      msgEl.className = "form-msg";
    });
  });

  // 演示账号下拉：折叠 / 展开
  const demoToggle = document.getElementById("demoToggle");
  const demoPanel = document.getElementById("demoPanel");
  if (demoToggle && demoPanel) {
    demoToggle.addEventListener("click", () => {
      const open = demoPanel.classList.toggle("hidden") === false;
      demoToggle.classList.toggle("open", open);
      demoToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    // 点击某条演示账号：自动填入登录表单
    document.querySelectorAll(".demo-fill").forEach(btn => {
      btn.addEventListener("click", () => {
        document.getElementById("loginUser").value = btn.dataset.user;
        document.getElementById("loginPass").value = btn.dataset.pass;
        document.getElementById("loginPass").focus();
        demoPanel.classList.add("hidden");
        demoToggle.classList.remove("open");
        demoToggle.setAttribute("aria-expanded", "false");
        msgEl.textContent = "";
        msgEl.className = "form-msg";
      });
    });
  }

  // 登录提交
  document.getElementById("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = document.getElementById("loginUser").value.trim();
    const password = document.getElementById("loginPass").value;
    if (!username || !password) return showMsg("请输入用户名和密码", false);
    const res = await login(username, password);
    if (res.ok) {
      showMsg("登录成功，正在进入系统...", true);
      setTimeout(() => (location.href = "app.html"), 500);
    } else {
      showMsg(res.msg, false);
    }
  });

  // 注册提交
  document.getElementById("registerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = document.getElementById("regUser").value.trim();
    const nickname = document.getElementById("regNick").value.trim();
    const password = document.getElementById("regPass").value;
    const password2 = document.getElementById("regPass2").value;

    if (username.length < 3 || username.length > 16) return showMsg("用户名需为 3-16 位字符", false);
    if (password.length < 6) return showMsg("密码至少 6 位", false);
    if (password !== password2) return showMsg("两次输入的密码不一致", false);

    const res = await register(username, nickname, password);
    if (res.ok) {
      showMsg("注册成功，请切换到登录页", true);
      document.getElementById("registerForm").reset();
    } else {
      showMsg(res.msg, false);
    }
  });

  function showMsg(text, ok) {
    msgEl.textContent = text;
    msgEl.className = "form-msg " + (ok ? "ok" : "err");
  }
} else {
  // 应用页：打开时后台校验会话有效性
  revalidateSession();
}
