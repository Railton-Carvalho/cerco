@echo off
title CERCO - entrar no jogo de um amigo
echo.
echo  Digite o endereco que aparece na janela preta de quem hospeda
echo  (exemplo: 26.12.34.56:3000)
echo.
set /p ENDERECO=  Endereco: 
if "%ENDERECO%"=="" goto fim
set URL=http://%ENDERECO%
set PERFIL=%LOCALAPPDATA%\CERCO-navegador
set EXE=%ProgramFiles%\Google\Chrome\Application\chrome.exe
if not exist "%EXE%" set EXE=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe
if not exist "%EXE%" set EXE=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe
if not exist "%EXE%" set EXE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe
if not exist "%EXE%" set EXE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe
if not exist "%EXE%" ( start "" %URL% & goto fim )
start "" "%EXE%" --user-data-dir="%PERFIL%" --disable-frame-rate-limit --disable-gpu-vsync --ignore-gpu-blocklist --start-maximized --app=%URL%
:fim
