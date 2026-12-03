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
| `line` | `#4A4A4A` | `#0B0B0B` tinta | Borde de las superficies: tarjetas, paneles, hojas, menús (en oscuro, lo bastante claro para separar `surface` de `bg`) |
| `control` | `#707070` | `#77725F` | Borde de campos, botones secundarios y controles (≥ 3:1 contra `bg`, `surface` y `surface2`) |
| `text` | `#F5F5F5` | `#111111` | Texto |
| `muted` | `#A3A3A3` | `#57534A` | Texto secundario |
| `label` | `#BDBDBD` | `#3F3C35` | Rótulos mono `// SECCIÓN` (más claros que `muted` en oscuro) |
| `accent` | `#C6FF3D` lima | `#3D6B00` verde oscuro | Texto destacado, controles pequeños (casillas, radios), subrayado de los enlaces y marca de lo elegido |
| `accent2` | `#8FBF1F` | `#5A8F0A` | Segundo tono de gráficos |
| `onAccent` | `#0B0B0B` | `#FFFFFF` | Texto sobre `accent` |
| `lime` | `#C6FF3D` | `#C6FF3D` | Relleno del botón principal y del icono de la entrada destacada en los dos temas, base del tinte de lo elegido y punto del aviso de demo |
| `onLime` | `#0B0B0B` | `#0B0B0B` | Texto sobre `lime` |
| `edge` | `#5A8F0A` oliva | `#0B0B0B` | Sombra dura de 3 px del botón principal y de lo destacado |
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
| `--link` (enlaces, botones fantasma, «Más opciones», «‹ Atrás») | `text` | `accent` (verde oscuro, AA) |
| `--link-line` (subrayado de los enlaces) | `accent` (lima) | `accent` (verde oscuro) |
| `--slash` (la doble barra de los rótulos `//`) | `accent2` | `accent` |
| `--sel-*` (lo elegido: segmento, ejemplo por tiempo, opción, fila marcada, pestaña activa) | `lime` al 7 % sobre `surface`, borde de 2 px en `accent` (lima) | `lime` al 32 % sobre `surface`, borde de 2 px en `accent` (verde oscuro) |
| `--sel-ink` (la ✓ y el icono de lo elegido) | `accent` | `accent` |
| `--row-sel` (fila marcada) | igual que `--sel-bg` | igual que `--sel-bg` |
| `--icon-*` (baldosa de los iconos de tarjeta y de las mezclas) | `surface2` con el icono en `text` | `surface2` con el icono en `text` |
| `--lift` (sombra dura de lo destacado) | `3px 3px 0` en `edge` (oliva); el borde de lo destacado (`--feature-line`), en `control` | `3px 3px 0` en tinta (`edge`); el borde, en `line` |
| `--tint-mix` (tinte del resultado con el color de la carátula) | 0 % (sin tinte) | 14 % |
| `--cover-line` (filo interior de las carátulas) | `text` al 8 % | tinta al 20 %, para que una carátula blanca no se funda con la tarjeta |
| `--bar` (barras de los gráficos) | lima | lima con filo de tinta |
| `--mark-*` (la palabra resaltada del titular del alta) | texto lima | relleno lima con texto negro |
| `--card-bw` (grosor del borde de superficie) | 1 px | 1,5 px |

## Logo

Tres naipes en abanico sobre negro a sangre: dos de contorno lima detrás (−18° y +18°) y uno relleno de lima delante con
una X negra. Solo `#0B0B0B` y `#C6FF3D`. Se genera con `npm run icons` (`scripts/make-icons.mjs`); no se edita a mano.

## Uso correcto

- Lima sobre negro, o negro sobre lima. En tema claro la lima nunca es texto (no llega a AA sobre claro): es relleno,
  siempre con texto o icono de tinta. El texto verde del claro es `#3D6B00`.
- Relleno lima sólido solo en dos sitios: el botón principal (uno por pantalla) y el icono de la entrada destacada
  (`.card.feature`, una por pantalla). Nada más se rellena de lima, ni en el tema claro.
- Lima o `accent` como color de bloque solo en tres sitios: la acción principal, la marca y lo elegido (pestaña
  activa incluida). Lo demás es neutro, también al pasar, al enfocar y al pulsar: iconos de tarjeta, chips, botones
  secundarios, números de paso, contadores y cifras de los deslizadores van en `text` o `muted` sobre `surface2`.
- Los enlaces se distinguen por el subrayado (`--link-line`), no por el color del texto: en oscuro el texto es
  `text` con la raya en lima.
- Lo elegido es igual en los dos temas (`--sel-*`): tinte de lima sobre la superficie, borde de 2 px en `accent` y una
  marca ✓ (`.sel-mark`, en `--sel-ink`) en segmentos y ejemplos por tiempo; en filas y opciones la marca es su casilla
  o su radio. Las filas marcadas llevan además un filete de 3 px en `--sel-line` a la izquierda. Así lo elegido no
  depende solo del color y nunca se confunde con el botón principal.
- Los iconos de tarjeta van en una baldosa neutra (`--icon-*`) con el icono en `text`. El aviso de demo es neutro.
- Sombra dura (`--lift`) solo en el botón principal y en lo destacado de cada pantalla: la última baraja de Inicio, la
  entrada destacada (`.card.feature`) y la muestra del alta. En oscuro es oliva (`edge`) y en claro, de tinta.
  Al pasar el ratón, tarjetas y mezclas cambian el borde a `text`; no suben ni ganan sombra.
- Tema claro: fondo hueso, tarjetas blancas con borde de tinta (`line`). Nada lavado ni pálido.
- Fondo liso e igual en todas las pestañas. En claro, solo la pantalla de resultado se tiñe, arriba y muy suave, del
  color de la carátula de su música; en oscuro no se tiñe (el tinte sobre negro sale marrón).
- Las carátulas llevan un filo interior de 1 px (`--cover-line`) para no fundirse con la tarjeta.
- Casillas y radios propios (24 px, borde de 2 px en `control`, ≥ 3:1 en los dos temas): marcados, relleno `accent`
  con la ✓ o el punto en `onAccent`. En modo de alto contraste vuelven los del sistema.
- Los desplegables (`<select>`) son el campo de la app: borde `control`, fondo `bg` y un chevron fino en `text`.
  Donde el navegador admite `appearance: base-select`, también la lista: `surface`, borde `line`, opciones de 44 px
  y la ✓ de la elegida en `accent`. Siguen siendo el `<select>` nativo.

## Tipografía

Tres familias autoalojadas en `css/fonts/` (licencia SIL OFL 1.1, con su texto al lado), solo el subconjunto latino,
`font-display: swap` y en la caché del service worker. `index.html` y la guía precargan las dos primeras; la mono no
(solo sale en rótulos pequeños). Nada se carga de otros orígenes.

| Familia | Archivo | Uso |
|---|---|---|
| Bricolage Grotesque (variable, `opsz` y peso 200-800) | `bricolage-grotesque.woff2` | Titulares, nombres de playlist, títulos de tarjeta, botón grande y cifras grandes |
| Instrument Sans (variable, peso 400-700) | `instrument-sans.woff2` | Texto, campos, botones normales y navegación |
| IBM Plex Mono 500 | `ibm-plex-mono-500.woff2` | Rótulos `// SECCIÓN`, recuentos y metadatos |

Escala (tokens `--fs-*`, en `rem`): 13 · 14 · 16 · 18 · 22 · 28→36 · 32→44 px. Las dos últimas crecen con la pantalla
(`clamp`): el titular de pantalla mide 32 px en el móvil y 44 px en escritorio. Cuerpo a 16 px y nada de lo que
informa (pestañas, recuentos, metadatos, duraciones, ejes, avisos) por debajo de 14 px. Los 13 px (`--fs-xs`) quedan
solo para la muestra decorativa del alta, el aviso legal del pie del alta y los segmentos de periodo de Tu
resumen en pantallas de menos de 375 px. Pesos: 400 el texto, 500 nombres de fila, 600 énfasis y botones, 700 titulares. Los titulares grandes, con
`letter-spacing: -.02em` como mucho (más cerrado, «¿Q» se toca).

Tres niveles de rótulo, cada uno para lo suyo:

- **Título de sección** (`h2.q-title`): las preguntas y apartados que guían una decisión en un formulario («¿Cuánto?»,
  «¿Dónde barajar?», «Origen», «Ordenar por», «Destino»…). Bricolage 600 a 18 px, en `text`.
- **Rótulo de catálogo** (`h2`): agrupa tarjetas o listas («// HERRAMIENTAS», «// MEZCLAS GUARDADAS», «// CANCIONES»).
  IBM Plex Mono en mayúsculas a 14 px (`--fs-label`), `letter-spacing: .06em` (`--track-label`), en `label` (AA en
  los dos temas), con la doble barra en lima (oscuro) o verde oscuro (claro). Los antetítulos mono (el de la última
  baraja, «Paso 2 de 3», «✓ Listo») usan los mismos dos tokens.
- **Metadatos** (`.row-meta`, ejes): mono a 14 px en `muted`.
- **Ejemplo de los campos** (`::placeholder`): en `muted`, nunca el gris del navegador (≥ 4,5:1 en los dos temas).

En el escritorio (≥ 1024 px) el texto que informa (subtítulos de tarjeta, notas, fechas, destino) sube a 15 px y el
titular del alta mide `clamp(48px, 4.2vw, 64px)`.

## Espacio, radios y disposición

- Espaciado en pasos de 4 px: `--s-1` … `--s-8` = 4, 8, 12, 16, 24, 32, 48 y 64 px.
- Radios: `--r-1` 4 px (carátulas), `--r-2` 10 px (botones y campos), `--r-3` 16 px (tarjetas, hojas), `--r-pill`.
- Superficies: borde en `line` (1 px en oscuro, 1,5 px de tinta en claro). Sin sombra difusa salvo en lo que flota
  (hojas, avisos, menús); lo destacado lleva la sombra dura `--lift`. Nada de bordes discontinuos.
- Todo lo que lleva sombra dura de 3 px deja 3 px de margen a la derecha para no salirse del margen lateral.
- Móvil: una columna de 40rem como máximo, la cabecera opaca arriba (nada se lee a través de ella) y la barra de
  pestañas abajo, opaca, en `surface`.
- En el móvil, las barras de acción fijas van pegadas encima de las pestañas: un solo bloque fijo con la misma
  superficie y una sola línea arriba. Hay tres y como mucho se ve una: la de Barajar (el destino en 13 px, en una línea o dos si no cabe, nunca
  cortado, con «Cambiar destino» al lado, y el botón de 48 px, a 8 px de las pestañas; como mucho 112 px), la de «Editar
  canciones» del resultado (lo quitado, «Editando · 2 quitadas», con «Deshacer» y «Terminar» de 44 px) y «Compartir
  imagen» de Tu top. La app publica la altura real de la que
  se ve en `--cta-h`; `--dock` (pestañas + área segura + barra) es lo que reservan el contenido, el scroll del foco y
  los avisos flotantes. `tests/e2e/dock.spec.mjs` comprueba que no se solapa a 390 × 844 y 320 × 667.
- Los avisos que confirman algo (reproducción, enlace copiado) flotan encima de ese bloque, con el borde izquierdo en
  `accent`, sin mover el contenido, y se cierran con ×. Los que piden una decisión van en línea, junto a su acción.
- La franja de la demo, en el móvil, se recoge al bajar y vuelve al subir; recogida, la cabecera lleva la etiqueta
  «Demo» junto a la marca. Si la etiqueta no cabe sin tocar «Conectar mi Spotify», la franja no se recoge.
- Ningún botón corta su texto con «…»: si no cabe en una línea, pasa a dos o a una fila propia (`flex-wrap` con
  `min-width: fit-content`). Lo comprueba `tests/e2e/usabilidad.spec.mjs` a 320, 390 y 1440 px.
- Los ejemplos por tiempo, en el móvil, van en una sola fila que se desliza (`.presets`, 48 px de alto, sin barra de
  scroll en táctil) y sangran hasta el borde de la pantalla; el elegido se desplaza hasta verse entero.
- Descubrir y Más tienen tres pesos: la entrada destacada (`.card.feature`), baldosas compactas en rejilla (`.tile`,
  dos por fila en el móvil y tres en el escritorio de Más; `.tile.wide` a lo ancho) y, para la cuenta y la app, filas
  de lista sin tarjeta (`.list-row`: icono, texto y flecha, con una línea entre filas; «Deshacer último cambio» tiene
  la suya y lleva a su apartado de Ajustes). Toda tarjeta que abre otra
  pantalla lleva la flecha (`.card-chevron`).
- Las baldosas de una misma rejilla miden lo mismo (la más alta manda; en el escritorio, 148 px como mínimo, con el
  icono de 44 px) y llevan la flecha en el mismo sitio: abajo a
  la derecha en el móvil; en el escritorio, a la altura del centro del icono (en Descubrir, con textos de una línea,
  todo centrado en vertical). Las anchas y la destacada, con la flecha centrada.
- Una tarjeta destacada (`.card.feature`) ocupa toda la fila de su rejilla; como mucho una por pantalla. En Más, la
  prueba de aleatoriedad va después de las herramientas como fila destacada (`.card.promo`, de 56 a 72 px, borde
  `--feature-line` y sombra `--lift`) con un gráfico en miniatura en lugar del icono.
- Escritorio (≥ 1024 px): pestañas en la cabecera (la activa, una pastilla `--sel-*`), área de trabajo de `--work`
  (70rem) y **un solo borde izquierdo**: el del logo de la cabecera. Todos los títulos y contenidos empiezan ahí.
  Inicio en rejilla 7/5 (la última baraja con carátula de 200 px y la parte de la derecha para título y acciones; las
  mezclas a la derecha, con la primera a la altura de la última baraja) y, debajo, una fila de Atajos (`.home-quick`,
  cuatro baldosas que abren pantallas que ya existen; solo en el escritorio), Barajar
  con la biblioteca a la izquierda y las opciones y la acción en un panel fijo a la derecha que empieza a la altura del
  título, Descubrir con sus dos grupos lado a lado en filas
  de la misma altura, Más con las herramientas en tres columnas, y el resultado ancho con su cabecera fija al lado de
  la lista, que no pasa de 45rem. Las pantallas de una sola tarea usan una columna de lectura (`--read`, 44rem)
  alineada a la izquierda; solo el asistente de alta va centrado; Tu top en una imagen (controles y Compartir a la izquierda y la imagen de 400 px centrada a la derecha; en el móvil, la
  imagen mide como mucho 360 px de alto y «Ampliar» la abre en un diálogo) y «¿Es aleatorio
  de verdad?» (los dos gráficos al 50 % y el texto en `--read`) usan todo el ancho. El alta usa el mismo ancho, centrada
  en vertical: texto y elección a la izquierda y la muestra a la derecha.

## Botones

Un solo juego en toda la app y en los dos temas. Todos con foco visible (anillo de 3 px en `focus`, que sigue la forma
del elemento; en la barra de pestañas del móvil, por dentro del botón para que no se corte) y desactivados al 40 % de
opacidad.

| Tipo | Clase | Aspecto | Alto |
|---|---|---|---|
| Principal | `.btn.primary` | Relleno `lime`, texto y borde `onLime`, sombra dura de 3 px en `edge` (oliva en oscuro, tinta en claro); sube al pasar y se hunde al pulsar | 48 px |
| Principal grande | `.btn.primary.big` | Igual, a todo el ancho (menos los 3 px de la sombra) y en Bricolage 700 | 56 px |
| Secundario fuerte | `.btn.big.strong` | Contorno de 2 px en `text`; la segunda opción cuando hay dos caminos (alta) | 56 px |
| Secundario | `.btn` | Contorno de 1,5 px en `control`, fondo transparente; al pasar, `surface2` y borde `text` | 48 px (44 con `.small`) |
| Fantasma | `.btn.ghost` | Solo texto en `--link`, subrayado (en el texto, no en el icono ni en la flecha) | 48 px |
| Peligro | `.btn.danger` | Contorno y texto `danger` | 48 px |
| Icono | `.icon-btn` | Sin borde, 44 × 44 px | 44 px |

## Iconos

Un solo sistema: SVG de trazo propios en una rejilla de 24 px, trazo de 2 px con puntas y uniones redondeadas, en
`currentColor` (`ICONS` e `icon()` en `js/app.js`). Nada de emoji ni glifos de texto (▶, ›) como iconos en botones:
cambian con cada sistema y rompen el trazo; «Reproducir ahora» lleva el icono `play`. Los ejemplos por tiempo (trayecto, gym, correr, viaje, dormir, a medida) y las mezclas usan iconos de este
juego; el emoji solo aparece si lo escribe el usuario en un nombre.

Un concepto, un icono, y ningún icono para dos conceptos (`PANEL_ICON` asigna el de cada pantalla):

- `shuffle` es la acción de barajar; nunca el tipo de una mezcla. Una mezcla enseña su tipo: `layers` si junta
  playlists o el icono de su ejemplo por tiempo.
- `compass` solo en la pestaña Descubrir; sus entradas usan `album` (Más de tus álbumes), `calendar` (Olvidadas),
  `image` (Tu top en una imagen) y `trophy` (Tu top en una playlist).
- `close` es la × que borra la búsqueda de la lista de playlists; la del navegador se oculta.

## Inicio y mezclas

- Cada mezcla guardada es una fila pulsable entera (baraja al tocarla) con un botón redondo de barajar de 44 px a la
  vista (contorno en `control` e icono en `text`; al pasar, lima). El anillo de foco rodea la fila entera. Atajo de Siri, editar y borrar van en «⋯»: un popover con botones, anclado a su
  botón con anclaje CSS (o una hoja abajo si el navegador no lo tiene), que se cierra con Esc o tocando fuera.
- «Activar agitar para barajar» es un botón pequeño con su icono, alineado con las tarjetas.
- En el móvil, bajo la última baraja y antes de las mezclas, una fila de dos baldosas mini (`.home-quick-mini`: «Por
  tiempo» y «¿Es aleatorio?») con el mismo componente que los Atajos del escritorio, que allí no se ve.

## Resultado

- Lo mismo en Barajar, Novedades, Más de tus álbumes y Olvidadas: título, datos y acciones. «Reproducir ahora»
  (principal) a todo el ancho y, debajo, las demás a partes iguales con icono y texto (`.result-tools`); si una no
  cabe entera, baja a una fila propia.
- Cada canción lleva su número de orden en mono (`label`, con ceros: 01, 02…; las quitadas no cuentan) a la izquierda
  y, si ya se conoce, su duración (m:ss, mono) a la derecha. El número es decorativo para lectores de pantalla.
- Quitar canciones solo dentro del modo «Editar canciones», igual en el móvil y en el escritorio; el aviso de guardado
  y «Deshacer» van junto a la lista (en el móvil, en la barra fija de la edición). La × (`.track-remove`) es un círculo
  de 32 px con borde dentro de una zona de 44 × 44, separada de la duración; al pasar o pulsar se tiñe de `danger`.
  «Terminar» (el mismo botón pulsado) lleva contorno y no subrayado.

## Alta

Marca pequeña, un titular de beneficio de 32-36 px («Tus playlists, barajadas **de verdad**.», con la palabra
resaltada por `--mark-*`), una entradilla de una frase y la elección, que en el móvil cabe en la primera pantalla.
Después, una muestra decorativa de lo que hace la app (naipes con carátulas inventadas y una playlist barajada con
canciones y artistas inventados en texto; HTML y SVG propios, nada de Spotify). La primera vez, «Probar la demo» es
la acción principal y «Configurar con mi Spotify» la secundaria fuerte; si ya empezaste a configurar, al revés.
Debajo, los enlaces de ayuda juntos y con el mismo estilo. En el asistente solo queda el paso: sin titular,
entradilla ni muestra, y en una columna, centrada en el escritorio. En el escritorio el paso 1 no tiene nada que
hacer y enseña «Lo que viene». El paso 2 son tres bloques numerados (abrir Spotify for Developers, rellenar el
formulario, copiar el Client ID); el formulario es una lista «campo → valor» con el nombre del campo tal cual sale en
Spotify (mono, en inglés) y una glosa en español, y un botón «Copiar» en cada valor que se escribe. En ese paso el
botón de avanzar dice «Ya tengo mi Client ID». A la vista solo van los campos que hay que escribir exactamente
(Redirect URIs, la API y las condiciones); nombre, descripción y web se pliegan en «Ver todos los campos». Todos los
«Copiar» miden lo mismo (≥ 44 px) y van a la derecha de su valor. La guía (`guia/`, `guide/`) repite los mismos
bloques y campos.

En el móvil, «Atrás» y el avance del asistente van en una barra fija abajo (el mismo sistema `--cta-h` que las
barras de acción), para que avanzar siempre esté a mano. El paso 1 pasado desde el navegador sale «Omitido», no
«Hecho»; en el escritorio sale «Opcional» con una línea que dice por qué. La etiqueta «Este dispositivo» va en su
propia línea, encima del nombre de la plataforma.

Pie del alta y del asistente: un solo bloque de ayuda con sus enlaces alineados (en el escritorio, en una fila), y
debajo una línea con el aviso legal a 13 px y el idioma en una pastilla compacta (`.lang-pill`, el `<select>` nativo
con su etiqueta accesible).

## Uso incorrecto

- Colores fuera de la paleta, incluidos los de la marca antigua (índigo, coral, ámbar, crema).
- Lima sobre blanco para texto, o el logo sobre un fondo que no sea negro.
- Deformar, girar o recolorear el logo.
- Parecerse a Spotify: nada de su verde (`#1DB954`, `#1ED760`), su logo dentro del nuestro ni círculos con ondas. Su
  logo oficial solo aparece sin modificar (`icons/spotify/`, con el hash fijado en un test) como atribución junto a
  carátulas y metadatos suyos, nunca como parte de la marca de Shuffl.
