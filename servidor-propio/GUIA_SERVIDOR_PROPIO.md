# DITO en un servidor propio (NUC de la oficina, Windows 11)

Esta guía saca a DITO (DitalApp) de Azure y lo deja corriendo en el NUC de la oficina, que pasa a ser la "madre" de las plataformas de gestión. Azure **no se toca** hasta que tú decidas apagarlo: se migra en paralelo.

## Qué incluye el paquete

- `api/server/` : el servidor (sitio + API en un solo programa), la copia desde Azure y el respaldo.
- `servidor-propio/` : instalador, archivos de arranque (`Iniciar`, `Reiniciar`, `Respaldar`, `Migrar`) y esta guía.
- `plataformas/` : plataformas que viven en el NUC dentro de DitalApp (`/apps/...`): Guías de llamada BDC y Dashboard BDC.
- `dist/` : el sitio ya compilado.
- Los datos quedan en **un archivo** (`dito.sqlite`) más una carpeta de archivos (fotos de ruta, adjuntos, planillas). Nada más.

## 1. Preparar el PC

1. PC dedicado a DITO (que nadie más lo use), con cable de red, no WiFi.
2. **UPS** (respaldo de batería) si es posible: evita que un corte de luz dañe los datos.
3. Activar **BitLocker** (Configuración > Privacidad y seguridad > Cifrado de dispositivo). Ahí quedarán datos de clientes.
4. Windows Update: configurar "horas activas" para que no reinicie en horario de trabajo.
5. Usuario con contraseña y sin acceso para otras personas.

## 2. Copiar el paquete

Descomprime el zip en `C:\DITO\app` (debe quedar `C:\DITO\app\api`, `C:\DITO\app\servidor-propio`, etc.).

## 3. Configuración

1. Entra a Azure: tu Static Web App > **Configuración > Variables de entorno**. Anota los valores (GRAPH_*, SHAREPOINT_*, AUTH_*, etc.).
2. Copia `servidor-propio\.env.ejemplo` a `api\server\.env` y rellénalo con esos mismos valores. En `APP_PUBLIC_URL` pon la dirección final (ej. `https://dito.ditalcar.cl`).
3. El archivo `.env` contiene claves: **no lo subas a GitHub** ni lo envíes por correo.

## 4. Instalar

Abre **Terminal (Administrador)** y ejecuta:

```
cd C:\DITO\app
powershell -ExecutionPolicy Bypass -File .\servidor-propio\Instalar-DITO.ps1
```

- Si Node.js no está, lo instala y te pide cerrar la ventana y repetir el comando.
- Si no hay `.env`, lo crea y te pide completarlo y repetir.
- Al final deja dos tareas automáticas: **DITO - Servidor** (arranca al encender el PC y se reinicia solo si falla) y **DITO - Respaldo diario** (02:00). También evita que el PC se duerma.
- Prueba local: abre `http://localhost:4300` en el PC.

## 5. Acceso desde internet (Cloudflare Tunnel, gratis)

El PC **no abre puertos** ni expone su IP: el túnel sale desde el PC hacia Cloudflare y entrega HTTPS.

1. Crea una cuenta gratuita en cloudflare.com.
2. Necesitas un dominio administrado en Cloudflare. Opciones:
   - **TI mueve el DNS de ditalcar.cl a Cloudflare** (cambio de nameservers; afecta correo y web, lo decide TI), o
   - registrar un dominio propio barato solo para DITO (ej. `dito-ditalcar.cl`, unos pocos dólares al año) y agregarlo a Cloudflare.
3. En Cloudflare: **Zero Trust > Networks > Tunnels > Create a tunnel > Cloudflared**. Ponle nombre "DITO".
4. Copia el **token** que muestra, y en el PC (Terminal Administrador): `cloudflared service install <TOKEN>`.
5. En la pestaña **Public Hostname** del túnel: dominio `dito.<tu-dominio>`, servicio **HTTP**, URL `localhost:4300`.
6. Si usas las interfaces separadas (Showroom, Academia, Contabilidad), agrega un hostname por cada una apuntando al mismo `localhost:4300`.

## 6. Copiar los datos desde Azure

1. En Azure: tu cuenta de **Storage** > Seguridad y redes > **Claves de acceso** > copia la **Cadena de conexión**.
2. En el PC ejecuta `servidor-propio\Migrar-desde-Azure.bat` y pega la cadena.
3. El programa copia todas las tablas y archivos y los **compara uno a uno**. Debe terminar con: *"Todo coincide"*. Si muestra PROBLEMAS, no sigas y envíame el texto.
4. Solo **lee** de Azure; no modifica nada. Se puede repetir cuantas veces quieras (también con `--verificar` para solo comparar).

## 7. Prueba en paralelo y corte

1. Con Azure aún en uso, entra al nuevo DITO y revisa: login, Inicio, Solicitudes (con un adjunto), Ruta/Auditoría (con foto), Seguimiento, Ventas, Contabilidad, Gestión y el botón de respaldo.
2. Mientras tanto, lo que se registre en Azure **no pasa solo** al nuevo servidor. Por eso, el día del corte:
   1. Avisa a los usuarios que durante un rato no usen DITO.
   2. Detén DITO (Programador de tareas > "DITO - Servidor" > Finalizar) y ejecuta `Migrar-desde-Azure.bat --limpio`: borra lo creado durante las pruebas y copia todo desde Azure otra vez. Luego vuelve a iniciar la tarea.
   3. Verifica "Todo coincide" y comunica la nueva dirección.
   4. Actualiza el repo `gestion-showroom`: su `index.html` hoy redirige a Azure (`yellow-mud-0e8164e10...azurestaticapps.net/showroom`); cámbialo a `https://<nueva dirección>/showroom`.
   5. En `.env` pon `APP_PUBLIC_URL` con la nueva dirección (la usan los correos de activación).
3. Deja Azure sin tocar al menos 2 semanas como plan B. Después puedes apagarlo.

## 8. Respaldo y restauración

- Cada noche se crea una carpeta `DITO_AAAA-MM-DDThh-mm-ss` en `C:\DITO\respaldos` con la base y los archivos. Se guardan 30 días.
- **Importante:** con un solo PC, el respaldo en el mismo disco no protege de un fallo del disco. Define `DITO_BACKUP_EXTRA_DIR` apuntando a una carpeta sincronizada con OneDrive/SharePoint, o a un disco externo.
- Restaurar: detén la tarea "DITO - Servidor", reemplaza `datos\dito.sqlite` por el del respaldo, descomprime `archivos.tar.gz` dentro de `datos\`, y vuelve a iniciar la tarea.
- Además sigue disponible el respaldo en Excel dentro de la app (Administración de DITO).

## 9. Día a día

- Estado: `http://localhost:4300/healthz` responde `ok`.
- Registros: `C:\DITO\app\registro-dito.log` y `registro-respaldo.log`.
- Reiniciar: clic derecho en `servidor-propio\Reiniciar-DITO.bat` > Ejecutar como administrador (cierra también un DITO que haya quedado abierto).
- El registro `registro-dito.log` se renueva solo al pasar 10 MB (queda el anterior como `.log.old`).
- Actualizar la app: reemplaza `dist\` y `api\src\` con la versión nueva (conserva `api\server\.env` y la carpeta `datos`) y reinicia la tarea.

## 10. Plataformas de gestión desde DitalApp

- **Dentro del NUC** (`/apps/<nombre>/`): Guías de llamada BDC y Dashboard BDC. Solo abren con sesión de DitalApp y si la persona cumple el acceso de su tarjeta. Las Guías se guardan en la base del NUC: una sola versión para todo el equipo (editan Experiencia, PM y los correos de `PLATAFORMAS_EDITORES`).
- Datos que actualiza un proceso (por ejemplo, los JSON del dashboard generados desde la SQL madre de la NUC): déjalos en `datos\plataformas\<nombre>\` (ej. `datos\plataformas\bdc-dashboard\data\latest.json`); tienen prioridad sobre los del código y no se pierden al actualizar la app.
- **Externas** (Call center BDC, Seguimiento Comercial): siguen en su lugar y con su propio login; DitalApp solo muestra el botón. El enlace del Call center se ingresa en Gestión › Datos › Accesos del inicio (sin enlace, la tarjeta no aparece).
- **Quién ve qué**: Gestión › Datos › Accesos del inicio. En cada tarjeta marca grupos de perfiles (incluido "Call center") y/o escribe correos de personas. Sin marcar = regla por defecto. Ocultar un botón no protege el otro sistema: su login sigue siendo su protección.
- Las tarjetas de `/apps/` solo aparecen cuando DitalApp corre en el NUC (en Azure no existen).

## 11. Qué cambia respecto de Azure y límites a conocer

- Si el PC se apaga o pierde internet, DITO no está disponible para nadie.
- Todo el equipo de la oficina depende de ese PC: manténlo actualizado y sin uso personal.
- El servidor necesita Node 22.13 o superior (el instalador lo revisa) y usa el SQLite incluido en Node, que Node aún marca como "experimental"; funciona bien para este volumen, pero conviene mantener los respaldos.
- Los campos de fecha que Azure devolvía como fecha se guardan como texto ISO (`2026-01-01T00:00:00.000Z`); la app ya trabaja así.
- El instalador y los `.bat` están probados en lógica, pero **no se ejecutaron en un Windows real**: si algún paso falla, envíame el mensaje exacto.
