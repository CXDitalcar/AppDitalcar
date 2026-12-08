/* ============================================================
   Pestaña 2 · Evolutivo.
   Una línea por semana para cada indicador (con su meta) y una tabla
   semanal con variación. Lee todo el historial: cada semana cerrada
   que se agregue a history.json aparece sola.
   ============================================================ */
(function () {
  const C = BDC.CONFIG;
  const COLOR = { sel: "#9D202F", piloto: "#9D202F", control: "#1E1E1E", meta: "#6B6B6B" };

  const fmtEje = BDC.fmtPctLibre;

  /* Eje vertical propio de cada indicador: se ajusta al rango de los datos (y la meta)
     con 3 a 6 marcas "redondas", para que se vea la tendencia. */
  function eje(def, vals) {
    const lo0 = Math.min(def.meta, ...vals) * 100, hi0 = Math.max(def.meta, ...vals) * 100;
    const pad = Math.max((hi0 - lo0) * 0.18, 0.5);
    const lo = Math.max(0, lo0 - pad), hi = hi0 + pad;
    const paso = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50].find((s) => Math.ceil(hi / s) - Math.floor(lo / s) <= 5) || 50;
    const min = Math.floor(lo / paso) * paso, max = Math.ceil(hi / paso) * paso;
    const ticks = [];
    for (let t = min; t <= max + 1e-9; t += paso) ticks.push(t / 100);
    return { min: min / 100, max: max / 100, ticks };
  }

  /* Serie semanal de un indicador. grupo = fuerza un grupo (modo comparación). */
  function serie(def, semanas, grupo) {
    const porSemana = BDC.agruparPor(BDC.filtrar({ tipo: def.tipo, grupo }), "semana");
    return semanas.map((s) => {
      const k = BDC.calcKpi(def, BDC.sumar(porSemana.get(s) || []));
      return { semana: s, valor: k.valor, small: k.small, n: k.n, parcial: s === BDC.state.semanaActual };
    });
  }

  function chip(estado, texto, prefijo) {
    const sim = BDC.simboloMeta[estado];
    return `<span class="chip chip-${estado} chip-sm" title="${BDC.textoMeta[estado]}">` +
      (prefijo ? `<span class="chip-pref">${prefijo}</span>` : "") +
      (sim ? `<span class="sim" aria-hidden="true">${sim}</span>` : "") +
      `<span>${texto}</span><span class="sr-only"> · ${BDC.textoMeta[estado]}</span></span>`;
  }

  /* ---------- Gráfico de línea (SVG) ---------- */
  const G = { W: 360, H: 200, ml: 42, mr: 14, mt: 18, mb: 28 };

  function graficoSvg(def, series, semanas) {
    const { W, H, ml, mr, mt, mb } = G;
    const pw = W - ml - mr, ph = H - mt - mb, n = semanas.length;
    const vals = series.flatMap((s) => s.puntos.map((p) => p.valor)).filter((v) => v != null);
    const ej = eje(def, vals);
    const x = (i) => ml + (n === 1 ? pw / 2 : (i / (n - 1)) * pw);
    const y = (v) => mt + ph - ((v - ej.min) / (ej.max - ej.min)) * ph;

    let svg = `<svg viewBox="0 0 ${W} ${H}" class="svg-linea" role="img" aria-label="Evolución semanal de ${BDC.esc(def.nombre)}">`;

    /* Eje Y */
    for (const t of ej.ticks) {
      svg += `<line x1="${ml}" x2="${W - mr}" y1="${y(t)}" y2="${y(t)}" class="eje-linea"/>` +
        `<text x="${ml - 6}" y="${y(t) + 3.5}" class="eje-txt" text-anchor="end">${fmtEje(t)}</text>`;
    }
    /* Eje X */
    const paso = n > 10 ? 2 : 1;
    semanas.forEach((s, i) => {
      if ((n - 1 - i) % paso !== 0) return;
      svg += `<text x="${x(i)}" y="${H - 8}" class="eje-txt" text-anchor="middle">${BDC.fmtDM(BDC.parseFecha(s))}</text>`;
    });
    /* Meta */
    svg += `<line x1="${ml}" x2="${W - mr}" y1="${y(def.meta)}" y2="${y(def.meta)}" class="meta-linea"/>`;

    /* Series */
    for (const s of series) {
      let d = "", pluma = false, ultimoCerrado = -1;
      s.puntos.forEach((p, i) => {
        if (p.parcial) return;
        if (p.valor == null) { pluma = false; return; }
        d += (pluma ? "L" : "M") + x(i).toFixed(1) + " " + y(p.valor).toFixed(1) + " ";
        pluma = true; ultimoCerrado = i;
      });
      svg += `<path d="${d}" class="serie-linea" stroke="${s.color}"/>`;
      s.puntos.forEach((p, i) => {
        if (p.valor == null) return;
        if (p.parcial) {
          if (ultimoCerrado >= 0)
            svg += `<line x1="${x(ultimoCerrado)}" y1="${y(s.puntos[ultimoCerrado].valor)}" x2="${x(i)}" y2="${y(p.valor)}" class="serie-parcial" stroke="${s.color}"/>`;
          svg += `<circle cx="${x(i)}" cy="${y(p.valor)}" r="4" class="punto-parcial" stroke="${s.color}"/>`;
        } else {
          svg += `<circle cx="${x(i)}" cy="${y(p.valor)}" r="${i === ultimoCerrado ? 4 : 2.4}" fill="${s.color}"/>`;
        }
      });
    }
    svg += `<line class="guia" x1="0" x2="0" y1="${mt}" y2="${mt + ph}"/>` +
      `<rect class="captura" x="${ml}" y="${mt}" width="${pw}" height="${ph}"/></svg>`;
    return svg;
  }

  /* Tooltip al pasar el mouse o tocar. */
  function activarHover(contenedor, def, series, semanas) {
    const svg = contenedor.querySelector("svg");
    const guia = svg.querySelector(".guia");
    const tip = contenedor.querySelector(".tip");
    const { W, ml, mr } = G;
    const pw = W - ml - mr, n = semanas.length;

    function mover(ev) {
      const r = svg.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * W;
      const i = Math.max(0, Math.min(n - 1, Math.round(((px - ml) / pw) * (n - 1))));
      const xi = n === 1 ? ml + pw / 2 : ml + (i / (n - 1)) * pw;
      guia.setAttribute("x1", xi); guia.setAttribute("x2", xi); guia.style.opacity = 1;
      const fecha = BDC.parseFecha(semanas[i]);
      let html = `<strong>Semana del ${BDC.fmtDM(fecha)}${semanas[i] === BDC.state.semanaActual ? " (en curso)" : ""}</strong>`;
      for (const s of series) {
        const p = s.puntos[i];
        html += `<span class="tip-fila"><i style="background:${s.color}"></i>${s.nombre ? BDC.esc(s.nombre) + " " : ""}${BDC.fmtPct(p.valor)}` +
          `${p.small && p.valor != null ? ' <em>muestra pequeña</em>' : ""}</span>`;
      }
      tip.innerHTML = html;
      tip.hidden = false;
      const left = (xi / W) * r.width;
      tip.style.left = left + "px";
      tip.classList.toggle("tip-izq", left > r.width * 0.6);
    }
    const ocultar = () => { guia.style.opacity = 0; tip.hidden = true; };
    svg.addEventListener("pointermove", mover);
    svg.addEventListener("pointerdown", mover);
    svg.addEventListener("pointerleave", ocultar);
  }

  /* ---------- Tabla semanal ---------- */
  function tabla(semanas) {
    const filas = [...semanas].reverse();
    const porKpi = C.KPIS.map((def) => ({ def, puntos: serie(def, semanas) }));
    const porSemana = BDC.agruparPor(BDC.filtrar(), "semana");

    const encabezado = `<tr><th scope="col" class="col-sem">Semana</th><th scope="col">Leads</th>` +
      C.KPIS.map((k) => `<th scope="col" title="${BDC.esc(k.ayuda)}">${BDC.esc(k.nombre)}<span class="th-meta">Meta ${fmtEje(k.meta)}</span></th>`).join("") + `</tr>`;

    const cuerpo = filas.map((s) => {
      const idx = semanas.indexOf(s);
      const ini = BDC.parseFecha(s);
      const etiqueta = `${BDC.fmtDM(ini)}–${BDC.fmtDM(BDC.sumarDias(ini, 6))}`;
      const esParcial = s === BDC.state.semanaActual;
      const leads = BDC.sumar(porSemana.get(s) || []).leads;
      const celdas = porKpi.map(({ def, puntos }) => {
        const p = puntos[idx];
        if (p.valor == null) return `<td class="num"><span class="v v-gris">—</span></td>`;
        const ant = !esParcial && idx > 0 ? puntos[idx - 1] : null;
        let d = "";
        if (ant && ant.valor != null && !ant.small && !p.small) {
          const delta = (p.valor - ant.valor) * 100;
          const t = BDC.tendencia(delta, def.umbral);
          d = `<span class="d d-${t.estado}"><span aria-hidden="true">${t.simbolo}</span> ${BDC.fmtPts(delta).replace(" pts", "")}</span>`;
        }
        return `<td class="num"><span class="v${p.small ? " v-gris" : ""}">${BDC.fmtPct(p.valor)}</span>${d}${p.small ? '<span class="d d-gris">muestra pequeña</span>' : ""}</td>`;
      }).join("");
      return `<tr${esParcial ? ' class="fila-parcial"' : ""}><th scope="row" class="col-sem">${etiqueta}${esParcial ? '<span class="en-curso">en curso</span>' : ""}</th><td class="num">${BDC.fmtInt(leads)}</td>${celdas}</tr>`;
    }).join("");

    return `<div class="tabla-wrap" tabindex="0" role="region" aria-label="Tabla semanal de indicadores"><table class="tabla">
      <thead>${encabezado}</thead><tbody>${cuerpo}</tbody></table></div>`;
  }

  /* ---------- Render ---------- */
  BDC.renderEvolutivo = function (el) {
    const S = BDC.state;
    const semanas = [...S.semanasCerradas, ...(S.semanaActual ? [S.semanaActual] : [])];
    const hayDatos = semanas.length && BDC.filtrar().length;

    if (!hayDatos) {
      el.innerHTML = `
        <div class="vacio">
          <p class="vacio-titulo">No hay datos con estos filtros</p>
          <p>Quita algún filtro para ver la evolución.</p>
          <button type="button" class="btn" data-accion="limpiar">Quitar filtros</button>
        </div>`;
      return;
    }

    const puedeComparar = S.opciones.grupo.includes("piloto") && S.opciones.grupo.includes("control");
    const comparar = S.comparar && puedeComparar;

    const grupos = comparar
      ? [{ nombre: C.GRUPOS.piloto, grupo: "piloto", color: COLOR.piloto }, { nombre: C.GRUPOS.control, grupo: "control", color: COLOR.control }]
      : [{ nombre: "", grupo: undefined, color: COLOR.sel }];

    const tarjetas = C.KPIS.map((def) => {
      const series = grupos.map((g) => ({ nombre: g.nombre, color: g.color, puntos: serie(def, semanas, g.grupo) }));
      const chips = series.map((s) => {
        /* El chip mira la última semana cerrada (la parcial no es comparable). */
        const cerrados = s.puntos.filter((p) => !p.parcial);
        const ult = cerrados[cerrados.length - 1];
        const estado = !ult || ult.valor == null || ult.small ? "gris" : BDC.estadoMeta(ult.valor, def.meta);
        return chip(estado, BDC.fmtPct(ult ? ult.valor : null), s.nombre);
      }).join("");
      return `
        <article class="graf-card" data-kpi="${def.id}">
          <header class="graf-cab">
            <div><h3>${BDC.esc(def.nombre)}</h3><p class="graf-meta">Meta ${fmtEje(def.meta)}</p></div>
            <div class="graf-chips">${chips}</div>
          </header>
          <div class="grafico">${graficoSvg(def, series, semanas)}<div class="tip" hidden></div></div>
        </article>`;
    }).join("");

    const leyenda = (comparar
      ? grupos.map((g) => `<span class="ley"><i class="ley-l" style="background:${g.color}"></i>${BDC.esc(g.nombre)}</span>`).join("")
      : `<span class="ley"><i class="ley-l" style="background:${COLOR.sel}"></i>Selección actual</span>`) +
      `<span class="ley"><i class="ley-m"></i>Meta</span>` +
      (S.semanaActual ? `<span class="ley"><i class="ley-p"></i>Semana en curso (parcial)</span>` : "") +
      `<span class="ley">Cada gráfico ajusta su eje vertical para que se vea la tendencia</span>`;

    const ini = BDC.parseFecha(semanas[0]);
    const fin = BDC.sumarDias(BDC.parseFecha(S.semanasCerradas[S.semanasCerradas.length - 1] || semanas[semanas.length - 1]), 6);
    const rango = BDC.fmtRango(ini, fin);
    const textoPeriodo = `Semanas de ingreso: ${rango}`;

    el.innerHTML = `
      <div class="resumen">
        <p class="resumen-periodo">${S.semanasCerradas.length} semanas cerradas${S.semanaActual ? " + semana en curso" : ""}: ${rango}<span class="ast">*</span></p>
        <label class="switch ${puedeComparar ? "" : "switch-off"}">
          <input type="checkbox" id="chk-comparar" ${comparar ? "checked" : ""} ${puedeComparar ? "" : "disabled"}>
          <span class="switch-pista" aria-hidden="true"></span>
          <span>Separar piloto y control</span>
        </label>
      </div>
      ${comparar ? '<p class="aviso-comp">Con la comparación activa, los gráficos ignoran el filtro de grupo. La tabla de abajo sí lo respeta.</p>' : ""}
      <div class="leyenda">${leyenda}</div>
      <div class="graf-grid">${tarjetas}</div>
      <div class="seccion-titulo">
        <h2>Semana a semana</h2>
        <p>Cada fila es una semana de ingreso. Las flechas muestran la variación en puntos porcentuales contra la semana anterior.</p>
      </div>
      ${tabla(semanas)}
      <p class="pie">${BDC.esc(BDC.pie(textoPeriodo))}</p>
      <p class="pie pie-2">Los chips de color comparan la última semana cerrada con la meta. Las semanas recientes pueden subir a medida que los leads maduran.</p>`;

    el.querySelectorAll(".graf-card").forEach((card) => {
      const def = C.KPIS.find((k) => k.id === card.dataset.kpi);
      const series = grupos.map((g) => ({ nombre: g.nombre, color: g.color, puntos: serie(def, semanas, g.grupo) }));
      activarHover(card.querySelector(".grafico"), def, series, semanas);
    });
  };
})();
