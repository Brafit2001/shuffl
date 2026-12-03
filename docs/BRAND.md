# Marca de Shuffl

## Nombre

- La app se llama **Shuffl**, sin «e» final y con mayúscula inicial. En código, claves y URLs: `shuffl`.
- Repo: `JuandelMazoVazquez/shuffl`. App: https://juandelmazovazquez.github.io/shuffl/
- Las playlists que crea terminan en «· Shuffl» (por ejemplo «Rock · Shuffl»).
- Hasta la v1.2.0 se llamó Baraja, y hasta la v1.4.0 el repo y la dirección eran `new-spoti`. Esos nombres solo
  quedan en el historial (CHANGELOG, DECISIONES, `docs/registro/`), en la migración que reconoce y quita las playlists
  antiguas (`js/targets.js`), en la migración de claves (`js/storage.js`) y en la página de redirección (`redirect/`).
  `tests/unit/palette.test.js` falla si aparecen en otro sitio.
- Nunca «Spotify» en el nombre, en el logo ni en el icono de la app.

## Paleta

Fuente única: [`js/brand.js`](../js/brand.js). `css/styles.css` repite los valores en sus variables (CSS no puede
importar JS) y un test comprueba que coinciden. Ningún archivo de la app, los iconos o los medios usa un color fuera de
esta tabla.

| Token | Oscuro (por defecto) | Claro | Uso |
|---|---|---|---|
| `bg` | `#0B0B0B` negro | `#FFFFFF` | Fondo de la página |
| `surface` | `#161616` | `#F4F6F0` | Tarjetas y paneles |
| `surface2` | `#1F1F1F` | `#E9EDE2` | Campos, filas, huecos sin carátula |
| `border` | `#2E2E2E` | `#D3D9C8` | Bordes decorativos: tarjetas, separadores |
| `control` | `#707070` | `#7D8571` | Borde de campos, botones secundarios y controles (≥ 3:1 contra `bg`, `surface` y `surface2`) |
| `text` | `#F5F5F5` | `#111111` | Texto |
| `muted` | `#A3A3A3` | `#5C5C5C` | Texto secundario |
| `accent` | `#C6FF3D` lima | `#3D6B00` verde oscuro | Enlaces, texto destacado, `//` de los rótulos y controles pequeños (casillas, radios) |
| `accent2` | `#8FBF1F` | `#5A8F0A` | Segundo tono de gráficos |
| `onAccent` | `#0B0B0B` | `#FFFFFF` | Texto sobre `accent` |
| `lime` | `#C6FF3D` | `#C6FF3D` | Relleno del botón principal en los dos temas y el punto del aviso de demo |
| `onLime` | `#0B0B0B` | `#0B0B0B` | Texto sobre `lime` |
| `edge` | `#F5F5F5` | `#0B0B0B` | Sombra dura de 3 px del botón principal |
| `danger` | `#FF8A80` | `#B42318` | Errores y acciones que borran |
| `focus` | `#C6FF3D` | `#3D6B00` | Anillo de foco |
| `GLOW` | `#1D2A06` | | Halo de los fondos de la cabecera, la social preview y el vídeo |

`manifest.webmanifest` usa `#0B0B0B` como `theme_color` y `background_color`, y `index.html` pone `theme-color` a
`#0B0B0B` en oscuro y `#FFFFFF` en claro.

## Logo

Tres naipes en abanico sobre negro a sangre: dos de contorno lima detrás (−18° y +18°) y uno relleno de lima delante con
una X negra. Solo `#0B0B0B` y `#C6FF3D`. Se genera con `npm run icons` (`scripts/make-icons.mjs`); no se edita a mano.

## Uso correcto

- Lima sobre negro, o negro sobre lima. En tema claro, el texto verde es `#3D6B00`, nunca la lima (no llega a AA sobre blanco).
- La lima, solo en la acción principal (un botón por pantalla). Avisos, selección y estados no la usan: el aviso de demo
  es neutro y una opción elegida se marca con tinta invertida (`text` sobre `bg`) o con el borde `accent`.
- Las carátulas llevan un filo interior de 1 px (`--cover-line`, tinta o blanco al 8-12 %) para no fundirse con la tarjeta.

## Tipografía

Tres familias autoalojadas en `css/fonts/` (licencia SIL OFL 1.1, con su texto al lado), solo el subconjunto latino,
`font-display: swap` y en la caché del service worker. `index.html` y la guía precargan las dos primeras; la mono no
(solo sale en rótulos pequeños). Nada se carga de otros orígenes.

| Familia | Archivo | Uso |
|---|---|---|
| Bricolage Grotesque (variable, `opsz` y peso 200-800) | `bricolage-grotesque.woff2` | Titulares, nombres de playlist, títulos de tarjeta, botón grande y cifras grandes |
| Instrument Sans (variable, peso 400-700) | `instrument-sans.woff2` | Texto, campos, botones normales y navegación |
| IBM Plex Mono 500 | `ibm-plex-mono-500.woff2` | Rótulos `// SECCIÓN`, recuentos y metadatos |

Escala (tokens `--fs-*`, en `rem`): 12 · 14 · 16 · 18 · 22 · 28→36 · 32→44 px. Las dos últimas crecen con la pantalla
(`clamp`): el titular de pantalla mide 32 px en el móvil y 44 px en escritorio. Cuerpo a 16 px y nada por debajo de
12 px. Pesos: 400 el texto, 500 nombres de fila, 600 énfasis y botones, 700 titulares. Los rótulos mono van en
mayúsculas a 12 px con `letter-spacing: .08em` y la doble barra en `accent`.

## Espacio, radios y disposición

- Espaciado en pasos de 4 px: `--s-1` … `--s-8` = 4, 8, 12, 16, 24, 32, 48 y 64 px.
- Radios: `--r-1` 4 px (carátulas), `--r-2` 10 px (botones y campos), `--r-3` 16 px (tarjetas, hojas), `--r-pill`.
- Superficies planas: tarjetas con borde de 1 px y sin sombra; la sombra solo en lo que flota (hojas, avisos).
  Nada de bordes discontinuos.
- Móvil: una columna de 40rem como máximo y la barra de pestañas abajo. Solo Barajar fija su acción: una barra con el
  resumen de lo elegido y el botón principal encima de las pestañas, sin listas con scroll propio debajo.
- Una tarjeta destacada (`.card.feature`) ocupa toda la fila de su rejilla; como mucho una por pantalla.
- Escritorio (≥ 1024 px): pestañas en la cabecera, área de trabajo de `--work` (70rem). Inicio en dos columnas (última
  baraja y mezclas), Barajar con la biblioteca a la izquierda y las opciones fijas a la derecha, Descubrir y Más en
  rejilla, y el resultado ancho con su cabecera fija al lado de la lista. Las pantallas de una sola tarea y la guía
  usan una columna de lectura (`--read`, 44rem).

## Botones

Un solo juego en toda la app y en los dos temas. Todos con foco visible (anillo de 3 px en `focus`) y desactivados al
40 % de opacidad.

| Tipo | Clase | Aspecto | Alto |
|---|---|---|---|
| Principal | `.btn.primary` | Relleno `lime`, texto y borde `onLime`, sombra dura de 3 px en `edge`; sube al pasar y se hunde al pulsar | 48 px |
| Principal grande | `.btn.primary.big` | Igual, a todo el ancho y en Bricolage 700 | 56 px |
| Secundario | `.btn` | Contorno de 1,5 px en `control`, fondo transparente; al pasar, `surface2` y borde `text` | 48 px (44 con `.small`) |
| Fantasma | `.btn.ghost` | Solo texto en `accent` | 48 px |
| Peligro | `.btn.danger` | Contorno y texto `danger` | 48 px |
| Icono | `.icon-btn` | Sin borde, 44 × 44 px; borrar en `danger` y separado de editar | 44 px |

## Uso incorrecto

- Colores fuera de la paleta, incluidos los de la marca antigua (índigo, coral, ámbar, crema).
- Lima sobre blanco para texto, o el logo sobre un fondo que no sea negro.
- Deformar, girar o recolorear el logo.
- Parecerse a Spotify: nada de su verde (`#1DB954`, `#1ED760`), su logo dentro del nuestro ni círculos con ondas. Su
  logo oficial solo aparece sin modificar (`icons/spotify/`, con el hash fijado en un test) como atribución junto a
  carátulas y metadatos suyos, nunca como parte de la marca de Shuffl.
