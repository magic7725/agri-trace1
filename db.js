/* =========================================================
   数据库层 - SQLite（Node 内置 node:sqlite，无需额外安装）
   首次运行自动建表，并用 data.js 中的种子数据初始化。
   所有对持久化数据的读写都经由本模块，避免散落。
   ========================================================= */
"use strict";

const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const crypto = require("node:crypto");

// 数据库文件路径：默认放在项目根目录；云端部署可用环境变量 DB_PATH 指向持久化磁盘
const DB_FILE = process.env.DB_PATH || path.join(__dirname, "agri.db");
const db = new DatabaseSync(DB_FILE);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    salt          TEXT NOT NULL,
    nickname      TEXT DEFAULT '',
    role          TEXT DEFAULT '普通用户',
    created_at    TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS products (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    category    TEXT DEFAULT '',
    emoji       TEXT DEFAULT '',
    color       TEXT DEFAULT '',
    origin      TEXT DEFAULT '',
    brand       TEXT DEFAULT '',
    price       TEXT DEFAULT '',
    certs       TEXT DEFAULT '[]',
    desc        TEXT DEFAULT '',
    features    TEXT DEFAULT '[]',
    trace_codes TEXT DEFAULT '[]',
    journey     TEXT DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS images (
    product_id TEXT PRIMARY KEY,
    urls       TEXT DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS news (
    id       TEXT PRIMARY KEY,
    category TEXT DEFAULT '',
    date     TEXT DEFAULT '',
    title    TEXT DEFAULT '',
    summary  TEXT DEFAULT '',
    full     TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS knowledge (
    id      TEXT PRIMARY KEY,
    category TEXT DEFAULT '',
    icon    TEXT DEFAULT '',
    title   TEXT DEFAULT '',
    summary TEXT DEFAULT '',
    content TEXT DEFAULT ''
  );

  -- 管理员维护的产业统计事实（baseCount / farmerCount / passRate / coldChainRate / certified）
  CREATE TABLE IF NOT EXISTS stats_meta (
    key   TEXT PRIMARY KEY,
    value REAL
  );

  -- 每次有效扫码的真实记录（统计页基于它计算）
  CREATE TABLE IF NOT EXISTS scans (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    code         TEXT DEFAULT '',
    product_name TEXT DEFAULT '',
    username     TEXT DEFAULT '',
    source       TEXT DEFAULT '手动输入',
    scan_time    TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    username   TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  -- 用户交流（留言板 / 话题）
  CREATE TABLE IF NOT EXISTS posts (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    username   TEXT DEFAULT '',
    author     TEXT DEFAULT '',
    role       TEXT DEFAULT '普通用户',
    content    TEXT DEFAULT '',
    type       TEXT DEFAULT 'board',
    likes      INTEGER DEFAULT 0,
    replies    TEXT DEFAULT '[]',
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
`);

/* ---------- 工具 ---------- */
function jparse(s, fallback) {
  try { return JSON.parse(s); } catch (e) { return fallback; }
}
function jstr(v) { return JSON.stringify(v); }
function pad(n) { return n < 10 ? "0" + n : "" + n; }

/* ---------- 密码哈希（scrypt + 随机盐，不存明文） ---------- */
function newSalt() { return crypto.randomBytes(16).toString("hex"); }
function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString("hex");
}
function verifyPassword(password, salt, hash) {
  const calc = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(calc, "hex"), Buffer.from(hash, "hex"));
}

/* ---------- 首次建库：用 data.js 的种子数据填充空表 ---------- */
function seed() {
  const count = (t) => db.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get().c;

  if (count("products") === 0) {
    const seedData = require("./data.js");
    const ins = db.prepare(`INSERT INTO products
      (id,name,category,emoji,color,origin,brand,price,certs,desc,features,trace_codes,journey)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    for (const p of seedData.PRODUCTS) {
      ins.run(
        p.id, p.name, p.category, p.emoji, p.color, p.origin, p.brand, p.price,
        jstr(p.certs || []), p.desc, jstr(p.features || []),
        jstr(p.traceCodes || []), jstr(p.journey || [])
      );
    }
  }

  if (count("images") === 0) {
    const seedData = require("./data.js");
    const ins = db.prepare(`INSERT INTO images (product_id, urls) VALUES (?,?)`);
    for (const [pid, urls] of Object.entries(seedData.PRODUCT_IMAGES || {})) {
      ins.run(pid, jstr(urls || []));
    }
  }

  if (count("news") === 0) {
    const seedData = require("./data.js");
    const ins = db.prepare(`INSERT INTO news (id,category,date,title,summary,full) VALUES (?,?,?,?,?,?)`);
    for (const n of seedData.NEWS) {
      ins.run(n.id, n.category, n.date, n.title, n.summary, n.full);
    }
  }

  if (count("knowledge") === 0) {
    const seedData = require("./data.js");
    const ins = db.prepare(`INSERT INTO knowledge (id,category,icon,title,summary,content) VALUES (?,?,?,?,?,?)`);
    for (const k of seedData.KNOWLEDGE) {
      ins.run(k.id, k.category, k.icon, k.title, k.summary, k.content);
    }
  }

  if (count("users") === 0) {
    const mk = (u, pw) => {
      const salt = newSalt();
      return [u.username, hashPassword(pw, salt), salt, u.nickname, u.role];
    };
    const ins = db.prepare(`INSERT INTO users (username,password_hash,salt,nickname,role) VALUES (?,?,?,?,?)`);
    ins.run(...mk({ username: "admin", nickname: "管理员", role: "管理员" }, "123456"));
    ins.run(...mk({ username: "user", nickname: "农小真", role: "普通用户" }, "123456"));
  }

  if (count("stats_meta") === 0) {
    const ins = db.prepare(`INSERT INTO stats_meta (key,value) VALUES (?,?)`);
    const defaults = { certified: 96, baseCount: 86, farmerCount: 2360, passRate: 99.7, coldChainRate: 94 };
    for (const [k, v] of Object.entries(defaults)) ins.run(k, v);
  }
}

/* ---------- 恢复默认数据（清空内容表后重新灌入种子；用户与扫码保留可自选） ---------- */
function resetContent() {
  db.exec(`
    DELETE FROM products;
    DELETE FROM images;
    DELETE FROM news;
    DELETE FROM knowledge;
    DELETE FROM stats_meta;
    DELETE FROM scans;
    DELETE FROM posts;
  `);
  seed();
}

/* ---------- 用户 ---------- */
function findUser(username) {
  return db.prepare("SELECT * FROM users WHERE username = ?").get(username) || null;
}
function listUsers() {
  return db.prepare("SELECT username,nickname,role,created_at FROM users ORDER BY id").all();
}
function createUser({ username, nickname, password, role = "普通用户" }) {
  const salt = newSalt();
  db.prepare(`INSERT INTO users (username,password_hash,salt,nickname,role) VALUES (?,?,?,?,?)`)
    .run(username, hashPassword(password, salt), salt, nickname || username, role);
}
function updateRole(username, role) {
  db.prepare("UPDATE users SET role = ? WHERE username = ?").run(role, username);
}
function resetPassword(username, password) {
  const salt = newSalt();
  db.prepare("UPDATE users SET salt = ?, password_hash = ? WHERE username = ?")
    .run(salt, hashPassword(password, salt), username);
}
function deleteUser(username) {
  db.prepare("DELETE FROM users WHERE username = ?").run(username);
  db.prepare("DELETE FROM sessions WHERE username = ?").run(username);
}

/* ---------- 会话 ---------- */
function createSession(username) {
  const token = crypto.randomUUID();
  db.prepare("INSERT INTO sessions (token,username) VALUES (?,?)").run(token, username);
  return token;
}
function getUserByToken(token) {
  if (!token) return null;
  const row = db.prepare("SELECT s.username,u.nickname,u.role FROM sessions s JOIN users u ON u.username=s.username WHERE s.token = ?").get(token);
  return row ? { username: row.username, nickname: row.nickname, role: row.role } : null;
}
function deleteSession(token) {
  db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

/* ---------- 产品 / 新闻 / 百科 / 图片（整表重写，与前端 saveDb 快照模型一致） ---------- */
function rowToProduct(r) {
  if (!r) return null;
  return {
    id: r.id, name: r.name, category: r.category, emoji: r.emoji, color: r.color,
    origin: r.origin, brand: r.brand, price: r.price,
    certs: jparse(r.certs, []), desc: r.desc, features: jparse(r.features, []),
    traceCodes: jparse(r.trace_codes, []), journey: jparse(r.journey, []),
  };
}
function getProducts() {
  return db.prepare("SELECT * FROM products ORDER BY id").all().map(rowToProduct);
}
function saveProducts(list) {
  db.exec("BEGIN");
  try {
    db.exec("DELETE FROM products");
    const ins = db.prepare(`INSERT INTO products
      (id,name,category,emoji,color,origin,brand,price,certs,desc,features,trace_codes,journey)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    for (const p of list) {
      ins.run(
        p.id, p.name, p.category, p.emoji, p.color, p.origin, p.brand, p.price,
        jstr(p.certs || []), p.desc, jstr(p.features || []),
        jstr(p.traceCodes || []), jstr(p.journey || [])
      );
    }
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
}
function saveNews(list) {
  db.exec("BEGIN");
  try {
    db.exec("DELETE FROM news");
    const ins = db.prepare(`INSERT INTO news (id,category,date,title,summary,full) VALUES (?,?,?,?,?,?)`);
    for (const n of list) ins.run(n.id, n.category, n.date, n.title, n.summary, n.full);
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
}
function saveKnowledge(list) {
  db.exec("BEGIN");
  try {
    db.exec("DELETE FROM knowledge");
    const ins = db.prepare(`INSERT INTO knowledge (id,category,icon,title,summary,content) VALUES (?,?,?,?,?,?)`);
    for (const k of list) ins.run(k.id, k.category, k.icon, k.title, k.summary, k.content);
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
}
function saveImages(map) {
  db.exec("BEGIN");
  try {
    db.exec("DELETE FROM images");
    const ins = db.prepare(`INSERT INTO images (product_id,urls) VALUES (?,?)`);
    for (const [pid, urls] of Object.entries(map || {})) ins.run(pid, jstr(urls || []));
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
}
function getImages() {
  const map = {};
  for (const r of db.prepare("SELECT * FROM images").all()) map[r.product_id] = jparse(r.urls, []);
  return map;
}
function getNews() {
  return db.prepare("SELECT id,category,date,title,summary,full FROM news ORDER BY date DESC, id DESC").all();
}
function getKnowledge() {
  return db.prepare("SELECT id,category,icon,title,summary,content FROM knowledge ORDER BY id").all();
}

/* ---------- 统计 ---------- */
function getStatsMeta() {
  const out = {};
  for (const r of db.prepare("SELECT key,value FROM stats_meta").all()) out[r.key] = r.value;
  return out;
}
function saveStatsMeta(meta) {
  const upsert = db.prepare(`INSERT INTO stats_meta (key,value) VALUES (?,?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value`);
  for (const [k, v] of Object.entries(meta)) {
    if (v !== null && v !== undefined && !Number.isNaN(Number(v))) upsert.run(k, Number(v));
  }
  // 标记管理员已手动维护产业事实（此后固定使用管理员设定值，不再跟随每日模拟）
  upsert.run("admin_edited", 1);
}
function countTodayScans() {
  return db.prepare(`SELECT COUNT(*) AS c FROM scans WHERE date(scan_time) = date('now','localtime')`).get().c;
}
function getScanTrend(days = 7) {
  const out = [];
  const now = new Date();
  const stmt = db.prepare(`SELECT date(scan_time) AS d, COUNT(*) AS c FROM scans GROUP BY d`);
  const byDate = {};
  for (const r of stmt.all()) byDate[r.d] = r.c;
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    out.push(byDate[key] || 0);
  }
  return out;
}
function getScanSourceDist() {
  const out = {};
  for (const r of db.prepare(`SELECT source, COUNT(*) AS c FROM scans GROUP BY source`).all()) {
    out[r.source || "手动输入"] = r.c;
  }
  return out;
}
function getCertDist() {
  const out = {};
  for (const r of db.prepare("SELECT certs FROM products").all()) {
    for (const c of jparse(r.certs, [])) out[c] = (out[c] || 0) + 1;
  }
  return out;
}
/* ---------- 每日模拟统计 ----------
   统计板块按需求采用模拟数据：同一天内数值稳定，跨天自动变化（种子随机数）。
   真实扫码记录仍会叠加到"今日扫码 / 近 7 日趋势 / 来源分布"上，
   让实际操作可见地影响统计，同时整体保持演示数据的活跃观感。
*/
function seedFromDate(d) {
  const s = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const x = Math.sin(s * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function simulatedDaily() {
  const now = new Date();
  const r = seedFromDate(now);
  const trend = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    trend.push(Math.round(1200 + seedFromDate(d) * 1500));
  }
  return {
    totalProducts: 120 + Math.round(r * 10),
    todayScans: 1800 + Math.round(r * 1600),
    traceBatches: 3200 + Math.round(r * 400),
    certified: 94 + Math.round(r * 5),
    baseCount: 78 + Math.round(r * 12),
    farmerCount: 2100 + Math.round(r * 500),
    passRate: Math.round((99.0 + r * 1.2) * 10) / 10,
    coldChainRate: 90 + Math.round(r * 8),
    scanTrend: trend,
    scanSource: {
      微信扫码: 40 + Math.round(r * 8),
      支付宝扫码: 24 + Math.round(r * 8),
      摄像头扫码: 14 + Math.round(r * 6),
      手动输入: 8 + Math.round(r * 5),
    },
    certDist: {
      绿色食品: 30 + Math.round(r * 10),
      有机认证: 24 + Math.round(r * 8),
      地理标志: 16 + Math.round(r * 6),
      无抗认证: 10 + Math.round(r * 5),
      富硒认证: 6 + Math.round(r * 4),
    },
  };
}

/** 合并两个对象：同 key 数值相加 */
function mergeDist(a, b) {
  const out = Object.assign({}, a);
  for (const [k, v] of Object.entries(b || {})) out[k] = (out[k] || 0) + v;
  return out;
}

/** 统计：每日模拟为基底，叠加真实扫码；产业事实优先取管理员维护值 */
function computeStats() {
  const sim = simulatedDaily();
  const meta = getStatsMeta();
  const adminEdited = meta.admin_edited === 1;
  const facts = {};
  for (const k of ["certified", "baseCount", "farmerCount", "passRate", "coldChainRate"]) {
    facts[k] = adminEdited && k in meta ? meta[k] : sim[k];
  }
  const realTrend = getScanTrend(7);
  return {
    totalProducts: sim.totalProducts,
    todayScans: sim.todayScans + countTodayScans(),
    traceBatches: sim.traceBatches,
    certified: facts.certified,
    baseCount: facts.baseCount,
    farmerCount: facts.farmerCount,
    passRate: facts.passRate,
    coldChainRate: facts.coldChainRate,
    scanTrend: sim.scanTrend.map((v, i) => v + (realTrend[i] || 0)),
    scanSource: mergeDist(sim.scanSource, getScanSourceDist()),
    certDist: mergeDist(sim.certDist, getCertDist()),
  };
}

/* ---------- 扫码 ---------- */
function addScan({ code, name, username, source }) {
  db.prepare(`INSERT INTO scans (code,product_name,username,source) VALUES (?,?,?,?)`)
    .run(code || "", name || "", username || "", source || "手动输入");
}
function getScans(username) {
  if (username) {
    return db.prepare(`SELECT id,code,product_name AS name,username,source,scan_time AS time
      FROM scans WHERE username = ? ORDER BY id DESC LIMIT 200`).all(username);
  }
  return db.prepare(`SELECT id,code,product_name AS name,username,source,scan_time AS time
    FROM scans ORDER BY id DESC LIMIT 200`).all();
}
function clearScans({ username, isAdmin }) {
  if (isAdmin) db.exec("DELETE FROM scans");
  else db.prepare("DELETE FROM scans WHERE username = ?").run(username);
}

/* ---------- 社区 ---------- */
function getPosts() {
  const rows = db.prepare(`SELECT id,username,author,role,content,type,likes,replies,created_at AS time
    FROM posts ORDER BY id DESC LIMIT 300`).all();
  return rows.map((r) => ({
    id: r.id, type: r.type,
    nickname: r.author, role: r.role, time: r.time,
    content: r.content, likes: r.likes || 0,
    replies: jparse(r.replies, []),
  }));
}
function addPost({ username, author, role, content, type }) {
  db.prepare(`INSERT INTO posts (username,author,role,content,type) VALUES (?,?,?,?,?)`)
    .run(username || "", author || "", role || "普通用户", content || "", type || "board");
}
function addLike(id) {
  db.prepare("UPDATE posts SET likes = likes + 1 WHERE id = ?").run(id);
}
function addReply(id, reply) {
  const row = db.prepare("SELECT replies FROM posts WHERE id = ?").get(id);
  if (!row) return false;
  const replies = jparse(row.replies, []);
  replies.push(reply);
  db.prepare("UPDATE posts SET replies = ? WHERE id = ?").run(jstr(replies), id);
  return true;
}

/* ---------- 引导快照（注入 app.html） ---------- */
function getBootstrap() {
  return {
    products: getProducts(),
    news: getNews(),
    knowledge: getKnowledge(),
    stats: computeStats(),
    images: getImages(),
  };
}

seed();

module.exports = {
  // 认证
  findUser, listUsers, createUser, updateRole, resetPassword, deleteUser,
  verifyPassword, createSession, getUserByToken, deleteSession,
  // 数据
  getProducts, saveProducts, saveNews, saveKnowledge, saveImages, getImages,
  getNews, getKnowledge, getStatsMeta, saveStatsMeta, computeStats, resetContent,
  // 扫码 / 社区
  addScan, getScans, clearScans, getPosts, addPost, addLike, addReply,
  // 引导
  getBootstrap,
};
