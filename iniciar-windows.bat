@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
 echo Instale Python 3 e consulte README.md.
 pause
 exit /b 1
)
echo Monkey Gestao - acesse http://127.0.0.1:8000 e mantenha esta janela aberta.
start "" "http://127.0.0.1:8000"
py -m http.server 8000 --bind 127.0.0.1
pause
