/* ============================================================
   Configuración del dashboard BDC.
   Todo lo que se puede querer ajustar (metas, umbrales,
   tiempos de refresco, nombres) está en este archivo.
   ============================================================ */
window.BDC = window.BDC || {};

BDC.CONFIG = {
  /* Rutas de datos, relativas a index.html (así funciona en cualquier subcarpeta de GitHub Pages). */
  DATA: {
    latest: "data/latest.json",   // semana en curso (se sobrescribe cada X minutos)
    history: "data/history.json", // semanas cerradas (se va acumulando)
    marcas: "data/marcas.json",   // tabla marca → importador
  },

  /* Cada cuántos minutos la página vuelve a leer los datos. */
  REFRESH_MIN: 5,

  /* Muestra mínima para pintar el semáforo (regla Ditalcar: si es muy chica, va en gris).
     Se mide sobre el denominador de cada indicador. */
  MIN_N: { leads: 30, citas: 10, asistencias: 5 },

  /* Semáforo vs meta: verde si cumple la meta; amarillo si llega al 80% de la meta o más;
     rojo si está bajo eso. (Supuesto a confirmar con Gerencia Comercial.) */
  AMARILLO_DESDE: 0.8,

  /* Etiquetas visibles. Los códigos (piloto, control, nuevo…) son los que van en los JSON. */
  GRUPOS: { piloto: "Piloto", control: "Control", resto: "Resto de sucursales" },
  TIPOS: { nuevo: "Autos nuevos", seminuevo: "Seminuevos" },

  PERIODOS: [
    { id: "actual", label: "Semana en curso" },
    { id: "4s", label: "Últimas 4 semanas" },
    { id: "8s", label: "Últimas 8 semanas" },
    { id: "todo", label: "Todo el historial" },
  ],

  /* Etapas del embudo, de arriba hacia abajo.
     color/texto: relleno del segmento y color de la letra encima (paleta Ditalcar). */
  ETAPAS: [
    { id: "leads",       nombre: "Leads recibidos",    campo: "leads",       color: "#CAC59D", texto: "#1E1E1E", kpi: null },
    { id: "contactados", nombre: "Contactados",        campo: "contactados", color: "#B7997B", texto: "#1E1E1E", kpi: "contacto" },
    { id: "citas",       nombre: "Citas agendadas",    campo: "citas",       color: "#9D202F", texto: "#FFFEF1", kpi: "cita" },
    { id: "asistencias", nombre: "Asistieron a la cita", campo: "asistencias", color: "#6B1A20", texto: "#FFFEF1", kpi: "asistencia" },
    { id: "ventas",      nombre: "Ventas",             campo: "ventas",      color: "#28090A", texto: "#FFFEF1", kpi: "cierre" },
  ],

  /* Indicadores del plan BDC (sección 7).
     valor = num / den.  meta en fracción (0,70 = 70%).
     umbral = variación mínima, en puntos porcentuales, para considerar que "se movió"
     (bajo eso, el indicador se pinta amarillo/estable). */
  KPIS: [
    { id: "contacto",   nombre: "Tasa de contacto",          meta: 0.70, num: "contactados", den: "leads",       base: "leads",       umbral: 1,
      ayuda: "Leads contactados sobre leads recibidos" },
    { id: "cita",       nombre: "Tasa de cita",              meta: 0.20, num: "citas",       den: "leads",       base: "leads",       umbral: 1,
      ayuda: "Citas agendadas sobre leads recibidos" },
    { id: "asistencia", nombre: "Tasa de asistencia",        meta: 0.55, num: "asistencias", den: "citas",       base: "citas",       umbral: 1,
      ayuda: "Clientes que llegaron sobre citas agendadas" },
    { id: "cierre",     nombre: "Cierre de citas asistidas", meta: 0.35, num: "ventas",      den: "asistencias", base: "asistencias", umbral: 1,
      ayuda: "Ventas sobre clientes que asistieron a la cita" },
    { id: "conv_nuevos",     nombre: "Conversión nuevos",     meta: 0.035, num: "ventas", den: "leads", base: "leads", umbral: 0.2, tipo: "nuevo",
      ayuda: "Ventas de autos nuevos sobre leads de autos nuevos" },
    { id: "conv_seminuevos", nombre: "Conversión seminuevos", meta: 0.065, num: "ventas", den: "leads", base: "leads", umbral: 0.3, tipo: "seminuevo",
      ayuda: "Ventas de seminuevos sobre leads de seminuevos" },
  ],
};
