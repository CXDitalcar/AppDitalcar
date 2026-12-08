@echo off
rem Copia los datos desde Azure. Azure no se modifica; se puede repetir cuantas veces quieras.
cd /d "%~dp0..\api"
if "%AZURE_CONNECTION_STRING%"=="" (
  set /p AZURE_CONNECTION_STRING=Pega la cadena de conexion de la cuenta de Storage de Azure y presiona Enter: 
)
node --disable-warning=ExperimentalWarning server\migrar-desde-azure.mjs %*
pause
