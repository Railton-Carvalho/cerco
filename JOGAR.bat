@echo off
cd /d "%~dp0"
title CERCO - servidor (deixe esta janela aberta enquanto jogam)
where node >nul 2>nul
if errorlevel 1 goto semnode
node server.js --abrir
echo.
echo  O servidor fechou.
pause
exit /b

:semnode
echo.
echo  Nao achei o Node.js neste computador.
echo  Instale em https://nodejs.org (versao LTS) e abra este arquivo de novo.
echo.
pause
