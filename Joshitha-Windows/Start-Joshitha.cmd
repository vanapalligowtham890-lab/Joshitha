@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js from https://nodejs.org then run again. & pause & exit /b 1)
node serve.cjs
if errorlevel 1 pause
