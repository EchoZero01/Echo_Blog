@echo off
chcp 65001 >nul
title 导入旧站备份
cd /d "%~dp0"

echo ============================================
echo   澪音 · 旧站备份导入
echo ============================================
echo.
echo 1. 打开旧站，点左栏「备份全部」，下载 澪音全量备份-*.zip
echo 2. 右键解压到一个文件夹
echo 3. 把解压后的文件夹拖到本窗口，按回车
echo.
set "SRC="
set /p SRC=备份文件夹路径：
if "%SRC%"=="" (
  echo [错误] 没有输入路径。
  pause
  exit /b 1
)

rem 去掉拖拽时可能带上的引号
set SRC=%SRC:"=%

if not exist "%SRC%\notes.json" (
  echo.
  echo [错误] 这个文件夹里没有 notes.json：%SRC%
  echo        请确认解压的是「澪音全量备份-*.zip」，并且拖的是解压后的那一层。
  pause
  exit /b 1
)

echo.
echo 是否覆盖已经存在的同名文章？(y/N，默认不覆盖，只导入新的)
set "OVR="
set /p OVR=输入 y 覆盖：
set "OVRFLAG="
if /i "%OVR%"=="y" set "OVRFLAG=--overwrite"

echo.
echo 开始导入……
node scripts\import-backup.mjs "%SRC%" %OVRFLAG%
if errorlevel 1 (
  echo.
  echo [失败] 请把上面的报错发给 AI 排查。
  pause
  exit /b 1
)

echo.
echo 导入完成。接下来：
echo   - 想先看效果：双击「本地预览.bat」或运行 node_modules\.bin\astro.cmd dev
echo   - 直接上线：双击「启动博客后台.bat」，去「发布上线」提交
echo.
pause
