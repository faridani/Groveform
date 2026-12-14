@echo off
cd /d "%~dp0"
title Groveform
if not exist "dist\groveform.js" (
  call npm run build
  if errorlevel 1 goto failed
)
node tools\server.mjs --open
if not errorlevel 1 exit /b
:failed
echo Groveform could not start. See the message above.
pause
