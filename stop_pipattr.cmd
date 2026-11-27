@echo off
setlocal
title PipAttr Stop

echo Stopping local PipAttr services on ports 8000 and 5173...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ports=8000,5173; Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $ports -contains $_.LocalPort } | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }"

echo Done.
ping -n 3 127.0.0.1 >nul
exit /b 0
