@echo off
cd /d "%~dp0"
set "PATH=%CD%;%CD%\tools;%PATH%"
echo Development workspace at http://127.0.0.1:47330
node.exe server\index.ts --dev --app
if errorlevel 1 pause
