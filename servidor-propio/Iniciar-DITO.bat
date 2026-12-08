@echo off
rem Arranca DITO (sitio + API). Lo ejecuta el Programador de tareas al encender el PC.
cd /d "%~dp0..\api"
set "LOG=%~dp0..\registro-dito.log"
:loop
rem Si el registro supera 10 MB se guarda como .old (se conserva solo el anterior).
if exist "%LOG%" for %%A in ("%LOG%") do if %%~zA GTR 10485760 move /y "%LOG%" "%LOG%.old" >nul
node --disable-warning=ExperimentalWarning server\server.mjs >> "%LOG%" 2>&1
echo [%date% %time%] DITO se detuvo, reiniciando en 5 s... >> "%LOG%"
timeout /t 5 /nobreak >nul
goto loop
