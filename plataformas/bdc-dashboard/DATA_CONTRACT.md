# Contrato de datos

El dashboard lee **tres archivos JSON** de la carpeta `data/`. Si los datos reales respetan este formato, no hay que tocar nada del código.

| Archivo | Qué contiene | Quién lo actualiza |
|---|---|---|
| `data/latest.json` | La **semana en curso**, acumulada hasta el corte. Se sobrescribe en cada actualización. | Proceso automático (cada 5–15 min) |
| `data/history.json` | Las **semanas cerradas**. Solo crece. Alimenta el evolutivo. | `tools/cerrar_semana.py`, una vez por semana |
| `data/marcas.json` | Tabla marca → importador. | A mano, cuando cambie el mapa |

## Estructura

Los dos primeros tienen la misma forma:

```json
{
  "meta": {
    "fuente": "Pilot",
    "es_ejemplo": false,
    "actualizado": "2026-12-03T10:30"
  },
  "registros": [
    {
      "semana": "2026-11-30",
      "local": "Astara Costanera",
      "marca": "Chery",
      "tipo": "nuevo",
      "grupo": "piloto",
      "leads": 38,
      "contactados": 27,
      "citas": 8,
      "asistencias": 5,
      "ventas": 2
    }
  ]
}
```

- `meta.fuente`: aparece en el pie de cada vista ("Fuente: …").
- `meta.es_ejemplo`: `true` muestra el banner de datos de ejemplo. **Ponlo en `false` o bórralo con los datos reales.**
- `meta.actualizado`: fecha y hora del corte (hora de Chile, sin zona horaria). Solo en `latest.json`. Se muestra arriba a la derecha y en el pie.

## Campos de cada fila

**Una fila por semana + local + marca + tipo.** Sin duplicados.

| Campo | Tipo | Regla |
|---|---|---|
| `semana` | texto `AAAA-MM-DD` | **Lunes** de la semana en que **ingresó el lead** (cohorte). |
| `local` | texto | Nombre del local, siempre escrito igual (es el valor del filtro). |
| `marca` | texto | Marca del vehículo de interés. Debe existir en `marcas.json`; si no, sale como "Sin asignar". |
| `tipo` | texto | `nuevo` o `seminuevo`. |
| `grupo` | texto | `piloto`, `control` o `resto`. |
| `leads` | entero ≥ 0 | Leads que ingresaron esa semana. |
| `contactados` | entero ≥ 0 | De esos leads, cuántos fueron contactados. |
| `citas` | entero ≥ 0 | De esos leads, cuántos tienen una cita agendada. |
| `asistencias` | entero ≥ 0 | De esas citas, cuántas asistieron. |
| `ventas` | entero ≥ 0 | De esos leads, cuántos terminaron en venta. |

**Solo números agregados.** Nunca nombres, RUT, teléfonos, correos ni leads individuales: la página de GitHub Pages es pública.

## Cómo se calculan los indicadores

El dashboard suma las filas que quedan después de aplicar los filtros y divide. No hay que enviar porcentajes.

| Indicador | Fórmula | Meta del plan |
|---|---|---|
| Tasa de contacto | `contactados / leads` | ≥ 70% |
| Tasa de cita | `citas / leads` (sobre leads, no sobre contactados) | ≥ 20% |
| Tasa de asistencia | `asistencias / citas` | ≥ 55% |
| Cierre de citas asistidas | `ventas / asistencias` | ≥ 35% |
| Conversión nuevos | `ventas / leads` con `tipo = nuevo` | 3,5% |
| Conversión seminuevos | `ventas / leads` con `tipo = seminuevo` | 6,5% |

Las metas y los umbrales del semáforo viven en `js/config.js`.

## Reglas que cumple el embudo

El validador (`python3 tools/validar_datos.py`) las revisa:

- `contactados ≤ leads`, `citas ≤ leads`, `asistencias ≤ citas`. Si no se cumplen, es **error**.
- `ventas ≤ asistencias` y `citas ≤ contactados`. Si no se cumplen, es **aviso** (puede ser válido, pero conviene mirarlo).
- `semana` siempre es lunes. Sin filas duplicadas.

## Para confirmar con Innovación / Pilot

Son decisiones de definición de datos, no de diseño. El dashboard se adapta a cualquiera de las respuestas, pero hay que dejarlas escritas:

1. **Cohorte o evento.** Este contrato asume cohorte (el plan pide "por cohorte de ingreso"): una venta o asistencia se cuenta en la semana en que **entró el lead**, no en la que ocurrió. Ventaja: las tasas son comparables. Costo: las semanas recientes se completan con el tiempo y pueden subir.
2. **Qué es una venta.** El indicador "cierre de citas asistidas" supone que toda venta del embudo viene de un cliente que asistió. Si hay ventas sin cita, `ventas` puede superar a `asistencias` y el cierre pasa de 100%. Definir si esas ventas entran o van aparte.
3. **Locales de control.** El plan los deja pendientes (sección 8). Mientras tanto, los datos de ejemplo usan "Control 1 y 2 (ejemplo)".
4. **Atribución de la marca** cuando el lead consulta por más de un modelo.
