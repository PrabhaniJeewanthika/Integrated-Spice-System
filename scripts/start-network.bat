@echo off
setlocal enabledelayedexpansion
title SpiceOps — Network Dev Launcher

:: ────────────────────────────────────────────────────────────────────────────
:: Detect the Wi-Fi / LAN IP using PowerShell (prefers DHCP adapter over
:: WSL virtual switches, VPN adapters, etc.).
:: ────────────────────────────────────────────────────────────────────────────
for /f %%A in ('powershell -NoProfile -Command "( Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.PrefixOrigin -eq 'Dhcp' } | Select-Object -First 1 ).IPAddress"') do set "HOST_IP=%%A"

:: Fallback: any non-loopback IPv4 if no DHCP address found
if not defined HOST_IP (
    for /f %%A in ('powershell -NoProfile -Command "( Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -First 1 ).IPAddress"') do set "HOST_IP=%%A"
)

if not defined HOST_IP (
    echo [ERROR] Could not detect local IP. Make sure you are connected to Wi-Fi or LAN.
    pause
    exit /b 1
)

echo.
echo  ============================================================
echo   SpiceOps ^| LAN Development Launcher
echo  ============================================================
echo   Host IP  :  %HOST_IP%
echo.
echo   Frontend  -^>  http://%HOST_IP%:3000
echo   Backend   -^>  http://%HOST_IP%:8000
echo  ============================================================
echo.

:: ────────────────────────────────────────────────────────────────────────────
:: Write .env.local so the React bundle uses the real LAN IP for API calls.
:: Create React App loads .env then .env.local; .local values win.
:: ────────────────────────────────────────────────────────────────────────────
echo Writing frontend\.env.local ...
(
    echo HOST=0.0.0.0
    echo REACT_APP_API_URL=http://%HOST_IP%:8000/api
) > %~dp0..\frontend\.env.local
echo   REACT_APP_API_URL=http://%HOST_IP%:8000/api
echo.

:: ────────────────────────────────────────────────────────────────────────────
:: Start Django backend bound to all interfaces (0.0.0.0:8000).
:: ────────────────────────────────────────────────────────────────────────────
echo Starting Django backend  (port 8000) ...
start "Backend  [%HOST_IP%:8000]" cmd /k "cd /d %~dp0..\backend && venv\Scripts\activate && python manage.py runserver 0.0.0.0:8000"

timeout /t 3 /nobreak >nul

:: ────────────────────────────────────────────────────────────────────────────
:: Start React frontend bound to all interfaces (HOST=0.0.0.0 via .env.local).
:: ────────────────────────────────────────────────────────────────────────────
echo Starting React frontend  (port 3000) ...
start "Frontend [%HOST_IP%:3000]" cmd /k "cd /d %~dp0..\frontend && npm start"

echo.
echo  ============================================================
echo   Servers are starting in separate windows.
echo.
echo   Open on THIS PC        :  http://localhost:3000
echo   Open on PHONE / TABLET :  http://%HOST_IP%:3000
echo.
echo   Both devices must be on the same Wi-Fi network.
echo  ============================================================
echo.
echo   First time? Run this once in an ADMIN PowerShell to allow
echo   inbound connections on ports 3000 and 8000:
echo.
echo     netsh advfirewall firewall add rule name="SpiceOps Dev" protocol=TCP dir=in localport=3000,8000 action=allow
echo.
pause
