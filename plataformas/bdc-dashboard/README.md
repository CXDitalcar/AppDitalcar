# Dashboard del embudo BDC · DITALCAR

Dos vistas, una sola página:

- **Embudo**: el estado actual de los leads, de "recibidos" a "venta", con los 6 indicadores del plan BDC y su semáforo contra la meta.
- **Evolutivo**: la historia semana a semana de esos mismos indicadores, con gráficos, tabla y comparación piloto vs control.

Los dos comparten los filtros: grupo, local, marca, importador y tipo de auto. El embudo suma un filtro de período.

HTML + CSS + JavaScript puro. **No hay que instalar ni compilar nada**, ni depende de CDNs: se publica tal cual en GitHub Pages.

> Hoy el dashboard muestra **datos de ejemplo** (hay un banner arriba que lo avisa). Falta conectar los datos reales: ver "Conectar los datos".

---

## 1. Verlo en tu computador

1. Abre la carpeta en **VS Code**.
2. Instala la extensión **Live Server** (VS Code te la sugiere al abrir el proyecto).
3. Clic derecho en `index.html` → **Open with Live Server**.

> No abras `index.html` con doble clic: el navegador bloquea la lectura de los JSON desde el disco y verás un mensaje de error. Con Live Server funciona.

Alternativa sin VS Code: `python3 -m http.server 8000` dentro de la carpeta y abre `http://localhost:8000`.

## 2. Qué hay en cada carpeta

```
index.html            Estructura de la página (pestañas y filtros)
css/styles.css        Marca DITALCAR: colores, tipografías, semáforo
js/config.js          ⭐ Metas, umbrales, refresco y nombres. Lo primero que se ajusta.
js/utils.js           Formato es-CL, cálculo de indicadores, reglas del semáforo
js/data.js            Lectura de los JSON, filtros y períodos
js/funnel.js          Pestaña Embudo
js/evolutivo.js       Pestaña Evolutivo (gráficos SVG propios)
js/app.js             Pestañas, filtros y refresco automático
data/                 Los 3 JSON (ver DATA_CONTRACT.md)
tools/                Scripts de apoyo (Python 3, sin dependencias)
assets/               Logo, isotipo y fuentes Montserrat / Inter
```

## 3. Publicarlo en GitHub Pages

Es un repo aparte; el sitio actual lo enlaza.

1. Crea el repo en GitHub y sube todo el contenido de esta carpeta a la rama `main`.
2. **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`** → Save.
3. En 1–2 minutos queda en `https://<organización>.github.io/<nombre-del-repo>/`.
4. En el sitio actual, agrega un enlace en el menú hacia esa URL.

Todas las rutas son relativas, así que funciona en esa subcarpeta sin cambiar nada. El archivo `.nojekyll` evita que GitHub procese la carpeta.

Si prefieren que se vea *dentro* de la página del sitio, también se puede incrustar con `<iframe src="URL" style="width:100%;height:100vh;border:0"></iframe>`. Pruébenlo antes: depende de cómo esté armado el sitio.

### ⚠️ Privacidad

Una página de GitHub Pages es **pública para cualquiera que tenga el link** (salvo en planes Enterprise Cloud con acceso privado). Por eso:

- Los JSON llevan **solo números agregados** por semana, local, marca y tipo. Nunca datos de clientes.
- La página trae `noindex` para que Google no la indexe, pero eso **no la protege**: quien tenga el link puede verla.

## 4. Conectar los datos

El dashboard no consulta Pilot directamente: lee tres archivos y se refresca solo cada 5 minutos (`REFRESH_MIN` en `config.js`). El trabajo del PM es dejar esos archivos al día. Pasos:

1. Leer [`DATA_CONTRACT.md`](DATA_CONTRACT.md) (formato exacto, fórmulas y cuatro puntos para confirmar con Innovación).
2. Generar `data/latest.json` con la semana en curso y `data/history.json` con las semanas cerradas. Las semanas anteriores al piloto sirven como línea base.
3. En ambos, poner `"es_ejemplo": false` y la `fuente` real. El banner de ejemplo desaparece.
4. Validar:
   ```
   python3 tools/validar_datos.py
   ```
5. Automatizar la actualización de `latest.json`. Dos caminos:
   - **GitHub Action programada** (`schedule`) que consulta la fuente y hace commit del JSON. Ojo: GitHub puede atrasar los horarios programados y Pages tarda ~1 minuto en republicar, así que es "casi tiempo real", no tiempo real puro.
   - **Servir los JSON desde otro lugar** (API o bucket con CORS habilitado) y cambiar las rutas de `DATA` en `js/config.js` por URLs completas.

### Cada lunes: cerrar la semana

```
python3 tools/cerrar_semana.py --vaciar
```

Copia `latest.json` a `history.json` (si la semana ya estaba, la reemplaza: sirve para corregir) y deja `latest.json` listo para la semana nueva. Así el evolutivo **se va guardando solo**. Con `--simular` muestra qué haría sin escribir nada.

## 5. Cómo se lee el semáforo

Sigue el estándar de informes de Ditalcar.

| Color | En los chips (vs meta) | En las flechas (vs período anterior) |
|---|---|---|
| 🟢 Verde `▲` | Cumple o supera la meta | Mejora |
| 🟡 Amarillo `●` | Llega al 80% de la meta o más | Variación menor al umbral: estable |
| 🔴 Rojo `▼` | Bajo el 80% de la meta | Empeora |
| ⚪ Gris | Muestra pequeña: no se pinta | Muestra pequeña |

Todos los límites están en `js/config.js` y son **supuestos a confirmar con Gerencia Comercial**:

- `AMARILLO_DESDE = 0.8`: el plan fija metas, no define cuándo es "amarillo".
- `MIN_N`: muestra mínima para pintar (30 leads, 10 citas, 5 asistencias).
- `umbral` por indicador: variación mínima para considerar que algo se movió (1 punto; 0,2 y 0,3 en las conversiones, porque 1 punto es casi toda la meta).

Además, cada cifra lleva su fecha con asterisco y la **fuente al pie**.

## 6. Lo que este dashboard no mide (todavía)

El plan define tres KPI más que necesitan otro tipo de dato y quedaron fuera de esta primera versión: gestión oportuna de leads HOT (≥ 90%), seguimiento cumplido (≥ 80%) y ocupación por ejecutiva (≤ 85%). Se pueden sumar como indicadores nuevos agregando campos al contrato y una línea en `KPIS` de `config.js`.

## 7. Datos de ejemplo

`python3 tools/generar_datos_ejemplo.py` regenera datos inventados para probar el diseño (12 semanas de línea base + la semana en curso). **Sobrescribe `data/latest.json` y `data/history.json`**: no lo corras cuando ya haya datos reales.
