@echo off
title Paradise Spices - Docker Setup & Launch
echo ========================================================
echo   Paradise Spices (ISOS) - Starting Docker Stack
echo ========================================================
echo.

:: Ensure Docker PATH is available in this session
set "PATH=%PATH%;%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin;C:\Program Files\Docker\Docker\resources\bin"

:: Check if Docker is running
docker info >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [!] Docker daemon is not running.
    echo [*] Attempting to start Docker Desktop...
    start "" "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe"
    echo [*] Waiting for Docker daemon to initialize...
    :WAIT_LOOP
    timeout /t 5 /nobreak >nul
    docker info >nul 2>&1
    if %ERRORLEVEL% NEQ 0 goto WAIT_LOOP
)

echo [*] Docker is running. Building and starting all containers...
docker compose up --build -d

echo.
echo [*] Waiting for backend to finish migrations...
docker compose exec -T backend python manage.py migrate

echo.
echo [*] Checking container status...
docker compose ps

echo.
echo ========================================================
echo   Stack is running!
echo   Frontend  : http://localhost:3000
echo   Backend   : http://localhost:8000/api/
echo   Admin     : http://localhost:8000/admin/
echo.
echo   Demo Login Accounts:
echo     Admin : admin / admin123
echo     Staff : staff / staff123
echo     Order : order / order123
echo.
echo   Useful commands:
echo     docker compose logs -f
echo     docker compose exec backend python manage.py seed_demo
echo     docker compose down
echo ========================================================
pause
