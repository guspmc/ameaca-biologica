@echo off
chcp 65001 >nul
title Ameaça Biológica - Servidor
cd /d "%~dp0"

rem Confere (e, se faltar, instala) o Node.js antes de abrir o servidor.
call "%~dp0verificar-dependencias.bat" iniciar
if errorlevel 1 (
  pause
  exit /b 1
)

echo.
echo  Iniciando o servidor do Laboratorio...
echo  Para encerrar, feche esta janela ou pressione Ctrl+C.

rem O servidor escolhe uma porta livre (3000 ou a proxima) e abre o navegador nela.
set ABRIR_NAVEGADOR=1
node servidor\server.js

echo.
echo  O servidor foi encerrado.
pause
