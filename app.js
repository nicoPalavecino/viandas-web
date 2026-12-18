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

  /* ---------- Horario de pedidos (hora de Argentina, UTC-3) ---------- */
  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const DIA = 864e5;
  let H = { ...C.pedidos };          // ajustes vigentes (config + planilla)
  let desfase = 0;                   // diferencia entre el reloj del servidor y el del celular
  let estado = null;                 // resultado de calcularEstado()

  const idxDia = (n) => DIAS.findIndex((d) => slug(d) === slug(String(n || "").trim()));
  function parseMomento(txt) {        // "viernes 09:00" -> { dia: 5, min: 540 }
    const m = String(txt || "").trim().match(/^(\S+)\s+(\d{1,2})(?::(\d{2}))?/);
    if (!m || idxDia(m[1]) < 0) return null;
    return { dia: idxDia(m[1]), min: +m[2] * 60 + +(m[3] || 0) };
  }
  // Fecha "de Argentina": guardada como UTC desplazado, se lee con getUTC*
  const ahoraArg = () => new Date(Date.now() + desfase - 3 * 36e5);
  const minSemana = (d) => ((d.getUTCDay() + 6) % 7) * 1440 + d.getUTCHours() * 60 + d.getUTCMinutes();
  const momSemana = (mo) => ((mo.dia + 6) % 7) * 1440 + mo.min;
  function proxima(desde, mo) {       // próxima vez (estrictamente después de "desde") que llega ese momento
    const lunes = desde.getTime() - minSemana(desde) * 6e4 - desde.getUTCSeconds() * 1e3 - desde.getUTCMilliseconds();
    let t = lunes + momSemana(mo) * 6e4;
    if (t <= desde.getTime()) t += 7 * DIA;
    return new Date(t);
  }
  function proximoDia(desde, idx) {   // próximo día "idx" después de la fecha "desde"
    let d = new Date(Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth(), desde.getUTCDate()) + DIA);
    while (d.getUTCDay() !== idx) d = new Date(d.getTime() + DIA);
    return d;
  }
  const fecha = (d) => `${DIAS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
  const hora = (d) => d.getUTCMinutes() ? `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")} hs` : `${d.getUTCHours()} hs`;

  function calcularEstado() {
    const abre = parseMomento(H.abre), cierra = parseMomento(H.cierra);
    const ahora = ahoraArg();
    if (!abre || !cierra) return { abierto: true, sinHorario: true };
    const proxCierre = proxima(ahora, cierra), proxApertura = proxima(ahora, abre);
    const modo = slug(H.estado || "automatico");
    const abierto = modo === "cerrado" ? false : modo === "abierto" ? true : proxCierre < proxApertura;
    const cierre = abierto ? proxCierre : proxima(proxApertura, cierra);
    const cocina = proximoDia(cierre, idxDia(H.diaCocina) < 0 ? 1 : idxDia(H.diaCocina));
    const entrega = idxDia(H.diaEntrega) < 0 ? cocina : proximoDia(new Date(cocina.getTime() - DIA), idxDia(H.diaEntrega));
    return { abierto, apertura: proxApertura, cierre, cocina, entrega };
  }

  async function sincronizarHora() {
    // Usa la hora del servidor (Netlify) para no depender del reloj del celular
    try {
      const r = await fetch(location.href, { method: "HEAD", cache: "no-store" });
      const d = Date.parse(r.headers.get("date"));
      if (d) desfase = d - Date.now();
    } catch {}
  }

  function textoHorario() {
    const a = parseMomento(H.abre), c = parseMomento(H.cierra);
    if (!a || !c) return "";
    const h = (mo) => `${DIAS[mo.dia]} ${Math.floor(mo.min / 60)}${mo.min % 60 ? ":" + String(mo.min % 60).padStart(2, "0") : ""} hs`;
    return `Tomamos pedidos del ${h(a)} al ${h(c)}.`;
  }

  function pintarHorario() {
    estado = calcularEstado();
    const f = $("#franja");
    if (estado.sinHorario) { f.hidden = true; return; }
    f.hidden = false;
    f.className = "franja " + (estado.abierto ? "abierta" : "cerrada");
    f.innerHTML = estado.abierto
      ? `<strong>Pedidos abiertos</strong> hasta el ${fecha(estado.cierre)} a las ${hora(estado.cierre)} · Cocino el ${fecha(estado.cocina)} · Entrega el ${fecha(estado.entrega)}`
      : `<strong>Pedidos cerrados.</strong> ${esc(H.mensajeCerrado) || `Abrimos el ${fecha(estado.apertura)} a las ${hora(estado.apertura)}.`}`;
    pintarCarrito();
  }

  function avisoCerrado() {
    if (!estado || estado.abierto || sessionStorage.getItem("viandas-aviso")) return;
    sessionStorage.setItem("viandas-aviso", "1");
    $("#modalTexto").innerHTML = (H.mensajeCerrado ? `${esc(H.mensajeCerrado)}<br><br>` :
      `${textoHorario()}<br>Volvemos a abrir el <strong>${fecha(estado.apertura)} a las ${hora(estado.apertura)}</strong>.<br><br>`) +
      "Mientras tanto podés mirar el menú y armar tu carrito: queda guardado para cuando abramos.";
    $("#modal").hidden = false;
  }

  function avisame() {
    const txt = "¡Hola! Quiero que me avisen cuando abran los pedidos de la semana 🙌";
    window.open(`https://wa.me/${C.whatsapp}?text=${encodeURIComponent(txt)}`, "_blank");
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
      precioAnterior: precioNum(r.precioanterior),
      nuevo: /^(si|sí|true|1|x)$/i.test(String(r.nuevo || "").trim())
    };
  }

  /* ---------- Carga de datos ---------- */
  async function cargarAjustes() {
    if (!C.ajustesCsvUrl) return;
    try {
      const res = await fetch(C.ajustesCsvUrl + (C.ajustesCsvUrl.includes("?") ? "&" : "?") + "t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) throw new Error(res.status);
      const mapa = { estadopedidos: "estado", abre: "abre", cierra: "cierra", diacocina: "diaCocina", diaentrega: "diaEntrega", mensajecerrado: "mensajeCerrado", descuentoporcantidad: "descuento" };
      for (const f of parseCSV(await res.text())) {
        const k = mapa[slug(f.clave || "").replace(/-/g, "")];
        if (k === "descuento") C.descuentoPorCantidad = f.valor;
        else if (k && (f.valor || k === "mensajeCerrado")) H[k] = f.valor;
      }
    } catch (e) { console.error("No se pudo leer la pestaña Ajustes", e); }
  }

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
    const mejor = participa(m) && escalas()[0];
    return `<span class="precio">${ahorro ? `<s class="antes">${dinero(m.precioAnterior)}</s>` : ""}${precioTxt(m.precio)}</span>` +
      (ahorro ? `<span class="ahorro">Ahorrás ${dinero(ahorro)}</span>` : "") +
      (mejor ? `<span class="pack-hint">${mejor.min} o más: ${dinero(Math.max(0, m.precio - mejor.desc))} c/u</span>` : "");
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

  function cardHtml(m) {
    return `
      <article class="card ${m.disponible ? "" : "agotado"} ${m.nuevo ? "card-nueva" : ""}" data-id="${m.id}">
        <div class="foto">
          ${m.imagen ? `<img src="${esc(m.imagen)}" alt="${esc(m.nombre)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}
          <div class="sin-foto">🍲</div>
          <div class="tags">
            ${m.nuevo ? `<span class="tag tag-nuevo">✦ Nuevo</span>` : ""}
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
      </article>`;
  }

  function pintarMenus() {
    pintarDestacados();
    pintarPacks();
    const visibles = menus.filter((m) => !m.destacado && (categoria === "Todos" || m.categoria === categoria))
      .sort((a, b) => b.disponible - a.disponible);
    // Menús nuevos (columna "nuevo" = si) arriba, con su propio título; el resto abajo
    const nuevos = visibles.filter((m) => m.nuevo && m.disponible);
    const resto = visibles.filter((m) => !nuevos.includes(m));
    $("#nuevosBox").hidden = !nuevos.length;
    $("#nuevos").innerHTML = nuevos.map(cardHtml).join("");
    $("#tituloMenus").textContent = nuevos.length ? "Siguen en el menú" : "Nuestros menús";
    $("#tituloMenus").hidden = !(resto.length && (nuevos.length || !$("#destacados").hidden || !$("#packs").hidden));
    $("#menus").innerHTML = resto.map(cardHtml).join("");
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

  /* ---------- Descuento por cantidad ---------- */
  function escalas() {          // "2:250, 3:500" -> [{ min: 3, desc: 500 }, { min: 2, desc: 250 }]
    return String(C.descuentoPorCantidad || "").split(/[,;\n]/)
      .map((t) => t.match(/(\d+)\s*[:=]\s*\$?\s*([\d.]+)/)).filter(Boolean)
      .map((m) => ({ min: +m[1], desc: precioNum(m[2]) })).filter((e) => e.min > 1 && e.desc > 0)
      .sort((a, b) => b.min - a.min);
  }
  const participa = (m) => !m.destacado && m.precio > 0;   // las promos destacadas ya tienen su precio
  const viandasPack = () => lineas().reduce((s, l) => s + (participa(l.m) ? l.q : 0), 0);
  const escalaPara = (n) => escalas().find((e) => n >= e.min);
  function precioUnit(m) {
    const e = participa(m) && escalaPara(viandasPack());
    return e ? Math.max(0, m.precio - e.desc) : m.precio;
  }
  const ahorroPack = () => lineas().reduce((s, l) => s + (l.m.precio - precioUnit(l.m)) * l.q, 0);
  function precioBase() {        // precio común de los menús que participan (si todos valen lo mismo)
    const ps = [...new Set(menus.filter((m) => participa(m) && m.disponible).map((m) => m.precio))];
    return ps.length === 1 ? ps[0] : 0;
  }

  function pintarPacks() {
    const es = escalas().slice().reverse(), sec = $("#packs");
    sec.hidden = !es.length || !menus.some((m) => participa(m) && m.disponible);
    if (sec.hidden) return;
    const base = precioBase();
    // Si todos los menús valen lo mismo se muestran precios finales; si no, cuánto se descuenta por vianda
    const ult = es.length - 1;
    const etiqueta = (e, i) => `<strong>${e.min}${i === ult ? " o más" : " viandas"}</strong>`;
    sec.innerHTML = `
      <div class="packs-txt"><h2>Llevá más, pagá menos</h2><p>${base
        ? "Combiná los menús como quieras: el precio baja según cuántas viandas lleves."
        : "Combiná los menús como quieras: a cada vianda le descontamos según cuántas lleves."}</p></div>
      <ul class="escalas">
        ${base
          ? `<li><strong>1 vianda</strong><span>${dinero(base)}</span><small>c/u</small></li>` +
            es.map((e, i) => `<li class="${i === ult ? "mejor" : ""}">${etiqueta(e, i)}<span>${dinero(base - e.desc)}</span><small>c/u</small></li>`).join("")
          : `<li><strong>1 vianda</strong><span class="normal">Precio de lista</span></li>` +
            es.map((e, i) => `<li class="${i === ult ? "mejor" : ""}">${etiqueta(e, i)}<span>−${dinero(e.desc)}</span><small>por vianda</small></li>`).join("")}
      </ul>`;
  }

  function lineas() {
    return Object.entries(carrito).map(([id, q]) => ({ m: menus.find((x) => x.id === id), q })).filter((l) => l.m);
  }
  const entrega = () => (document.querySelector('input[name="entrega"]:checked') || {}).value;
  function costoEnvio() { return entrega() === "envio" ? (C.envio.costo || 0) : 0; }
  function subtotal() { return lineas().reduce((s, l) => s + precioUnit(l.m) * l.q, 0); }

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
        <div><div class="item-nombre">${esc(m.nombre)}</div><div class="item-sub">${m.precio > 0 ? `${precioUnit(m) < m.precio ? `<s>${dinero(m.precio)}</s> ` : ""}${dinero(precioUnit(m))} c/u · ${dinero(precioUnit(m) * q)}` : "Precio a consultar"}</div></div>
        <div class="qty"><button data-menos="${m.id}" aria-label="Quitar uno">−</button><span>${q}</span><button data-mas="${m.id}" aria-label="Agregar uno">+</button></div>
      </li>`).join("");

    $("#total").textContent = totalTxt(total);
    // Mensaje del descuento por cantidad: cuánto ahorra y cuánto le falta para el siguiente escalón
    const n = viandasPack(), ah = ahorroPack();
    const prox = escalas().slice().reverse().find((e) => e.min > n);
    const base = precioBase();
    let msg = "";
    if (ah > 0) msg = `🎉 Precio por cantidad: ahorrás <strong>${dinero(ah)}</strong>.`;
    if (prox && n > 0) msg += ` Sumá ${prox.min - n} vianda${prox.min - n > 1 ? "s" : ""} más y ${base ? `cada una te queda a <strong>${dinero(base - prox.desc)} c/u</strong>` : `ahorrás <strong>${dinero(prox.desc)} en cada una</strong>`}.`;
    $("#packHint").innerHTML = msg.trim();
    $("#packHint").hidden = !msg;
    const faltaMinimo = C.pedidoMinimo && sub < C.pedidoMinimo;
    $("#minimo").hidden = !faltaMinimo;
    $("#minimo").textContent = faltaMinimo ? `El pedido mínimo es de ${dinero(C.pedidoMinimo)}. Te faltan ${dinero(C.pedidoMinimo - sub)}.` : "";
    const cerrado = estado && !estado.abierto;
    $("#enviar").disabled = !!faltaMinimo || cerrado;
    $("#enviar").hidden = cerrado;
    $("#cerradoBox").hidden = !cerrado;
    if (cerrado) $("#form").hidden = true;
    $("#entregaFecha").hidden = !estado || estado.sinHorario;
    if (estado && !estado.sinHorario) {
      $("#entregaFecha").innerHTML = cerrado
        ? `Los pedidos están cerrados. Abrimos el <strong>${fecha(estado.apertura)} a las ${hora(estado.apertura)}</strong>. Tu carrito queda guardado.`
        : `📅 Entrega: <strong>${fecha(estado.entrega)}</strong> · Pedidos hasta el ${fecha(estado.cierre)} ${hora(estado.cierre)}`;
      $("#entregaFecha").className = cerrado ? "aviso" : "entrega-fecha";
    }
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
    pintarHorario();
    if (estado && !estado.abierto) { toast("Los pedidos están cerrados en este momento"); return; }

    const ls = lineas();
    const envio = costoEnvio();
    let txt = `¡Hola! Quiero hacer un pedido 🍲\n`;
    if (estado && !estado.sinHorario) {
      const c = estado.cocina;
      txt += `📅 *Pedido semana del ${c.getUTCDate()}/${c.getUTCMonth() + 1}* · Entrega ${fecha(estado.entrega)}\n`;
    }
    txt += `\n`;
    ls.forEach(({ m, q }) => {
      const u = precioUnit(m);
      txt += `• ${q} x ${m.nombre}${m.precio > 0 ? ` — ${dinero(u * q)}${u < m.precio && q > 1 ? ` (${dinero(u)} c/u)` : ""}` : ""}\n`;
    });
    if (ahorroPack() > 0) txt += `🎉 Precio por cantidad (${viandasPack()} viandas): ahorrás ${dinero(ahorroPack())}\n`;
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
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { cerrar(); $("#modal").hidden = true; } });
  $("#form").addEventListener("change", (e) => e.target.name === "entrega" && actualizarEntrega());
  $("#form").addEventListener("submit", enviarPedido);
  $("#avisame").onclick = avisame;
  $("#modalAvisame").onclick = () => { $("#modal").hidden = true; avisame(); };
  $("#modalCerrar").onclick = () => ($("#modal").hidden = true);
  $("#modal").addEventListener("click", (e) => e.target.id === "modal" && ($("#modal").hidden = true));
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

  pintarHorario();                       // primer cálculo con el reloj del celular
  Promise.all([sincronizarHora(), cargarAjustes()]).then(() => { pintarHorario(); avisoCerrado(); if (menus.length) pintarMenus(); });
  setInterval(pintarHorario, 60e3);      // abre y cierra sola aunque la página quede abierta
  cargarMenus();
})();
