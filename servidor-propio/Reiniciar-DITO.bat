@echo off
rem Reinicia DITO: detiene la tarea, cierra cualquier proceso de DITO que haya quedado abierto y la vuelve a iniciar.
rem Ejecutar como administrador (clic derecho > Ejecutar como administrador).
schtasks /End /TN "DITO - Servidor" >nul 2>&1
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*server\server.mjs*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
timeout /t 2 /nobreak >nul
schtasks /Run /TN "DITO - Servidor"
echo DITO reiniciado. Revisa http://localhost:4300/healthz en unos segundos.
pause
