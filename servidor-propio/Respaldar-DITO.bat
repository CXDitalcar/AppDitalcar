@echo off
cd /d "%~dp0..\api"
node --disable-warning=ExperimentalWarning server\respaldo.mjs >> "%~dp0..\registro-respaldo.log" 2>&1
