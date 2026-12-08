/* ============================================================
   App: arranque, pestañas, filtros y refresco automático.
   ============================================================ */
(function () {
  const C = BDC.CONFIG;
  const S = BDC.state;
  const $ = (s) => document.querySelector(s);

  let tab = "embudo";
  let firmaFiltros = "";
  let ultimaCarga = 0;
  let hayError = false;

  /* ---------- Filtros ---------- */
  const TODOS = { local: "Todos los locales", marca: "Todas las marcas", importador: "Todos", tipo: "Todos" };
  const ETIQ = { local: "Local", marca: "Marca", importador: "Importador", tipo: "Tipo de auto" };
  const mostrar = {
    local: (v) => v, marca: (v) => v, importador: (v) => v,
    tipo: (v) => C.TIPOS[v] || v,
  };

  function selectHtml(id) {
    const opts = S.opciones[id].map((v) =>
      `<option value="${BDC.esc(v)}"${S.filtros[id] === v ? " selected" : ""}>${BDC.esc(mostrar[id](v))}</option>`).join("");
    return `<label class="campo"><span class="campo-et">${ETIQ[id]}</span>
      <select data-filtro="${id}"><option value="todos">${TODOS[id]}</option>${opts}</select></label>`;
  }

  /* Huella de lo que dibuja la barra de filtros: si cambia, se reconstruye. */
  const firmaActual = () => JSON.stringify([S.opciones, !!S.semanaActual]);

  function construirFiltros() {
    const grupos = ["todos", ...S.opciones.grupo];
    const seg = grupos.map((g) => `
      <label class="seg-op"><input type="radio" name="grupo" value="${BDC.esc(g)}"${S.filtros.grupo === g ? " checked" : ""}>
      <span>${g === "todos" ? "Todos" : BDC.esc(C.GRUPOS[g] || g)}</span></label>`).join("");
    const periodos = C.PERIODOS.filter((p) => p.id !== "actual" || S.semanaActual).map((p) =>
      `<option value="${p.id}"${S.filtros.periodo === p.id ? " selected" : ""}>${p.label}</option>`).join("");

    $("#filtros").innerHTML = `
      <div class="filtros-in">
        <fieldset class="campo campo-seg"><legend class="campo-et">Grupo</legend><div class="seg">${seg}</div></fieldset>
        ${selectHtml("local")}${selectHtml("marca")}${selectHtml("importador")}${selectHtml("tipo")}
        <label class="campo" id="campo-periodo"><span class="campo-et">Período</span>
          <select data-filtro="periodo">${periodos}</select></label>
        <button type="button" class="btn btn-lim" id="btn-limpiar" data-accion="limpiar" hidden>Quitar filtros</button>
      </div>`;
    firmaFiltros = firmaActual();
  }

  function sincronizarFiltros() {
    document.querySelectorAll("#filtros select").forEach((s) => (s.value = S.filtros[s.dataset.filtro]));
    document.querySelectorAll('#filtros input[name="grupo"]').forEach((r) => (r.checked = r.value === S.filtros.grupo));
    const activo = ["grupo", "local", "marca", "importador", "tipo"].some((k) => S.filtros[k] !== "todos");
    $("#btn-limpiar").hidden = !activo;
    $("#campo-periodo").hidden = tab !== "embudo";
  }

  /* ---------- Render ---------- */
  function render() {
    $("#panel-embudo").hidden = tab !== "embudo";
    $("#panel-evolutivo").hidden = tab !== "evolutivo";
    document.querySelectorAll(".tabs [role=tab]").forEach((b) => {
      const on = b.dataset.tab === tab;
      b.setAttribute("aria-selected", on);
      b.tabIndex = on ? 0 : -1;
    });
    sincronizarFiltros();
    if (tab === "embudo") BDC.renderEmbudo($("#panel-embudo"));
    else BDC.renderEvolutivo($("#panel-evolutivo"));
    $("#banner-ejemplo").hidden = !S.meta.es_ejemplo;
  }

  function actualizarEstado(ok) {
    const el = $("#estado");
    el.classList.toggle("estado-error", !ok);
    $("#estado-txt").textContent = !ok
      ? "No se pudo actualizar"
      : (S.corte ? `Corte de datos: ${BDC.fmtDMA(S.corte)} ${BDC.fmtHora(S.corte)}` : "Datos cargados") +
        ` · se revisa cada ${C.REFRESH_MIN} min`;
  }

  function mostrarError(e) {
    hayError = true;
    const file = location.protocol === "file:";
    const msg = `
      <div class="vacio vacio-error">
        <p class="vacio-titulo">No se pudieron leer los datos</p>
        <p>${file
          ? "Abriste el archivo directo desde el disco, y el navegador bloquea la lectura de los JSON. Ábrelo con <strong>Live Server</strong> en VS Code (clic derecho en <code>index.html</code> → Open with Live Server)."
          : "Revisa que existan <code>data/latest.json</code>, <code>data/history.json</code> y <code>data/marcas.json</code>, y que tengan el formato de <code>DATA_CONTRACT.md</code>."}</p>
        <p class="detalle-error">${BDC.esc(e.message || e)}</p>
      </div>`;
    $("#panel-embudo").innerHTML = msg;
    $("#panel-evolutivo").innerHTML = msg;
    $("#estado-txt").textContent = "Sin datos";
    $("#estado").classList.add("estado-error");
  }

  /* ---------- Carga y refresco ---------- */
  async function cargarYPintar(primera) {
    try {
      await BDC.cargar();
      hayError = false;
      ultimaCarga = Date.now();
      if (primera || firmaActual() !== firmaFiltros) construirFiltros();
      actualizarEstado(true);
      render();
    } catch (e) {
      if (primera || hayError) mostrarError(e);
      else actualizarEstado(false); /* si ya había datos, se dejan y solo se avisa */
    }
  }

  /* ---------- Eventos ---------- */
  function irATab(nombre, foco) {
    tab = nombre === "evolutivo" ? "evolutivo" : "embudo";
    if (location.hash !== "#" + tab) history.replaceState(null, "", "#" + tab);
    if (!hayError) render();
    else document.querySelectorAll(".panel").forEach((p) => (p.hidden = p.id !== "panel-" + tab));
    if (foco) $("#tab-" + tab).focus();
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-tab]");
    if (t) return irATab(t.dataset.tab);
    if (e.target.closest("[data-accion=limpiar]")) {
      BDC.restablecerFiltros();
      render();
    }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches("#filtros select")) S.filtros[t.dataset.filtro] = t.value;
    else if (t.matches('#filtros input[name="grupo"]')) S.filtros.grupo = t.value;
    else if (t.id === "chk-comparar") S.comparar = t.checked;
    else return;
    render();
  });

  /* Flechas izquierda/derecha entre pestañas (patrón ARIA de tabs). */
  $(".tabs").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    irATab(tab === "embudo" ? "evolutivo" : "embudo", true);
  });

  window.addEventListener("hashchange", () => irATab(location.hash.replace("#", "")));

  /* Refresco: cada REFRESH_MIN minutos y al volver a la pestaña del navegador. */
  setInterval(() => cargarYPintar(false), C.REFRESH_MIN * 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - ultimaCarga > 60 * 1000) cargarYPintar(false);
  });

  /* Arranque */
  tab = location.hash === "#evolutivo" ? "evolutivo" : "embudo";
  cargarYPintar(true);
})();
