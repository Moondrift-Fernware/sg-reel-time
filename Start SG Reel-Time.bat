@echo off
cd /d "%~dp0app"
start "" http://localhost:4180
node server.js
pause
