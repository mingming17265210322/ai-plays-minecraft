@echo off
title Minecraft AI
cd /d "%~dp0server"
start "MC Server" java -Xms1G -Xmx2G -jar server.jar nogui
timeout /t 20 /nobreak >nul
start "AI Player" /min cmd /c "%~dp0bot\run.bat"
echo.
echo Started. Connect to 127.0.0.1 in Minecraft 1.20.1
timeout /t 6 /nobreak >nul
