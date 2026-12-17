@echo off
cd /d "%~dp0"
set "PATH=%CD%;%CD%\tools;%PATH%"
call npm.cmd run check
pause
