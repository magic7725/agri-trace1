# 部署到 Render（云端 · 功能完全一致）

> 本仓库自带后端（Node.js + Express + SQLite）。把它部署到云平台后，
> **所有人访问同一个网址**，登录 / 扫码 / 数据统计 / 后台编辑 / 社区发帖
> 全部真实写入云端数据库——不再依赖各自浏览器，GitHub 与云端功能完全一致。

## 一、准备好部署文件

本次已新增 / 修改：

| 文件 | 作用 |
|---|---|
| `render.yaml` | Render 部署蓝图（节点版本、启动命令、端口、健康检查） |
| `.node-version` | 锁定 Node 24（`node:sqlite` 需要 ≥ 22.5） |
| `package.json` | 增加 `engines.node >= 22.5` |
| `db.js` | 数据库路径支持环境变量 `DB_PATH`（配合持久化磁盘） |

## 二、一键部署（约 5 分钟）

1. 把上面这些改动 **git push** 到 GitHub（仓库 `magic7725/agri-trace1`）。
2. 注册 / 登录 **Render**：<https://dashboard.render.com>（GitHub 账号一键登录即可）。
3. 点右上角 **New** → **Blueprint**。
4. 选择仓库 `magic7725/agri-trace1`，点 **Connect**。
5. 页面会读取 `render.yaml`，显示将创建的 Web Service，点 **Apply**。
6. 等待部署完成（首次约 2–4 分钟，看到 "Live" 即可）。

## 三、访问地址

```
https://agri-trace1.onrender.com/agri-trace1/index.html
```

演示账号：`admin / 123456`（管理员）、`user / 123456`（普通用户）。

## 四、持久化（重要）

- **免费套餐（free）**：没有持久化磁盘。服务重启或重新部署后，数据库会
  **重置为首次部署的种子数据**（你改的数据会丢）。适合演示 / 体验。
- **想要数据永久保留**：在 Render 后台把该服务的 Plan 升级到 **Starter**
  （约 $7/月），然后在 `render.yaml` 里**取消 disk 段和 DB_PATH 的注释**、
  把 `plan` 改为 `starter`，重新 Apply 一次即可。之后重新部署数据也不丢。

> 免费实例闲置约 15 分钟后会休眠，再次访问需等几十秒自动唤醒（属正常现象）。

## 五、日常更新

`render.yaml` 已关闭 `autoDeploy`，避免每次 push 都重置免费实例的数据：

- **只想看效果**：在 Render 后台对应服务点 **Manual Deploy → Deploy**。
- **想让每次 push 自动上线**：把 `autoDeploy` 改回 `true`（建议在有持久化磁盘后再开启）。

## 六、放弃 GitHub Pages 老地址

部署完成后，把对外地址换成上面的 `onrender.com` 即可，GitHub Pages
（`magic7725.github.io/agri-trace1`）可以继续留着做静态展示，也可以不维护。

## 七、常见问题

- **首次打开慢 / 白屏几秒**：免费实例休眠后冷启动，刷新一下即可。
- **登录失败**：确认访问的是 `onrender.com` 域名，且账号用 `admin / 123456`。
- **改完数据又没了**：免费套餐无磁盘，数据只在实例存活期间有效；
  升级 Starter + 挂载磁盘后解决。
- **换平台（Railway / Fly.io / Koyeb 等）**：都是标准 Node 服务，
  用 `npm install && npm start`，设 `PORT` 与 `DB_PATH` 即可，逻辑相同。
