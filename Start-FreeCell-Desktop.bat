@echo off
SET "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
cd /d "%~dp0"
echo Starte FreeCell - Windows 11 Edition (Desktop App)...
call npm run electron:start

