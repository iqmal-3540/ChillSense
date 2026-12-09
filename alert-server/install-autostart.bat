@echo off
REM Makes the alert server start automatically (minimized) every time you log in to Windows.
set "TARGET=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\ChillSense-Alerts.bat"
> "%TARGET%" echo @echo off
>> "%TARGET%" echo start "" /min "%~dp0start-alerts.bat"
echo Auto-start installed. The alert server will start when you log in.
echo To remove it, run remove-autostart.bat
pause
