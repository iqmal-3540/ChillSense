@echo off
REM Starts the ChillSense alert server (logs to alerts.log). Double-click to run manually.
cd /d "%~dp0"
node server.js >> alerts.log 2>&1
