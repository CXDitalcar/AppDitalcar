/* ============================================================
   Datos: carga de los JSON, filtros y selección de período.
   El resto de la app solo conversa con este archivo.
   ============================================================ */
(function () {
  const C = BDC.CONFIG;

  BDC.state = {
    meta: {},                // meta de latest.json (fuente, corte, es_ejemplo)
    registros: [],           // history + latest, ya con importador asignado
    semanasCerradas: [],     // ["2026-08-31", ...] ordenadas
    semanaActual: null,      // "2026-11-23" o null
    corte: null,             // Date del último corte de latest.json
    opciones: {},            // listas para los filtros
    filtros: { grupo: "todos", local: "todos", marca: "todos", importador: "todos", tipo: "todos", periodo: "actual" },
    comparar: false,         // evolutivo: separar piloto y control
  };

  /* ---------- Marca → importador (normalizada, ver skill marcas-importadores) ---------- */
  const ALIAS = { ramtrucks: "ram", leap: "leapmotor" };
  const normMarca = (m) => {
    const k = String(m).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\s\-_.]+/g, "");
    return ALIAS[k] || k;
  };

  async function leer(url) {
    const sep = url.includes("?") ? "&" : "?";
    const r = await fetch(url + sep + "t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error(url + " respondió " + r.status);
    return r.json();
  }

  BDC.cargar = async function () {
    const [latest, history, marcas] = await Promise.all([
      leer(C.DATA.latest), leer(C.DATA.history), leer(C.DATA.marcas),
    ]);
    if (!Array.isArray(latest.registros) || !Array.isArray(history.registros))
      throw new Error("Los JSON deben traer una lista 'registros' (ver DATA_CONTRACT.md).");

    const mapa = new Map();
    for (const [imp, lista] of Object.entries(marcas.importadores || {}))
      for (const m of lista) mapa.set(normMarca(m), imp);

    /* Si una semana está en latest y en history, manda latest. */
    const semanasLatest = new Set(latest.registros.map((r) => r.semana));
    const cerrados = history.registros.filter((r) => !semanasLatest.has(r.semana));
    const registros = [
      ...cerrados.map((r) => ({ ...r, parcial: false })),
      ...latest.registros.map((r) => ({ ...r, parcial: true })),
    ];
    for (const r of registros) r.importador = mapa.get(normMarca(r.marca)) || "Sin asignar";

    const S = BDC.state;
    S.registros = registros;
    S.semanasCerradas = [...new Set(cerrados.map((r) => r.semana))].sort();
    S.semanaActual = latest.registros.length ? [...semanasLatest].sort().pop() : null;
    /* Sin semana en curso (latest.json vacío) la vista por defecto pasa a las últimas 4 semanas. */
    if (!S.semanaActual && S.filtros.periodo === "actual") S.filtros.periodo = "4s";
    S.meta = { ...(history.meta || {}), ...(latest.meta || {}) };
    S.corte = latest.meta && latest.meta.actualizado ? new Date(latest.meta.actualizado) : null;

    /* Opciones de filtros */
    const uniq = (campo) => [...new Set(registros.map((r) => r[campo]))];
    const ordenGrupos = Object.keys(C.GRUPOS);
    const posGrupo = (g) => { const i = ordenGrupos.indexOf(g); return i < 0 ? 99 : i; };
    S.opciones = {
      grupo: uniq("grupo").sort((a, b) => posGrupo(a) - posGrupo(b)),
      local: uniq("local").sort((a, b) => a.localeCompare(b, "es")),
      marca: uniq("marca").sort((a, b) => a.localeCompare(b, "es")),
      importador: uniq("importador").sort((a, b) => a.localeCompare(b, "es")),
      tipo: Object.keys(C.TIPOS).filter((t) => registros.some((r) => r.tipo === t)),
    };
    /* Si un filtro elegido ya no existe en los datos nuevos, vuelve a "todos". */
    for (const k of Object.keys(S.opciones)) {
      const v = S.filtros[k];
      if (v !== "todos" && !S.opciones[k].includes(v)) S.filtros[k] = "todos";
    }
  };

  /* ---------- Filtrado ----------
     opts.ignorar: filtros a saltarse (ej. ["tipo"]).
     opts.tipo / opts.grupo: valor forzado (para las conversiones y la comparación). */
  BDC.filtrar = function (opts) {
    opts = opts || {};
    const f = BDC.state.filtros;
    const ign = opts.ignorar || [];
    const ok = (campo, r) => {
      if (opts[campo]) return r[campo] === opts[campo];
      return ign.includes(campo) || f[campo] === "todos" || r[campo] === f[campo];
    };
    return BDC.state.registros.filter(
      (r) => ok("grupo", r) && ok("local", r) && ok("marca", r) && ok("importador", r) && ok("tipo", r) &&
        (!opts.semanas || opts.semanas.includes(r.semana))
    );
  };

  /* ---------- Período del embudo ----------
     Devuelve las semanas del período, las del período anterior (para comparar)
     y el rango de fechas para mostrar con asterisco. */
  BDC.periodo = function () {
    const S = BDC.state;
    const id = S.filtros.periodo;
    const cer = S.semanasCerradas;
    let actual = [], previo = [], parcial = false;

    if (id === "actual") {
      actual = S.semanaActual ? [S.semanaActual] : [];
      previo = cer.length ? [cer[cer.length - 1]] : [];
      parcial = true;
    } else if (id === "todo") {
      actual = cer.slice();
    } else {
      const n = parseInt(id, 10);
      actual = cer.slice(-n);
      previo = cer.slice(-2 * n, -n);
    }
    if (!actual.length) return { id, actual, previo, parcial, desde: null, hasta: null };

    const desde = BDC.parseFecha(actual[0]);
    let hasta = BDC.sumarDias(BDC.parseFecha(actual[actual.length - 1]), 6);
    if (parcial && S.corte && S.corte < hasta) {
      hasta = new Date(S.corte.getFullYear(), S.corte.getMonth(), S.corte.getDate());
    }
    return { id, actual, previo, parcial, desde, hasta };
  };

  BDC.restablecerFiltros = function () {
    const f = BDC.state.filtros;
    for (const k of ["grupo", "local", "marca", "importador", "tipo"]) f[k] = "todos";
  };

  /* Línea de pie con fecha y fuente (regla Ditalcar: toda cifra sabe de cuándo y de dónde sale). */
  BDC.pie = function (textoPeriodo) {
    const S = BDC.state;
    const corte = S.corte ? `Corte: ${BDC.fmtDMA(S.corte)} ${BDC.fmtHora(S.corte)}. ` : "";
    return `*${textoPeriodo}. ${corte}Fuente: ${S.meta.fuente || "Pilot"}.`;
  };
})();
