@echo off
rem Starts the Buby Solidale API (port 8000) and the Angular site (port 4200) in two windows.
set "PY=python"
if exist "%~dp0backend\.venv\Scripts\python.exe" set "PY=%~dp0backend\.venv\Scripts\python.exe"
start "Buby API" /D "%~dp0backend" cmd /k "set SOLID7_DEMO=1&& "%PY%" -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"
start "Buby Web" /D "%~dp0frontend" cmd /k npm start
echo Waiting for the site to compile...
timeout /t 20 /nobreak >nul
start "" http://localhost:4200
