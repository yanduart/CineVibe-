@echo off
cd /d "%~dp0"
echo Mantenha esta janela aberta enquanto usa o CineVibe.
node --experimental-sqlite servidor.js --abrir
if errorlevel 1 pause
