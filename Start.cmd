@echo off
cd /d "%~dp0"
set "PATH=%CD%;%CD%\tools;%PATH%"
if not exist "node_modules\zod\package.json" call npm.cmd ci --ignore-scripts
if errorlevel 1 goto failed
if not exist "dist\assets\app.js" call npm.cmd run build
if errorlevel 1 goto failed
start "DevDock server" /min node.exe server\index.ts --app
exit /b
:failed
echo DevDock could not start. Check the errors above.
pause
