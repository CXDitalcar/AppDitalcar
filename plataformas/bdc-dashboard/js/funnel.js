/* ============================================================
   Pestaña 1 · Embudo (protagonista).
   Pinta las 5 etapas, los 4 indicadores de proceso con su semáforo
   y las 2 conversiones finales (nuevos / seminuevos).
   ============================================================ */
(function () {
  const C = BDC.CONFIG;
  const kpiPorId = (id) => C.KPIS.find((k) => k.id === id);

  /* Meta legible: 70% o 3,5% */
  const fmtMeta = (v) => "≥ " + BDC.fmtPctLibre(v);
  const fmtShare = (p) => (p < 0.1 ? BDC.fmtPct(p) : BDC.fmtPctCorto(p));

  /* Ancho visual de cada etapa. Raíz cuadrada para que las etapas finales (2–5% de los leads)
     sigan siendo legibles; los porcentajes escritos son los reales. */
  const ancho = (p) => 0.22 + 0.78 * Math.sqrt(Math.max(0, Math.min(1, p)));

  function chip(estado, texto) {
    const sim = BDC.simboloMeta[estado];
    return `<span class="chip chip-${estado}" title="${BDC.textoMeta[estado]}">` +
      (sim ? `<span class="sim" aria-hidden="true">${sim}</span>` : "") +
      `<span>${texto}</span><span class="sr-only"> · ${BDC.textoMeta[estado]}</span></span>`;
  }

  function tendenciaHtml(def, cur, prev, etiqueta) {
    if (!prev || prev.valor == null || prev.small || cur.valor == null || cur.small) return "";
    const delta = (cur.valor - prev.valor) * 100;
    const t = BDC.tendencia(delta, def.umbral);
    return `<span class="tend tend-${t.estado}"><span aria-hidden="true">${t.simbolo}</span> ${BDC.fmtPts(delta)} <span class="tend-et">${etiqueta}</span></span>`;
  }

  function bloqueKpi(def, cur, prev, etiqueta) {
    const sinDato = cur.valor == null;
    const estado = sinDato || cur.small ? "gris" : BDC.estadoMeta(cur.valor, def.meta);
    return `
      <div class="kpi" title="${BDC.esc(def.ayuda)}">
        <span class="kpi-nombre">${BDC.esc(def.nombre)}</span>
        <div class="kpi-linea">
          ${chip(estado, BDC.fmtPct(cur.valor))}
          <span class="kpi-meta">Meta ${fmtMeta(def.meta)}</span>
        </div>
        ${cur.small && !sinDato ? `<span class="nota-chica">Muestra pequeña (${BDC.fmtInt(cur.n)})</span>` : ""}
        ${tendenciaHtml(def, cur, prev, etiqueta)}
      </div>`;
  }

  function tileConversion(def, per, etiqueta) {
    const T = BDC.sumar(BDC.filtrar({ semanas: per.actual, tipo: def.tipo }));
    const P = per.previo.length ? BDC.sumar(BDC.filtrar({ semanas: per.previo, tipo: def.tipo })) : null;
    const cur = BDC.calcKpi(def, T);
    const prev = P ? BDC.calcKpi(def, P) : null;
    const estado = cur.valor == null || cur.small ? "gris" : BDC.estadoMeta(cur.valor, def.meta);
    /* Barra: el marcador es la meta; el relleno, dónde va el indicador. */
    const tope = def.meta * 1.4;
    const fill = cur.valor == null ? 0 : Math.min(cur.valor / tope, 1) * 100;
    const marca = (def.meta / tope) * 100;
    return `
      <article class="tile">
        <h3>${BDC.esc(def.nombre)}</h3>
        <div class="tile-valor">${chip(estado, BDC.fmtPct(cur.valor))}<span class="kpi-meta">Meta ${fmtMeta(def.meta)}</span></div>
        <div class="barra" role="img" aria-label="${BDC.esc(def.nombre)}: ${BDC.fmtPct(cur.valor)} con meta ${fmtMeta(def.meta)}">
          <span class="barra-fill barra-${estado}" style="width:${fill}%"></span>
          <span class="barra-meta" style="left:${marca}%"></span>
        </div>
        <p class="tile-detalle">${BDC.fmtInt(T.ventas)} ventas de ${BDC.fmtInt(T.leads)} leads de ${BDC.esc(C.TIPOS[def.tipo].toLowerCase())}</p>
        ${cur.small && cur.valor != null ? `<span class="nota-chica">Muestra pequeña</span>` : ""}
        ${tendenciaHtml(def, cur, prev, etiqueta)}
      </article>`;
  }

  BDC.renderEmbudo = function (el) {
    const per = BDC.periodo();
    const T = BDC.sumar(BDC.filtrar({ semanas: per.actual }));

    if (!per.actual.length || !T.leads) {
      el.innerHTML = `
        <div class="vacio">
          <p class="vacio-titulo">No hay leads con estos filtros</p>
          <p>Prueba con otro período o quita algún filtro.</p>
          <button type="button" class="btn" data-accion="limpiar">Quitar filtros</button>
        </div>`;
      return;
    }
    const P = per.previo.length ? BDC.sumar(BDC.filtrar({ semanas: per.previo })) : null;
    const etiqueta = per.id === "actual" ? "vs última semana cerrada" : "vs período anterior";
    const etPeriodo = C.PERIODOS.find((p) => p.id === per.id).label;
    const textoPeriodo = `${etPeriodo}${per.parcial ? " (parcial)" : ""}: ${BDC.fmtRango(per.desde, per.hasta)}`;

    /* Anchos de cada etapa para dibujar los trapecios. */
    const shares = C.ETAPAS.map((e) => T[e.campo] / T.leads);
    const w = shares.map(ancho);

    const filas = C.ETAPAS.map((e, i) => {
      const wTop = w[i] * 100;
      const wBot = (i < w.length - 1 ? w[i + 1] : w[i] * 0.82) * 100;
      const pts = `${50 - wTop / 2},0 ${50 + wTop / 2},0 ${50 + wBot / 2},100 ${50 - wBot / 2},100`;
      const def = e.kpi ? kpiPorId(e.kpi) : null;
      const bloque = def
        ? bloqueKpi(def, BDC.calcKpi(def, T), P ? BDC.calcKpi(def, P) : null, etiqueta)
        : `<div class="kpi kpi-base"><span class="kpi-nombre">Base del embudo</span><span class="kpi-meta">100% de los leads del período</span></div>`;
      return `
        <div class="etapa" style="--texto:${e.texto}">
          <div class="etapa-info">
            <span class="etapa-nombre">${BDC.esc(e.nombre)}</span>
            <span class="etapa-n">${BDC.fmtInt(T[e.campo])}</span>
          </div>
          <div class="etapa-forma">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <polygon points="${pts}" fill="${e.color}"/>
            </svg>
            <span class="etapa-pct">${fmtShare(shares[i])}<span class="sr-only"> de los leads</span></span>
          </div>
          ${bloque}
        </div>`;
    }).join("");

    const tiles = C.KPIS.filter((k) => k.tipo).map((k) => tileConversion(k, per, etiqueta)).join("");

    el.innerHTML = `
      <div class="resumen">
        <p class="resumen-periodo">${BDC.esc(textoPeriodo)}<span class="ast">*</span></p>
        <p class="resumen-n">${BDC.fmtInt(T.leads)} leads en el período</p>
      </div>
      <div class="embudo" role="group" aria-label="Embudo de leads">${filas}</div>
      <div class="seccion-titulo">
        <h2>Conversión final</h2>
        <p>Ventas sobre leads, por tipo de auto. No cambian con el filtro de tipo.</p>
      </div>
      <div class="tiles">${tiles}</div>
      <p class="pie">${BDC.esc(BDC.pie(textoPeriodo))}</p>
      <p class="pie pie-2">La semana es la de ingreso del lead. El ancho de cada etapa se ajusta para que se lea bien; los porcentajes son los reales.</p>`;
  };
})();
