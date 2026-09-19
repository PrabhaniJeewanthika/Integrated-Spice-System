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
echo   SpiceOps ^| Docker LAN Launcher
echo  ============================================================
echo   Host IP  :  %HOST_IP%
echo.
echo   Frontend  -^>  http://%HOST_IP%:3000
echo   Backend   -^>  http://%HOST_IP%:8000/api
echo  ============================================================
echo.

:: ────────────────────────────────────────────────────────────────────────────
:: Write .env.local so the React bundle uses the real LAN IP for API calls.
:: ────────────────────────────────────────────────────────────────────────────
echo Configuring frontend environment for LAN access...
(
    echo HOST=0.0.0.0
    echo REACT_APP_API_URL=http://%HOST_IP%:8000/api
) > "%~dp0..\frontend\.env.local"
echo   REACT_APP_API_URL=http://%HOST_IP%:8000/api
echo.

:: ────────────────────────────────────────────────────────────────────────────
:: Start full stack using Docker Compose
:: ────────────────────────────────────────────────────────────────────────────
echo Starting full stack via Docker Compose...
cd /d "%~dp0.."

:: Start Docker Compose in a new window so you can see logs clearly
start "SpiceOps Docker Logs" cmd /k "docker-compose up --build"

echo.
echo  ============================================================
echo   Docker Compose is starting the containers in a new window.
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
