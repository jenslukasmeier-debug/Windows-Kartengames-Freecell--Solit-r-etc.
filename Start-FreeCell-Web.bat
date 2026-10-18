@echo off
SET "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
cd /d "%~dp0"
echo Starte FreeCell Dev-Server (http://localhost:5173)...
start http://localhost:5173
call npm run dev

