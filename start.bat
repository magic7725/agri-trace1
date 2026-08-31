@echo off
chcp 65001 >nul
cd /d %~dp0
echo ============================================
echo   启动农品鉴真溯源系统（本地 + SQLite）
echo   首次启动会自动创建数据库 agri.db
echo ============================================
start "" cmd /k "node server.js"
timeout /t 2 >nul 2>&1
start "" "http://localhost:3000/agri-trace1/index.html"
