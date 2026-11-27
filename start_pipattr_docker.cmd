@echo off
setlocal
title PipAttr Docker Launcher
set "ROOT=%~dp0"
set "ROOT=%ROOT:~0,-1%"

where wsl >nul 2>&1
if errorlevel 1 (
  echo [ERROR] WSL not found in PATH.
  pause
  exit /b 1
)

for /f "delims=" %%p in ('wsl wslpath -a "%ROOT%"') do set "WSL_PATH=%%p"
if not defined WSL_PATH (
  echo [ERROR] Could not convert the project path for WSL.
  pause
  exit /b 1
)

echo Starting Docker Compose inside WSL...
wsl bash -lc "cd '%WSL_PATH%' && docker compose up -d --build"
if errorlevel 1 (
  echo [ERROR] Docker Compose failed. Check WSL/Docker and the path in this script.
  pause
  exit /b 1
)

echo Waiting for web service...
ping -n 7 127.0.0.1 >nul
start "" "http://127.0.0.1:5173"
echo Frontend: http://127.0.0.1:5173
echo API docs: http://127.0.0.1:8000/docs
ping -n 4 127.0.0.1 >nul
exit /b 0
