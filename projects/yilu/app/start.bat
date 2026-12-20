@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo   聊天陪伴 · 一键启动
echo.
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo   [错误] 未找到 Node.js，请先安装 Node.js 18 或更高版本。
  echo   下载地址：https://nodejs.org
  pause
  exit /b 1
)
node start.mjs
pause
