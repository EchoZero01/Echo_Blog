@echo off
chcp 65001 >nul
title 本地预览
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 没有找到 Node.js，请先安装 Node 20 或更高版本：https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo 首次运行，正在安装依赖，可能需要几分钟……
  call npx --yes pnpm@9.14.4 install --ignore-scripts
  if errorlevel 1 (
    echo [错误] 依赖安装失败，请把上面的报错发给 AI。
    pause
    exit /b 1
  )
)

echo.
echo 正在启动本地预览 http://localhost:4321 ，改文件会自动刷新。
echo 关掉这个窗口就停止。
echo.
start "" /b cmd /c "timeout /t 6 >nul & start "" http://localhost:4321/"
node_modules\.bin\astro.cmd dev --port 4321
pause
