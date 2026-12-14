@echo off
node "%~dp0tools\cli.mjs" %*
exit /b %errorlevel%
