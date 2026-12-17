/* =========================================================
   CONFIGURACIÓN — este es el único archivo que necesitás editar
   ========================================================= */
window.CONFIG = {
  nombre: "Las Viandas de Nico",
  eslogan: "Comer rico y sano también fuera de casa",

  // Número de WhatsApp: formato internacional, sin +, espacios ni guiones
  whatsapp: "5493517019089",

  // Link CSV de la planilla "Menús - Las viandas de Nico" (ver LEEME.md, paso 1).
  // Mientras esté vacío se muestran los menús de respaldo de abajo.
  sheetCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTe7-Za_WFEGSlBWzRlUN5b394LP6awaLvxjsNXPDYuZREdWvWUYYtBWC1ih6L1DuBSUAIecObzzKw6/pub?gid=0&single=true&output=csv",

  moneda: "$",
  envio: {
    habilitado: true,
    costo: 0, // 0 = se coordina por WhatsApp según la distancia
    textoInfo: "El costo de envío varía según la distancia y lo coordinamos por WhatsApp."
  },
  retiro: {
    habilitado: true,
    textoInfo: "Retiro en domicilio. Coordinamos día, horario y dirección por WhatsApp."
  },
  pedidoMinimo: 0,

  // Horario de pedidos (hora de Argentina). Fuera de esta franja se puede ver
  // el menú pero no enviar pedidos. Si cargás el link de la pestaña "Ajustes"
  // de la planilla (ajustesCsvUrl), lo que pongas ahí manda sobre esto.
  pedidos: {
    estado: "automatico",          // "automatico", "cerrado" (cierre forzado) o "abierto"
    abre: "viernes 09:00",
    cierra: "domingo 23:00",
    diaCocina: "lunes",
    diaEntrega: "martes",
    mensajeCerrado: ""             // opcional, ej. "Esta semana no cocinamos. Volvemos el 4/1"
  },

  // Descuento por cantidad, combinando cualquier menú (no aplica a promos destacadas).
  // Formato "cantidad mínima:descuento por vianda". Con viandas de $8.500:
  // "2:250, 3:500" → 2 viandas a $8.250 c/u, 3 o más a $8.000 c/u. Vacío = sin descuento.
  // Si cargás "descuento_por_cantidad" en la pestaña Ajustes, manda lo de la planilla.
  descuentoPorCantidad: "2:250, 3:500",
  ajustesCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTe7-Za_WFEGSlBWzRlUN5b394LP6awaLvxjsNXPDYuZREdWvWUYYtBWC1ih6L1DuBSUAIecObzzKw6/pub?gid=777&single=true&output=csv",
  instagram: ""
};

/* Menús de respaldo (solo se usan si sheetCsvUrl está vacío).
   Una vez conectada la planilla, los menús se editan allá. */
window.MENUS_EJEMPLO = [
  {
    nombre: "Guiso de lentejas",
    descripcion: "Guiso casero y nutritivo de lentejas con pollo, vegetales y arroz integral.",
    ingredientes: "lentejas, arroz integral yamaní, pollo, zanahoria, zapallo, cebolla, pimiento, ajo",
    precio: "", imagen: "", categoria: "", etiquetas: "", disponible: "si"
  },
  {
    nombre: "Zapallitos rellenos",
    descripcion: "Zapallitos verdes rellenos de carne y vegetales, gratinados con queso cremoso.",
    ingredientes: "zapallito verde, carne molida, cebolla, ajo, tomate, huevo, queso cremoso",
    precio: "", imagen: "", categoria: "", etiquetas: "", disponible: "si"
  },
  {
    nombre: "Pollo a la mostaza",
    descripcion: "Pollo en salsa de mostaza acompañado de arroz integral yamaní con vegetales.",
    ingredientes: "pollo, arroz integral yamaní, arveja, zanahoria, cebolla, ajo",
    precio: "", imagen: "", categoria: "", etiquetas: "", disponible: "si"
  }
];
