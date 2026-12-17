@echo off
cd /d "%~dp0"
start "DevDock Web preview" /min "%~dp0node.exe" server/web/start.ts --preview
for /l %%i in (1,1,30) do (
 curl.exe -fs http://127.0.0.1:47400/api/session >nul && goto ready
 timeout /t 1 /nobreak >nul
)
echo Web service did not start.
pause
exit /b 1
:ready
start "" "http://127.0.0.1:47400"
