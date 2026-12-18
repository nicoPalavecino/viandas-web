# Web de Viandas — cómo ponerla en marcha

## Archivos
| Archivo | Para qué sirve | ¿Lo tocás? |
|---|---|---|
| `config.js` | Nombre, WhatsApp, link de la planilla, envío/retiro | Ya está cargado; solo falta el link de la planilla |
| `plantilla-menus.csv` | Copia de respaldo de los menús | No hace falta |
| `index.html`, `styles.css`, `app.js` | La web (colores en `styles.css`, al principio) | No hace falta |
| `img/` | Logo e ícono de la pestaña | Reemplazá los archivos con el mismo nombre si cambiás el logo |

---

## Paso 1 — Conectar la planilla de menús (2 minutos, una sola vez)
Ya está creada en tu Google Drive, en la carpeta **"Las viandas de Nico - Web"**:
- **Menús - Las viandas de Nico** (planilla)
- **Fotos de menús** (carpeta para subir las fotos)

1. Abrí la planilla y completá la columna **precio** (las celdas amarillas son precios que faltan; mientras tanto la web muestra "A consultar").
2. **Archivo → Compartir → Publicar en la web** → en el primer menú elegí la hoja **Menús**, en el segundo **Valores separados por comas (.csv)** → **Publicar**.
3. Copiá el link (termina en `output=csv`) y pegalo en `config.js`, en `sheetCsvUrl: ""` (entre las comillas). O pasámelo y lo pongo yo.

Tus datos (nombre, WhatsApp, envío y retiro) ya están cargados en `config.js`.

### Columnas de la planilla (dejá la primera fila tal cual)
| Columna | Qué poner |
|---|---|
| `nombre` | Nombre del menú (no repetir) |
| `descripcion` | Texto corto |
| `ingredientes` | Separados por coma: `pollo, papa, crema` |
| `precio` | Solo el número: `6500` |
| `imagen` | Link a la foto (ver abajo) |
| `categoria` | Ej. `Clásicos`, `Livianos`, `Veggie`. Se crean los filtros solos |
| `etiquetas` | Opcional, separadas por coma: `Vegano, Sin TACC` |
| `disponible` | `si` o `no` (con `no` se muestra como "Sin stock" y no se puede pedir) |
| `destacado` | `si` para mostrarlo como **promo destacada arriba de todo**; `no` para los menús normales |
| `precio_anterior` | Opcional. Precio sin descuento: se muestra tachado junto a "Ahorrás $X" |
| `nuevo` | `si` para mostrarlo arriba en "¡Nuevos en el menú!" (sigue entrando en el descuento por cantidad); `no` para que vaya en "Siguen en el menú" |

### Promociones
- Para crear una promo (por ejemplo un combo), agregá una fila con `destacado` = `si`, su `precio` con descuento y, si querés, el `precio_anterior` tachado. En `ingredientes` poné qué incluye.
- Para **terminar una promo**, poné `disponible` = `no`: desaparece de la web.

**Agregar un menú** = agregar una fila. **Sacarlo** = borrar la fila (o poner `no` en disponible).
Los cambios aparecen en la web en unos **5 minutos** (es la demora de Google al publicar). Podés editar desde la app de Google Sheets del celular.

### Fotos
- **Google Drive (lo más fácil):** subí la foto a la carpeta **Fotos de menús** → clic derecho → **Compartir** → "Cualquier persona con el enlace" → **Copiar vínculo** → pegalo en la columna `imagen`. La web lo convierte sola.
- También sirve cualquier link directo a una imagen (Imgur, tu Instagram no sirve).
- Recomendado: fotos horizontales, de menos de 1 MB.

### Horario de pedidos (pestaña "Ajustes")
La web abre y cierra los pedidos sola según el horario, con la hora de Argentina (no depende del reloj del celular del cliente). Fuera de horario el menú se sigue viendo, pero no se puede enviar el pedido: aparece un aviso y un botón "Avisame cuando abran" que abre tu WhatsApp.

| clave | qué hace |
|---|---|
| `estado_pedidos` | `automatico` (abre y cierra solo), `cerrado` (cierra ya, por ejemplo si te quedaste sin ingredientes) o `abierto` (abre fuera de horario) |
| `abre` / `cierra` | Día y hora, ej. `viernes 09:00` y `domingo 23:00` |
| `dia_cocina` / `dia_entrega` | Se muestran en la web y en el pedido ("Pedido semana del 14/12 · Entrega martes 15/12") |
| `mensaje_cerrado` | Opcional, reemplaza el aviso de cerrado (vacaciones, feriados) |
| `descuento_por_cantidad` | Descuento por vianda según cuántas lleve, combinando menús. Ej. `2:250, 3:500` con viandas de $8.500 → 2 a $8.250 c/u y 3 o más a $8.000 c/u. Vacío = sin descuento. No se aplica a promos destacadas |

Para que la web lea esta pestaña tiene que estar publicada (Archivo → Compartir → Publicar en la web → hoja **Ajustes** → .csv) y su link cargado en `ajustesCsvUrl` dentro de `config.js`. Mientras no esté, se usa el horario de `config.js`.

## Paso 2 — Publicar la web gratis
**Opción rápida: Netlify**
1. Entrá a [app.netlify.com/drop](https://app.netlify.com/drop) (creá una cuenta gratis).
2. Arrastrá la carpeta del proyecto completa (o mejor: *Add new site → Import from GitHub* y elegí este repositorio, así cada cambio se publica solo).
3. Listo: te da un link tipo `https://algo.netlify.app`. Podés cambiarle el nombre en *Site settings* o conectar un dominio propio.

Como los menús salen de la planilla, **no vas a tener que volver a subir la web** para cambiar menús, precios o fotos. Solo si cambiás `config.js`.

## Cómo llega el pedido
El cliente arma el carrito, completa nombre y entrega, toca **Enviar pedido por WhatsApp**, y se abre WhatsApp con un mensaje así listo para mandarte:
```
¡Hola! Quiero hacer un pedido 🍲

• 2 x Bowl veggie — $ 12.000
• 1 x Tallarines con bolognesa — $ 5.800

*Total: $ 17.800*

👤 Nombre: Ana
🛵 Envío a: Av. Siempre Viva 742
```
