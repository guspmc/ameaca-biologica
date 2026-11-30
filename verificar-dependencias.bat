@echo off
chcp 65001 >nul
rem Confere se este computador pode ser o servidor do Laboratorio (so precisa do Node.js 18 ou mais novo).
rem Se faltar, oferece instalar sozinho (winget, do proprio Windows) ou abre a pagina de download.
rem Pode ser aberto sozinho ou chamado pelo iniciar.bat. Retorna 0 = tudo certo, 1 = falta Node.js.

set "NODE_OK="
call :testar
if defined NODE_OK goto :pronto

rem Pode ter sido instalado e o terminal ainda nao enxergar: tenta a pasta padrao.
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
call :testar
if defined NODE_OK goto :pronto

echo.
echo  ==== Falta o Node.js neste computador ====
echo  O Laboratorio usa o Node.js (gratuito) para funcionar como servidor.
echo.
where winget >nul 2>nul
if errorlevel 1 goto :manual

choice /c SN /m " Baixar e instalar o Node.js agora (Windows pede sua permissao)"
if errorlevel 2 goto :manual
echo.
echo  Instalando o Node.js (versao LTS). Aguarde, pode levar alguns minutos...
winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
call :testar
if defined NODE_OK (
  echo.
  echo  Node.js instalado com sucesso.
  goto :pronto
)
echo.
echo  Nao foi possivel concluir a instalacao automatica.
goto :manual

:manual
echo.
echo  Instale a versao LTS pelo site oficial e depois abra este arquivo de novo:
echo      https://nodejs.org
choice /c SN /m " Abrir o site de download agora"
if not errorlevel 2 start "" "https://nodejs.org/pt/download"
echo.
echo  Quando terminar a instalacao, FECHE esta janela e abra o iniciar.bat novamente.
if "%~1"=="" pause
exit /b 1

:pronto
for /f "delims=" %%v in ('node --version') do echo  Node.js %%v encontrado. Tudo certo para ser o servidor.
if "%~1"=="" pause
exit /b 0

:testar
set "NODE_OK="
set "NODE_VER="
where node >nul 2>nul
if errorlevel 1 exit /b
for /f "tokens=1 delims=." %%m in ('node --version 2^>nul') do set "NODE_VER=%%m"
if not defined NODE_VER exit /b
set "NODE_VER=%NODE_VER:v=%"
if %NODE_VER% GEQ 18 set "NODE_OK=1"
if not defined NODE_OK echo  O Node.js instalado e muito antigo (v%NODE_VER%); e preciso a versao 18 ou mais nova.
exit /b
