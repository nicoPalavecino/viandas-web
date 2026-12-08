(() => {
  const C = window.CONFIG;
  const $ = (s) => document.querySelector(s);
  const CLAVE_CARRITO = "viandas-carrito";

  let menus = [];
  let categoria = "Todos";
  let carrito = cargarCarrito(); // { [id]: cantidad }

  /* ---------- Utilidades ---------- */
  const dinero = (n) => C.moneda + " " + Math.round(n).toLocaleString("es-AR");
  const precioTxt = (n) => (n > 0 ? dinero(n) : "A consultar");
  const hayAConsultar = () => lineas().some((l) => !(l.m.precio > 0));
  const totalTxt = (n) => (hayAConsultar() ? (n > 0 ? dinero(n) + " + a consultar" : "A consultar") : dinero(n));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const slug = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const lista = (s) => String(s || "").split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
  const siNo = (v) => !/^(no|false|0|agotado|x)$/i.test(String(v ?? "si").trim());

  function precioNum(v) {
    if (typeof v === "number") return v;
    // Acepta "6.500", "6500", "$ 6.500,50"
    let s = String(v || "").replace(/[^\d.,]/g, "");
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (/\.\d{3}$/.test(s)) s = s.replace(/\./g, "");
    return parseFloat(s) || 0;
  }

  // Convierte links de Google Drive compartidos en links de imagen directos
  function urlImagen(url) {
    url = String(url || "").trim();
    const m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
    if (m) return "https://lh3.googleusercontent.com/d/" + m[1] + "=w800";
    return url;
  }

  // Parser CSV que respeta comillas, comas y saltos de línea dentro de celdas
  function parseCSV(texto) {
    const filas = []; let fila = []; let celda = ""; let comillas = false;
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (comillas) {
        if (c === '"' && texto[i + 1] === '"') { celda += '"'; i++; }
        else if (c === '"') comillas = false;
        else celda += c;
      } else if (c === '"') comillas = true;
      else if (c === ",") { fila.push(celda); celda = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && texto[i + 1] === "\n") i++;
        fila.push(celda); filas.push(fila); fila = []; celda = "";
      } else celda += c;
    }
    if (celda || fila.length) { fila.push(celda); filas.push(fila); }
    const enc = (filas.shift() || []).map((h) => slug(h).replace(/-/g, ""));
    return filas
      .filter((f) => f.some((x) => x.trim()))
      .map((f) => Object.fromEntries(enc.map((h, i) => [h, (f[i] || "").trim()])));
  }

  function normalizar(r) {
    const nombre = r.nombre || r.menu || r.plato || "";
    return {
      id: slug(nombre),
      nombre,
      descripcion: r.descripcion || "",
      ingredientes: lista(r.ingredientes),
      precio: precioNum(r.precio),
      imagen: urlImagen(r.imagen || r.foto || r.imagenurl || ""),
      categoria: (r.categoria || "").trim(),
      etiquetas: lista(r.etiquetas),
      disponible: siNo(r.disponible),
      destacado: /^(si|sí|true|1|x)$/i.test(String(r.destacado || "").trim()),
      precioAnterior: precioNum(r.precioanterior)
    };
  }

  /* ---------- Carga de datos ---------- */
  async function cargarMenus() {
    let filas;
    if (C.sheetCsvUrl) {
      try {
        const url = C.sheetCsvUrl + (C.sheetCsvUrl.includes("?") ? "&" : "?") + "t=" + Date.now();
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(res.status);
        filas = parseCSV(await res.text());
        sessionStorage.setItem("viandas-cache", JSON.stringify(filas));
      } catch (e) {
        console.error("No se pudo leer la planilla", e);
        filas = JSON.parse(sessionStorage.getItem("viandas-cache") || "null");
        if (!filas) { $("#estado").textContent = "No pudimos cargar el menú. Probá recargar la página en unos segundos."; return; }
      }
    } else {
      filas = window.MENUS_EJEMPLO;
    }
    menus = filas.map(normalizar).filter((m) => m.nombre);
    // Saca del carrito productos que ya no existen o se agotaron
    for (const id of Object.keys(carrito)) {
      const m = menus.find((x) => x.id === id);
      if (!m || !m.disponible) delete carrito[id];
    }
    guardarCarrito();
    $("#estado").textContent = menus.length ? "" : "Pronto vas a ver nuestros menús acá.";
    pintarFiltros(); pintarMenus(); pintarCarrito();
  }

  /* ---------- Menús ---------- */
  function pintarFiltros() {
    const cats = [...new Set(menus.map((m) => m.categoria).filter(Boolean))];
    const nav = $("#filtros");
    if (cats.length < 2) { nav.innerHTML = ""; nav.hidden = true; return; }
    nav.hidden = false;
    nav.innerHTML = ["Todos", ...cats].map((c) =>
      `<button class="chip ${c === categoria ? "activo" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
  }

  function controlCantidad(m) {
    const q = carrito[m.id] || 0;
    if (!m.disponible) return `<button class="btn" disabled>Agotado</button>`;
    if (!q) return `<button class="btn" data-add="${m.id}">Agregar</button>`;
    return `<div class="qty"><button data-menos="${m.id}" aria-label="Quitar uno">−</button><span>${q}</span><button data-mas="${m.id}" aria-label="Agregar uno">+</button></div>`;
  }

  function precioHtml(m) {
    const ahorro = m.precioAnterior > m.precio && m.precio > 0 ? m.precioAnterior - m.precio : 0;
    return `<span class="precio">${ahorro ? `<s class="antes">${dinero(m.precioAnterior)}</s>` : ""}${precioTxt(m.precio)}</span>` +
      (ahorro ? `<span class="ahorro">Ahorrás ${dinero(ahorro)}</span>` : "");
  }

  function pintarDestacados() {
    // Promos: destacado = si y disponible = si. Para terminar una promo, poné disponible = no.
    const promos = menus.filter((m) => m.destacado && m.disponible);
    const sec = $("#destacados");
    sec.hidden = !promos.length;
    sec.innerHTML = promos.map((m) => `
      <article class="promo" data-id="${m.id}">
        <div class="foto">
          ${m.imagen ? `<img src="${esc(m.imagen)}" alt="${esc(m.nombre)}" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}
          <div class="sin-foto">🍲</div>
          <div class="tags"><span class="tag promo-tag">★ Promo</span>${m.etiquetas.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
        </div>
        <div class="card-body">
          <h2>${esc(m.nombre)}</h2>
          ${m.descripcion ? `<p class="desc">${esc(m.descripcion)}</p>` : ""}
          ${m.ingredientes.length ? `<details class="ingr" open><summary>Incluye</summary><ul>${m.ingredientes.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></details>` : ""}
          <div class="card-foot">
            <div class="precios">${precioHtml(m)}</div>
            <span class="ctrl">${controlCantidad(m)}</span>
          </div>
        </div>
      </article>`).join("");
  }

  function pintarMenus() {
    pintarDestacados();
    const visibles = menus.filter((m) => !m.destacado && (categoria === "Todos" || m.categoria === categoria))
      .sort((a, b) => b.disponible - a.disponible);
    $("#tituloMenus").hidden = !(visibles.length && !$("#destacados").hidden);
    $("#menus").innerHTML = visibles.map((m) => `
      <article class="card ${m.disponible ? "" : "agotado"}" data-id="${m.id}">
        <div class="foto">
          ${m.imagen ? `<img src="${esc(m.imagen)}" alt="${esc(m.nombre)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}
          <div class="sin-foto">🍲</div>
          <div class="tags">
            ${m.etiquetas.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}
            ${m.disponible ? "" : `<span class="tag off">Sin stock</span>`}
          </div>
        </div>
        <div class="card-body">
          <h3>${esc(m.nombre)}</h3>
          ${m.descripcion ? `<p class="desc">${esc(m.descripcion)}</p>` : ""}
          ${m.ingredientes.length ? `<details class="ingr"><summary>Ingredientes</summary><ul>${m.ingredientes.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></details>` : ""}
          <div class="card-foot">
            <div class="precios">${precioHtml(m)}</div>
            <span class="ctrl">${controlCantidad(m)}</span>
          </div>
        </div>
      </article>`).join("");
  }

  function refrescarCard(id) {
    const card = document.querySelector(`[data-id="${id}"] .ctrl`);
    const m = menus.find((x) => x.id === id);
    if (card && m) card.innerHTML = controlCantidad(m);
  }

  /* ---------- Carrito ---------- */
  function cargarCarrito() {
    try { return JSON.parse(localStorage.getItem(CLAVE_CARRITO)) || {}; } catch { return {}; }
  }
  function guardarCarrito() { localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito)); }

  function cambiar(id, delta) {
    carrito[id] = (carrito[id] || 0) + delta;
    if (carrito[id] <= 0) delete carrito[id];
    guardarCarrito(); refrescarCard(id); pintarCarrito();
  }

  function lineas() {
    return Object.entries(carrito).map(([id, q]) => ({ m: menus.find((x) => x.id === id), q })).filter((l) => l.m);
  }
  const entrega = () => (document.querySelector('input[name="entrega"]:checked') || {}).value;
  function costoEnvio() { return entrega() === "envio" ? (C.envio.costo || 0) : 0; }
  function subtotal() { return lineas().reduce((s, l) => s + l.m.precio * l.q, 0); }

  function pintarCarrito() {
    const ls = lineas();
    const cant = ls.reduce((s, l) => s + l.q, 0);
    const sub = subtotal();
    const total = sub + costoEnvio();

    $("#contador").hidden = !cant; $("#contador").textContent = cant;
    $("#barraPedido").hidden = !cant;
    $("#barraCant").textContent = cant + (cant === 1 ? " producto" : " productos");
    $("#barraTotal").textContent = totalTxt(total);

    $("#vacio").hidden = !!cant; $("#form").hidden = !cant; $("#pie").hidden = !cant;
    $("#items").innerHTML = ls.map(({ m, q }) => `
      <li class="item">
        ${m.imagen ? `<img src="${esc(m.imagen)}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=mini>🍲</span>'">` : `<span class="mini">🍲</span>`}
        <div><div class="item-nombre">${esc(m.nombre)}</div><div class="item-sub">${m.precio > 0 ? `${dinero(m.precio)} c/u · ${dinero(m.precio * q)}` : "Precio a consultar"}</div></div>
        <div class="qty"><button data-menos="${m.id}" aria-label="Quitar uno">−</button><span>${q}</span><button data-mas="${m.id}" aria-label="Agregar uno">+</button></div>
      </li>`).join("");

    $("#total").textContent = totalTxt(total);
    const faltaMinimo = C.pedidoMinimo && sub < C.pedidoMinimo;
    $("#minimo").hidden = !faltaMinimo;
    $("#minimo").textContent = faltaMinimo ? `El pedido mínimo es de ${dinero(C.pedidoMinimo)}. Te faltan ${dinero(C.pedidoMinimo - sub)}.` : "";
    $("#enviar").disabled = !!faltaMinimo;
  }

  function actualizarEntrega() {
    const e = entrega();
    $("#dirBox").hidden = e !== "envio";
    $('input[name="direccion"]').required = e === "envio";
    $("#entregaInfo").textContent =
      e === "envio" ? C.envio.textoInfo :
      e === "retiro" ? C.retiro.textoInfo : "";
    pintarCarrito();
  }

  function abrir() { $("#carrito").classList.add("abierto"); $("#carrito").setAttribute("aria-hidden", "false"); $("#overlay").hidden = false; document.body.style.overflow = "hidden"; }
  function cerrar() { $("#carrito").classList.remove("abierto"); $("#carrito").setAttribute("aria-hidden", "true"); $("#overlay").hidden = true; document.body.style.overflow = ""; }

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 1600);
  }

  /* ---------- Envío por WhatsApp ---------- */
  function enviarPedido(ev) {
    ev.preventDefault();
    const f = new FormData($("#form"));
    const e = entrega();
    if ((C.envio.habilitado || C.retiro.habilitado) && !e) { toast("Elegí envío o retiro"); return; }

    const ls = lineas();
    const envio = costoEnvio();
    let txt = `¡Hola! Quiero hacer un pedido 🍲\n\n`;
    ls.forEach(({ m, q }) => { txt += `• ${q} x ${m.nombre}${m.precio > 0 ? " — " + dinero(m.precio * q) : ""}\n`; });
    if (envio) txt += `• Envío — ${dinero(envio)}\n`;
    txt += `\n*Total: ${totalTxt(subtotal() + envio)}*`;
    if (e === "envio" && !envio) txt += ` + envío según distancia`;
    txt += `\n\n`;
    txt += `👤 Nombre: ${f.get("nombre").trim()}\n`;
    if (e === "envio") txt += `🛵 Envío a: ${f.get("direccion").trim()}\n`;
    if (e === "retiro") txt += `🏠 Retiro (coordinar día y horario)\n`;
    const notas = (f.get("notas") || "").trim();
    if (notas) txt += `📝 Notas: ${notas}\n`;

    window.open(`https://wa.me/${C.whatsapp}?text=${encodeURIComponent(txt)}`, "_blank");
  }

  /* ---------- Eventos ---------- */
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.add) { cambiar(b.dataset.add, 1); toast("Agregado al pedido ✔"); }
    else if (b.dataset.mas) cambiar(b.dataset.mas, 1);
    else if (b.dataset.menos) cambiar(b.dataset.menos, -1);
    else if (b.dataset.cat) { categoria = b.dataset.cat; pintarFiltros(); pintarMenus(); }
  });
  $("#abrirCarrito").onclick = abrir;
  $("#barraPedido").onclick = abrir;
  $("#cerrarCarrito").onclick = cerrar;
  $("#overlay").onclick = cerrar;
  document.addEventListener("keydown", (e) => e.key === "Escape" && cerrar());
  $("#form").addEventListener("change", (e) => e.target.name === "entrega" && actualizarEntrega());
  $("#form").addEventListener("submit", enviarPedido);
  $("#vaciar").onclick = () => { if (confirm("¿Vaciar el carrito?")) { carrito = {}; guardarCarrito(); pintarMenus(); pintarCarrito(); } };

  /* ---------- Inicio ---------- */
  document.title = C.nombre;
  $("#nombre").textContent = C.nombre;
  $("#eslogan").textContent = C.eslogan;
  $("#optEnvio").hidden = !C.envio.habilitado;
  $("#optRetiro").hidden = !C.retiro.habilitado;
  if (!C.envio.habilitado && !C.retiro.habilitado) $("#entregaBox").hidden = true;
  else if (C.envio.habilitado !== C.retiro.habilitado) {
    document.querySelector(`input[value="${C.envio.habilitado ? "envio" : "retiro"}"]`).checked = true;
    actualizarEntrega();
  }
  $("#pieTexto").innerHTML = `© ${new Date().getFullYear()} ${esc(C.nombre)}` +
    (C.instagram ? ` · <a href="https://instagram.com/${esc(C.instagram)}" target="_blank" rel="noopener">@${esc(C.instagram)}</a>` : "");

  cargarMenus();
})();
