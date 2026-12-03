@echo off
title Jarvis (dev)
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js is not installed. Get the LTS version from https://nodejs.org, then run this file again.
  echo.
  pause
  exit /b 1
)

rem Give the server two seconds to start before opening the page.
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start chrome http://localhost:47821 || start http://localhost:47821"

node server.js
pause
