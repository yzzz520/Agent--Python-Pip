@echo off
setlocal EnableExtensions
set "ROOT=%~dp0"
set "ROOT=%ROOT:~0,-1%"
set "PY=D:\miniconda3\envs\agent_test\python.exe"
set "BACKEND_URL=http://127.0.0.1:8000"
set "FRONTEND_URL=http://127.0.0.1:5173"

title PipAttr Launcher

if not exist "%PY%" (
  echo [ERROR] Python not found: %PY%
  echo Please update the PY path in start_pipattr.cmd.
  pause
  exit /b 1
)

if not exist "%ROOT%\frontend\package.json" (
  echo [ERROR] frontend/package.json not found.
  echo Please run this script from the project root.
  pause
  exit /b 1
)

echo [1/4] Checking backend dependencies...
"%PY%" -c "import fastapi, sqlalchemy, uvicorn" >nul 2>&1
if errorlevel 1 (
  echo Installing backend dependencies...
  "%PY%" -m pip install -r "%ROOT%\backend\requirements.txt"
  if errorlevel 1 goto :fail
)

echo [2/4] Checking frontend dependencies...
if not exist "%ROOT%\frontend\node_modules" (
  echo Installing frontend dependencies...
  pushd "%ROOT%\frontend"
  call npm install
  if errorlevel 1 (
    popd
    goto :fail
  )
  popd
)

echo [3/4] Starting backend and frontend...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root='%ROOT%'; $py='%PY%'; if (-not (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue)) { Start-Process -FilePath $py -ArgumentList '-m','uvicorn','backend.main:app','--host','127.0.0.1','--port','8000' -WorkingDirectory $root -WindowStyle Minimized }"
if errorlevel 1 goto :fail

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root='%ROOT%'; if (-not (Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue)) { Start-Process -FilePath 'cmd.exe' -ArgumentList '/k','npm run dev -- --host 127.0.0.1' -WorkingDirectory (Join-Path $root 'frontend') -WindowStyle Minimized }"
if errorlevel 1 goto :fail

echo [4/4] Waiting for services...
set /a tries=0
:wait_backend
powershell -NoProfile -Command "try { $r=Invoke-WebRequest -UseBasicParsing '%BACKEND_URL%/healthz' -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; exit 1" >nul 2>&1
if not errorlevel 1 goto backend_ok
set /a tries+=1
if %tries% geq 60 goto :timeout
ping -n 2 127.0.0.1 >nul
goto wait_backend

:backend_ok
set /a tries=0
:wait_frontend
powershell -NoProfile -Command "try { $r=Invoke-WebRequest -UseBasicParsing '%FRONTEND_URL%' -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; exit 1" >nul 2>&1
if not errorlevel 1 goto frontend_ok
set /a tries+=1
if %tries% geq 60 goto :timeout
ping -n 2 127.0.0.1 >nul
goto wait_frontend

:frontend_ok
echo.
echo ============================================
echo  PipAttr is ready
echo  Frontend: %FRONTEND_URL%
echo  API docs: %BACKEND_URL%/docs
echo ============================================
start "" "%FRONTEND_URL%"
ping -n 3 127.0.0.1 >nul
exit /b 0

:timeout
echo.
echo [ERROR] Services did not become ready in 60 seconds.
echo Check the minimized backend/frontend windows for details.
pause
exit /b 1

:fail
echo.
echo [ERROR] Startup failed.
pause
exit /b 1
