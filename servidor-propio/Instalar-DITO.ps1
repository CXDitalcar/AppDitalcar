# Instalador de DITO para Windows 11. Ejecutar UNA vez, como administrador:
#   clic derecho en el menú Inicio > Terminal (Administrador) >  powershell -ExecutionPolicy Bypass -File .\servidor-propio\Instalar-DITO.ps1
$ErrorActionPreference = "Stop"
$raiz = Split-Path -Parent $PSScriptRoot
Write-Host "Carpeta de DITO: $raiz"

# 1. Node.js (node:sqlite necesita 22.13 o superior)
$nodeOk = $false
try { $v = [version]((node -v).TrimStart("v")); if ($v -ge [version]"22.13.0") { $nodeOk = $true } } catch {}
if (-not $nodeOk) {
  Write-Host "Instalando Node.js LTS (22.13 o superior)..."
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  Write-Host "Node.js instalado. CIERRA esta ventana, ábrela de nuevo como administrador y vuelve a ejecutar este instalador."
  exit 0
}

# 2. Dependencias de la API
Push-Location "$raiz\api"
npm install --omit=dev
Pop-Location

# 2b. Sitio web (se compila una vez; si ya viene la carpeta dist, se omite)
if (-not (Test-Path "$raiz\dist\index.html")) {
  Push-Location $raiz
  npm install
  npm run build
  Pop-Location
}

# 3. Archivo de configuración
$env1 = "$raiz\api\server\.env"
if (-not (Test-Path $env1)) {
  Copy-Item "$raiz\servidor-propio\.env.ejemplo" $env1
  Write-Host "Se creó $env1 . ÁBRELO con el Bloc de notas, completa los valores y vuelve a ejecutar este instalador."
  exit 0
}

# 4. Carpetas de datos y respaldos
$datos = (Select-String -Path $env1 -Pattern "^DITO_DATA_DIR=(.+)$").Matches.Groups[1].Value.Trim()
$resp  = (Select-String -Path $env1 -Pattern "^DITO_BACKUP_DIR=(.+)$").Matches.Groups[1].Value.Trim()
New-Item -ItemType Directory -Force -Path $datos, $resp | Out-Null

# 5. El PC nunca debe dormirse ni apagarse solo
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
powercfg /change monitor-timeout-ac 15

# 6. Tareas programadas: arrancar DITO al encender y respaldo diario
$accion = New-ScheduledTaskAction -Execute "$raiz\servidor-propio\Iniciar-DITO.bat"
$disp   = New-ScheduledTaskTrigger -AtStartup
$ajustes = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 99 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero)
Register-ScheduledTask -TaskName "DITO - Servidor" -Action $accion -Trigger $disp -Settings $ajustes -User "SYSTEM" -RunLevel Highest -Force | Out-Null
$accionR = New-ScheduledTaskAction -Execute "$raiz\servidor-propio\Respaldar-DITO.bat"
$dispR   = New-ScheduledTaskTrigger -Daily -At "02:00"
Register-ScheduledTask -TaskName "DITO - Respaldo diario" -Action $accionR -Trigger $dispR -Settings $ajustes -User "SYSTEM" -RunLevel Highest -Force | Out-Null
Start-ScheduledTask -TaskName "DITO - Servidor"
Start-Sleep -Seconds 6
try { $r = Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4300/healthz; Write-Host "DITO responde: $($r.Content)" } catch { Write-Host "DITO aún no responde; revisa registro-dito.log" }

# 7. Cloudflare Tunnel (acceso desde internet)
if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) { winget install -e --id Cloudflare.cloudflared --accept-source-agreements --accept-package-agreements }
Write-Host ""
Write-Host "LISTO. Último paso: crear el túnel en Cloudflare (ver GUIA_SERVIDOR_PROPIO.md, paso 5) y ejecutar:  cloudflared service install <TOKEN>"
