@echo off
cd /d "%~dp0"
:loop
node ai.js
timeout /t 5 /nobreak >nul
goto loop
