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
| `bg` | `#0B0B0B` negro | `#F3F0E6` hueso | Fondo de la página |
| `surface` | `#161616` | `#FFFFFF` | Tarjetas y paneles |
| `surface2` | `#1F1F1F` | `#E8E4D6` | Campos, filas, huecos sin carátula |
| `border` | `#2E2E2E` | `#D9D4C4` | Separadores y decoración (líneas entre filas, ejes) |
| `line` | `#3A3A3A` | `#0B0B0B` tinta | Borde de las superficies: tarjetas, paneles, hojas, menús |
| `control` | `#707070` | `#77725F` | Borde de campos, botones secundarios y controles (≥ 3:1 contra `bg`, `surface` y `surface2`) |
| `text` | `#F5F5F5` | `#111111` | Texto |
| `muted` | `#A3A3A3` | `#57534A` | Texto secundario |
| `label` | `#BDBDBD` | `#3F3C35` | Rótulos mono `// SECCIÓN` (más claros que `muted` en oscuro) |
| `accent` | `#C6FF3D` lima | `#3D6B00` verde oscuro | Texto destacado y controles pequeños (casillas, radios); en oscuro, también enlaces |
| `accent2` | `#8FBF1F` | `#5A8F0A` | Segundo tono de gráficos |
| `onAccent` | `#0B0B0B` | `#FFFFFF` | Texto sobre `accent` |
| `lime` | `#C6FF3D` | `#C6FF3D` | Relleno del botón principal en los dos temas y el punto del aviso de demo |
| `onLime` | `#0B0B0B` | `#0B0B0B` | Texto sobre `lime` |
| `edge` | `#5A8F0A` oliva | `#0B0B0B` | Sombra dura de 3 px del botón principal (y, en claro, de lo destacado) |
| `danger` | `#FF8A80` | `#B42318` | Errores y acciones que borran |
| `focus` | `#C6FF3D` | `#3D6B00` | Anillo de foco |
| `GLOW` | `#1D2A06` | | Halo de los fondos de la cabecera, la social preview y el vídeo |

`manifest.webmanifest` usa `#0B0B0B` como `theme_color` y `background_color`, y `index.html` pone `theme-color` a
`#0B0B0B` en oscuro y `#F3F0E6` en claro.

### Papeles que cambian con el tema

Sin colores nuevos: `css/styles.css` define encima de los tokens unos papeles (`var()` y mezclas) que cada tema
resuelve a su manera. Así el claro tiene carácter propio y el mismo lenguaje que el oscuro.

| Papel | Oscuro | Claro |
|---|---|---|
| `--link` (enlaces, botones fantasma, «Más opciones», «‹ Atrás») | lima | tinta, subrayado |
| `--sel-*` (lo elegido: segmento, ejemplo por tiempo, pestaña activa) | tinte de lima con borde lima | relleno lima, borde y texto de tinta |
| `--row-sel` (fila marcada, opción elegida) | lima al 11 % | lima al 55 % sobre blanco |
| `--icon-*` (cuadro de los iconos de tarjeta) | `surface2` con el icono en lima | lima con borde e icono de tinta |
| `--lift` (sombra dura de lo destacado) | ninguna | `3px 3px 0` en tinta |
| `--bar` (barras de los gráficos) | lima | lima con filo de tinta |
| `--mark-*` (la palabra resaltada del titular del alta) | texto lima | relleno lima con texto negro |
| `--card-bw` (grosor del borde de superficie) | 1 px | 1,5 px |

## Logo

Tres naipes en abanico sobre negro a sangre: dos de contorno lima detrás (−18° y +18°) y uno relleno de lima delante con
una X negra. Solo `#0B0B0B` y `#C6FF3D`. Se genera con `npm run icons` (`scripts/make-icons.mjs`); no se edita a mano.

## Uso correcto

- Lima sobre negro, o negro sobre lima. En tema claro la lima nunca es texto (no llega a AA sobre claro): es relleno,
  siempre con texto o icono de tinta. El texto verde del claro es `#3D6B00`.
- Como botón, la lima es solo de la acción principal (un botón por pantalla). Como relleno o tinte marca lo elegido y
  lo activo (`--sel-*`): pestaña activa, segmento, ejemplo por tiempo, fila marcada y el botón redondo de barajar de
  cada mezcla. El aviso de demo es neutro.
- Tema claro: fondo hueso, tarjetas blancas con borde de tinta (`line`) y la misma sombra dura del botón principal en
  lo destacado (la última baraja, la tarjeta de la prueba, la barra de Barajar en escritorio). Nada lavado ni pálido.
- Fondo liso e igual en todas las pestañas. Solo la pantalla de resultado se tiñe, arriba y muy suave, del color de
  la carátula de su música.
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
12 px. Pesos: 400 el texto, 500 nombres de fila, 600 énfasis y botones, 700 titulares. Los titulares grandes, con
`letter-spacing: -.02em` como mucho (más cerrado, «¿Q» se toca).

Tres niveles de rótulo, cada uno para lo suyo:

- **Título de sección** (`h2.q-title`): las preguntas y apartados que guían una decisión en un formulario («¿Cuánto?»,
  «¿Dónde barajar?», «Origen», «Ordenar por», «Destino»…). Bricolage 600 a 18 px, en `text`.
- **Rótulo de catálogo** (`h2`): agrupa tarjetas o listas («// HERRAMIENTAS», «// MEZCLAS GUARDADAS», «// CANCIONES»).
  IBM Plex Mono en mayúsculas a 13 px, `letter-spacing: .08em`, en `label`, con la doble barra en lima (oscuro) o
  verde oscuro (claro).
- **Metadatos** (`.row-meta`, ejes): mono a 12-13 px en `muted`.

## Espacio, radios y disposición

- Espaciado en pasos de 4 px: `--s-1` … `--s-8` = 4, 8, 12, 16, 24, 32, 48 y 64 px.
- Radios: `--r-1` 4 px (carátulas), `--r-2` 10 px (botones y campos), `--r-3` 16 px (tarjetas, hojas), `--r-pill`.
- Superficies: borde en `line` (1 px en oscuro, 1,5 px de tinta en claro). Sin sombra difusa salvo en lo que flota
  (hojas, avisos, menús); lo destacado lleva la sombra dura `--lift` (solo en claro). Nada de bordes discontinuos.
- Todo lo que lleva sombra dura de 3 px deja 3 px de margen a la derecha para no salirse del margen lateral.
- Móvil: una columna de 40rem como máximo y la barra de pestañas abajo. Solo Barajar fija su acción: una barra con el
  resumen de lo elegido y el botón principal encima de las pestañas, sin listas con scroll propio debajo.
- Una tarjeta destacada (`.card.feature`) ocupa toda la fila de su rejilla; como mucho una por pantalla.
- Escritorio (≥ 1024 px): pestañas en la cabecera (la activa, una pastilla `--sel-*`), área de trabajo de `--work`
  (70rem) y **un solo borde izquierdo**: el del logo de la cabecera. Todos los títulos y contenidos empiezan ahí.
  Inicio en dos columnas iguales (última baraja y mezclas), Barajar con la biblioteca a la izquierda y las opciones
  fijas a la derecha, Descubrir con sus dos grupos lado a lado, Más en rejilla de tres, y el resultado ancho con su
  cabecera fija al lado de la lista. Las pantallas de una sola tarea usan una columna de lectura (`--read`, 44rem)
  alineada a la izquierda, nunca centrada. El alta usa el mismo ancho: texto y elección a la izquierda y la muestra a
  la derecha.

## Botones

Un solo juego en toda la app y en los dos temas. Todos con foco visible (anillo de 3 px en `focus`) y desactivados al
40 % de opacidad.

| Tipo | Clase | Aspecto | Alto |
|---|---|---|---|
| Principal | `.btn.primary` | Relleno `lime`, texto y borde `onLime`, sombra dura de 3 px en `edge` (oliva en oscuro, tinta en claro); sube al pasar y se hunde al pulsar | 48 px |
| Principal grande | `.btn.primary.big` | Igual, a todo el ancho (menos los 3 px de la sombra) y en Bricolage 700 | 56 px |
| Secundario fuerte | `.btn.big.strong` | Contorno de 2 px en `text`; la segunda opción cuando hay dos caminos (alta) | 56 px |
| Secundario | `.btn` | Contorno de 1,5 px en `control`, fondo transparente; al pasar, `surface2` y borde `text` | 48 px (44 con `.small`) |
| Fantasma | `.btn.ghost` | Solo texto en `accent` | 48 px |
| Peligro | `.btn.danger` | Contorno y texto `danger` | 48 px |
| Icono | `.icon-btn` | Sin borde, 44 × 44 px | 44 px |

## Iconos

Un solo sistema: SVG de trazo propios en una rejilla de 24 px, trazo de 2 px con puntas y uniones redondeadas, en
`currentColor` (`ICONS` e `icon()` en `js/app.js`). Nada de emoji como iconos: cambian con cada sistema y rompen el
trazo. Los ejemplos por tiempo (trayecto, gym, correr, viaje, dormir, a medida) y las mezclas usan iconos de este
juego; el emoji solo aparece si lo escribe el usuario en un nombre.

## Inicio y mezclas

- Cada mezcla guardada es una fila pulsable entera (baraja al tocarla) con un botón redondo de barajar de 44 px a la
  vista (`--sel-*`; al pasar, lima). Atajo de Siri, editar y borrar van en «⋯»: un popover con botones, anclado a su
  botón con anclaje CSS (o una hoja abajo si el navegador no lo tiene), que se cierra con Esc o tocando fuera.
- «Activar agitar para barajar» es un botón pequeño con su icono, alineado con las tarjetas.

## Alta

Marca pequeña, un titular de beneficio de 32-36 px («Tus playlists, barajadas **de verdad**.», con la palabra
resaltada por `--mark-*`), el texto de siempre como entradilla y una muestra decorativa de lo que hace la app
(naipes con carátulas inventadas y un resultado en otro orden; HTML y SVG propios, nada de Spotify). La primera vez,
«Probar la demo» es la acción principal y «Configurar con mi Spotify» la secundaria fuerte; si ya empezaste a
configurar, al revés. Debajo, los enlaces de ayuda juntos y con el mismo estilo.

## Uso incorrecto

- Colores fuera de la paleta, incluidos los de la marca antigua (índigo, coral, ámbar, crema).
- Lima sobre blanco para texto, o el logo sobre un fondo que no sea negro.
- Deformar, girar o recolorear el logo.
- Parecerse a Spotify: nada de su verde (`#1DB954`, `#1ED760`), su logo dentro del nuestro ni círculos con ondas. Su
  logo oficial solo aparece sin modificar (`icons/spotify/`, con el hash fijado en un test) como atribución junto a
  carátulas y metadatos suyos, nunca como parte de la marca de Shuffl.
