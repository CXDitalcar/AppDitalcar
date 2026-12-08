/* ============================================================
   Utilidades: formato (es-CL), cálculo de indicadores y semáforo.
   ============================================================ */
(function () {
  const C = BDC.CONFIG;

  /* ---------- Formato ---------- */
  const nf1 = new Intl.NumberFormat("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nf0 = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 });

  BDC.fmtInt = (n) => nf0.format(n);
  BDC.fmtPct = (v) => (v == null ? "—" : nf1.format(v * 100) + "%");
  BDC.fmtPctCorto = (v) => (v == null ? "—" : nf0.format(Math.round(v * 100)) + "%");
  /* Variación en puntos, con signo "−" tipográfico (regla de informes Ditalcar). */
  BDC.fmtPts = (d) => {
    const r = Math.round(Math.abs(d) * 10) / 10; /* si redondea a 0,0 no lleva signo */
    const s = r === 0 ? "" : d > 0 ? "+" : "−";
    return s + nf1.format(r) + " pts";
  };
  /* Porcentaje sin decimales sobrantes: 70% · 3,5% · 62,5% (para metas y ejes). */
  BDC.fmtPctLibre = (v) => {
    const x = Math.round(v * 1000) / 10;
    return String(x).replace(".", ",") + "%";
  };
  BDC.esc = (t) =>
    String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- Fechas ---------- */
  const p2 = (n) => String(n).padStart(2, "0");
  BDC.parseFecha = (iso) => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
  BDC.sumarDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  BDC.fmtDM = (d) => p2(d.getDate()) + "/" + p2(d.getMonth() + 1);
  BDC.fmtDMA = (d) => BDC.fmtDM(d) + "/" + d.getFullYear();
  BDC.fmtHora = (d) => p2(d.getHours()) + ":" + p2(d.getMinutes());
  /* Rango tipo "26/10–22/11/2026" (formato del estándar de informes). */
  BDC.fmtRango = (desde, hasta) =>
    desde.getTime() === hasta.getTime()
      ? BDC.fmtDMA(desde)
      : desde.getFullYear() === hasta.getFullYear()
        ? BDC.fmtDM(desde) + "–" + BDC.fmtDMA(hasta)
        : BDC.fmtDMA(desde) + "–" + BDC.fmtDMA(hasta);

  /* ---------- Cálculo ---------- */
  const CAMPOS = ["leads", "contactados", "citas", "asistencias", "ventas"];

  BDC.sumar = (registros) => {
    const t = { leads: 0, contactados: 0, citas: 0, asistencias: 0, ventas: 0 };
    for (const r of registros) for (const c of CAMPOS) t[c] += r[c] || 0;
    return t;
  };

  /* Resultado de un indicador: valor (o null si no hay denominador),
     n = tamaño del denominador y small = true si la muestra es muy chica. */
  BDC.calcKpi = (def, totales) => {
    const den = totales[def.den];
    const n = totales[def.base];
    if (!den) return { valor: null, n: den, small: true };
    return { valor: totales[def.num] / den, n, small: n < C.MIN_N[def.base] };
  };

  BDC.agruparPor = (registros, clave) => {
    const m = new Map();
    for (const r of registros) {
      const k = r[clave];
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    }
    return m;
  };

  /* ---------- Semáforo Ditalcar ----------
     Colores: verde 1E8E3E · rojo C62828 · amarillo E0A100 · gris 6B6B6B.
     estado: ok | mid | bad | gris   */
  BDC.estadoMeta = (valor, meta) =>
    valor >= meta ? "ok" : valor >= meta * C.AMARILLO_DESDE ? "mid" : "bad";

  /* Tendencia: la flecha marca la dirección; el color, si es bueno o malo. */
  BDC.tendencia = (deltaPts, umbral) => {
    if (Math.abs(deltaPts) < umbral) return { estado: "mid", simbolo: "●" };
    return deltaPts > 0 ? { estado: "ok", simbolo: "▲" } : { estado: "bad", simbolo: "▼" };
  };

  BDC.simboloMeta = { ok: "▲", mid: "●", bad: "▼", gris: "" };
  BDC.textoMeta = { ok: "Cumple la meta", mid: "En avance hacia la meta", bad: "Bajo la meta", gris: "Muestra pequeña" };
})();
