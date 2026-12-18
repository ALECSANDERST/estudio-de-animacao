@echo off
title Estudio de animacao
cd /d "%~dp0"
if not exist "app\web\dist\index.html" call npm --prefix app run build
start "" /min cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:4173"
echo.
echo   O estudio esta ligado. Deixe esta janela aberta enquanto usa.
echo   Para desligar, feche esta janela.
echo.
node app\server\index.mjs
pause
