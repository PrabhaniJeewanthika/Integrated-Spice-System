@echo off
title Paradise Spices - Stop Docker Stack
set "PATH=%PATH%;%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin;C:\Program Files\Docker\Docker\resources\bin"
echo Stopping Paradise Spices containers...
docker compose down
echo All containers stopped.
pause
