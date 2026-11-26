@echo off
setlocal EnableExtensions
cd /d "%~dp0"
if errorlevel 1 goto falha
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js 22.12 ou superior e abra este arquivo novamente.
  goto falha
)
call node -e "const [major, minor] = process.versions.node.split('.').map(Number); process.exit(major > 22 || (major === 22 && minor >= 12) ? 0 : 1)"
if errorlevel 1 (
  echo A versao instalada do Node.js deve ser 22.12 ou superior.
  goto falha
)
where npm >nul 2>nul
if errorlevel 1 (
  echo O npm nao foi encontrado. Reinstale o Node.js com o npm.
  goto falha
)
if not exist node_modules (
  call npm ci
  if errorlevel 1 goto falha
)
call npm run setup
if errorlevel 1 goto falha
echo Abra http://127.0.0.1:5173 no navegador.
echo As contas de demonstracao ficam nas variaveis ADMIN_ e DEMO_ do .env local.
call npm run dev
if errorlevel 1 goto falha
pause
exit /b 0
:falha
echo Nao foi possivel iniciar. Confira a mensagem acima.
pause
exit /b 1
