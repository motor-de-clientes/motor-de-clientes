@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo No encuentro Node.js. Instalalo desde https://nodejs.org ^(version 18 o mas nueva^) y vuelve a abrir este archivo.
  pause
  exit /b 1
)
node panel\servidor.mjs
echo.
echo El panel se cerro.
pause
