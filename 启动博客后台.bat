@echo off
chcp 65001 >nul
title 澪音博客管家
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 没有找到 Node.js，请先安装 Node 20 或更高版本：https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo 首次运行，正在安装依赖，可能需要几分钟……
  call pnpm install
  if errorlevel 1 call npx --yes pnpm@9.14.4 install
)

echo.
echo 正在启动本地后台，稍后会自动打开浏览器……
start "" /b cmd /c "timeout /t 2 >nul & start "" http://127.0.0.1:4173"
node admin\server.mjs
pause
