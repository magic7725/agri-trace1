/* =========================================================
   后端服务 - Express + SQLite
   职责：
   1. 静态托管前端页面（/agri-trace1/...）
   2. app.html 返回前注入数据库快照 window.__BOOT__（前端同步可用）
   3. 提供全部 REST API（认证 / 数据 / 扫码 / 社区）
   启动：npm start 或 node server.js，默认端口 3000
   ========================================================= */
"use strict";

const express = require("express");
const path = require("node:path");
const fs = require("node:fs");
const db = require("./db.js");

const app = express();
const PORT = process.env.PORT || 3000;
const BASE = "/agri-trace1";
const STATIC_DIR = __dirname;

app.use(express.json({ limit: "2mb" }));

/* ---------- app.html 注入数据库快照 ---------- */
app.get(BASE + "/app.html", (req, res) => {
  const file = path.join(STATIC_DIR, "app.html");
  if (!fs.existsSync(file)) return res.status(404).send("app.html not found");
  let html = fs.readFileSync(file, "utf8");
  const boot = db.getBootstrap();
  const inject = `<script>window.__BOOT__ = ${JSON.stringify(boot)};</script>`;
  // 在 data.js 脚本标签前插入引导数据
  html = html.replace(
    '<script src="/agri-trace1/data.js">',
    inject + '<script src="/agri-trace1/data.js">'
  );
  res.send(html);
});

/* ---------- 静态资源 ---------- */
app.use(BASE, express.static(STATIC_DIR));

/* 根路径重定向到系统首页 */
app.get("/", (req, res) => res.redirect(BASE + "/index.html"));

/* =========================================================
   认证 / 权限中间件
   ========================================================= */
function authRequired(req, res, next) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
  const user = token ? db.getUserByToken(token) : null;
  if (!user) return res.status(401).json({ ok: false, msg: "未登录或会话已过期" });
  req.user = user;
  req.token = token;
  next();
}
function adminRequired(req, res, next) {
  if (req.user.role !== "管理员") return res.status(403).json({ ok: false, msg: "无管理员权限" });
  next();
}

const API = BASE + "/api";

/* =========================================================
   认证接口
   ========================================================= */
app.post(API + "/auth/register", (req, res) => {
  const username = String(req.body.username || "").trim();
  const nickname = String(req.body.nickname || "").trim();
  const password = String(req.body.password || "");
  if (username.length < 3 || username.length > 16) return res.json({ ok: false, msg: "用户名需为 3-16 位字符" });
  if (password.length < 6) return res.json({ ok: false, msg: "密码至少 6 位" });
  if (db.findUser(username)) return res.json({ ok: false, msg: "用户名已存在，请更换后重试" });
  db.createUser({ username, nickname, password, role: "普通用户" });
  res.json({ ok: true, msg: "注册成功，请登录" });
});

app.post(API + "/auth/login", (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const user = db.findUser(username);
  if (!user || !db.verifyPassword(password, user.salt, user.password_hash)) {
    return res.json({ ok: false, msg: "用户名或密码错误" });
  }
  const token = db.createSession(username);
  res.json({
    ok: true,
    msg: "登录成功",
    token,
    user: { username: user.username, nickname: user.nickname, role: user.role },
  });
});

app.post(API + "/auth/logout", authRequired, (req, res) => {
  db.deleteSession(req.token);
  res.json({ ok: true });
});

app.get(API + "/auth/me", authRequired, (req, res) => {
  res.json({ ok: true, user: req.user });
});

/* =========================================================
   用户管理（管理员）
   ========================================================= */
app.get(API + "/users", authRequired, adminRequired, (req, res) => {
  res.json({ users: db.listUsers() });
});

app.patch(API + "/users/:username/role", authRequired, adminRequired, (req, res) => {
  const username = decodeURIComponent(req.params.username);
  if (username === req.user.username) return res.json({ ok: false, msg: "不能修改自己的角色" });
  const role = String(req.body.role || "");
  if (!["管理员", "普通用户"].includes(role)) return res.json({ ok: false, msg: "角色不合法" });
  if (!db.findUser(username)) return res.json({ ok: false, msg: "用户不存在" });
  db.updateRole(username, role);
  res.json({ ok: true });
});

app.post(API + "/users/:username/reset", authRequired, adminRequired, (req, res) => {
  const username = decodeURIComponent(req.params.username);
  if (!db.findUser(username)) return res.json({ ok: false, msg: "用户不存在" });
  db.resetPassword(username, "123456");
  res.json({ ok: true, msg: "密码已重置为 123456" });
});

app.delete(API + "/users/:username", authRequired, adminRequired, (req, res) => {
  const username = decodeURIComponent(req.params.username);
  if (username === req.user.username) return res.json({ ok: false, msg: "不能删除自己的账号" });
  if (!db.findUser(username)) return res.json({ ok: false, msg: "用户不存在" });
  db.deleteUser(username);
  res.json({ ok: true });
});

/* =========================================================
   数据保存（管理员后台编辑，整表快照，与前端 saveDb 模型一致）
   ========================================================= */
app.post(API + "/save", authRequired, adminRequired, (req, res) => {
  const b = req.body || {};
  try {
    if (Array.isArray(b.products)) db.saveProducts(b.products);
    if (Array.isArray(b.news)) db.saveNews(b.news);
    if (Array.isArray(b.knowledge)) db.saveKnowledge(b.knowledge);
    if (b.images && typeof b.images === "object") db.saveImages(b.images);
    // 统计：仅持久化管理员可编辑的产业事实字段，派生指标一律由系统计算
    if (b.stats && typeof b.stats === "object") {
      const facts = {};
      for (const k of ["certified", "baseCount", "farmerCount", "passRate", "coldChainRate"]) {
        if (k in b.stats) facts[k] = Number(b.stats[k]);
      }
      if (Object.keys(facts).length) db.saveStatsMeta(facts);
    }
    res.json({ ok: true, stats: db.computeStats() });
  } catch (e) {
    res.status(500).json({ ok: false, msg: "保存失败：" + e.message });
  }
});

/* =========================================================
   统计（实时计算）
   ========================================================= */
app.get(API + "/stats", (req, res) => {
  res.json(db.computeStats());
});

/* 恢复默认数据（管理员） */
app.post(API + "/reset", authRequired, adminRequired, (req, res) => {
  db.resetContent();
  res.json({ ok: true, stats: db.computeStats() });
});

/* =========================================================
   扫码记录
   ========================================================= */
app.post(API + "/scans", authRequired, (req, res) => {
  db.addScan({
    code: String(req.body.code || ""),
    name: String(req.body.name || ""),
    username: req.user.username,
    source: String(req.body.source || "手动输入"),
  });
  res.json({ ok: true, todayScans: db.computeStats().todayScans });
});

app.get(API + "/scans", authRequired, (req, res) => {
  const username = req.query.username;
  const list = username ? db.getScans(username) : db.getScans();
  res.json(list);
});

app.delete(API + "/scans", authRequired, (req, res) => {
  const isAdmin = req.user.role === "管理员";
  db.clearScans({ username: req.user.username, isAdmin });
  res.json({ ok: true });
});

/* =========================================================
   社区
   ========================================================= */
app.get(API + "/posts", (req, res) => {
  res.json({ posts: db.getPosts() });
});

app.post(API + "/posts", authRequired, (req, res) => {
  const content = String(req.body.content || "").trim();
  if (!content) return res.json({ ok: false, msg: "内容不能为空" });
  if (content.length > 2000) return res.json({ ok: false, msg: "内容过长（最多 2000 字）" });
  db.addPost({
    username: req.user.username,
    author: req.user.nickname || req.user.username,
    role: req.user.role,
    content,
    type: req.body.type === "topic" ? "topic" : "board",
  });
  res.json({ ok: true, posts: db.getPosts() });
});

app.patch(API + "/posts/:id/like", authRequired, (req, res) => {
  db.addLike(Number(req.params.id) || 0);
  res.json({ ok: true, posts: db.getPosts() });
});

app.post(API + "/posts/:id/reply", authRequired, (req, res) => {
  const content = String(req.body.content || "").trim();
  if (!content) return res.json({ ok: false, msg: "回复内容不能为空" });
  const ok = db.addReply(Number(req.params.id) || 0, {
    nickname: req.user.nickname || req.user.username,
    content,
    time: new Date().toLocaleString("zh-CN"),
  });
  if (!ok) return res.json({ ok: false, msg: "帖子不存在" });
  res.json({ ok: true, posts: db.getPosts() });
});

/* ---------- API 404 ---------- */
app.use(API, (req, res) => res.status(404).json({ ok: false, msg: "接口不存在" }));

/* ---------- 启动 ---------- */
app.listen(PORT, () => {
  console.log("============================================");
  console.log("  农品鉴真溯源系统 已启动（本地 + SQLite）");
  console.log("  访问地址: http://localhost:" + PORT + BASE + "/index.html");
  console.log("  演示账号: admin / 123456  (管理员)");
  console.log("           user / 123456  (普通用户)");
  console.log("============================================");
});
