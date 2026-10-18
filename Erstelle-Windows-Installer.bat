@echo off
SET "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
cd /d "%~dp0"
echo =====================================================================
echo Erstelle Windows-Installationsprogramm (Setup.exe) im Ordner release/
echo =====================================================================
call npm run installer
echo.
echo Fertig! Die Setup-Datei liegt im Ordner "release\".
pause

