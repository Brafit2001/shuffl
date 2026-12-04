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
| `bg` | `#121212` | `#F5F5F0` hueso | Fondo de la página |
| `surface` | `#181818` | `#FFFFFF` | Tarjetas y paneles (se ven por su relleno, sin borde) |
| `surface2` | `#1F1F1F` | `#ECEDE5` | Campos, chips, segmentos, huecos sin carátula |
| `hover` | `#292929` | `#E7E9DE` | Fondo de filas, tarjetas y controles neutros al pasar el puntero; en oscuro, superficie de lo que flota |
| `pressed` | `#333333` | `#DBDFCF` | Lo mismo al pulsar |
| `selected` | `#242D15` | `#E8F4CF` | Fondo de una fila u opción marcada |
| `border` | `#292929` | `#DDDFD5` | Decoración: rejilla de los gráficos, separadores del asistente |
| `control` | `#858585` | `#6B7062` | Límite de campos, botones secundarios, casillas y contorno del botón lima en claro (≥ 3:1 contra `bg`, `surface`, `surface2`, `hover` y, en claro, la lima) |
| `text` | `#FFFFFF` | `#141510` | Texto; relleno de chips y segmentos elegidos |
| `muted` | `#B3B3B3` | `#575B50` | Texto secundario, metadatos y ejemplo de los campos |
| `accent` | `#C6FF3D` lima | `#3D6B00` verde oscuro | Texto destacado, controles pequeños (casillas, radios), subrayado de los enlaces, progreso |
| `onAccent` | `#0B0B0B` | `#FFFFFF` | Texto sobre `accent` |
| `lime` | `#C6FF3D` | `#C6FF3D` | Relleno del botón principal y del icono de la entrada destacada en los dos temas y punto del aviso de demo |
| `limeHover` / `limePress` | `#D4FF6D` / `#AFDF36` | igual | El botón principal al pasar y al pulsar |
| `onLime` | `#0B0B0B` | `#0B0B0B` | Texto sobre `lime`; el negro del logo y de las portadas |
| `danger` | `#FF8A80` | `#B42318` | Errores y acciones que borran |
| `focus` | `#C6FF3D` | `#3D6B00` | Anillo de foco |
| `GLOW` | `#1D2A06` | | Halo de los fondos de la cabecera, la social preview y el vídeo |

`manifest.webmanifest` usa `#121212` como `theme_color` y `background_color`, y `index.html` pone `theme-color` a
`#121212` en oscuro y `#F5F5F0` en claro.

### Papeles que cambian con el tema

Sin colores nuevos: `css/styles.css` define encima de los tokens unos papeles (`var()` y mezclas) que cada tema
resuelve a su manera.

| Papel | Oscuro | Claro |
|---|---|---|
| `--link` (enlaces, botones fantasma, «Más opciones») | `text` | `accent` (verde oscuro, AA) |
| `--link-line` (subrayado de los enlaces) | `accent` (lima) | `accent` (verde oscuro) |
| `--float` / `--float-hover` (hojas, menús ⋯, avisos y su fila al pasar) | `hover` / `pressed` | `surface` / `hover` |
| `--foot` (pestañas y barras fijas del móvil, y el final de su degradado) | `#0B0B0B` | `bg` |
| `--primary-line` (contorno del botón lima) | transparente | `control` |
| `--veil` (velo detrás de las hojas) | negro al 60 % | negro al 40 % |
| `--tint-mix` (tinte del resultado con el color de la carátula) | 16 % (`control` ≥ 3:1 con la carátula más clara) | 10 % (AA para los enlaces `accent`) |
| `--cover-line` (filo interior de las carátulas) | blanco al 8 % | tinta al 20 %, para que una carátula blanca no se funda con la tarjeta |
| `--bar` (barras de los gráficos) | lima | lima con filo en `text` |

## Logo

Tres naipes en abanico sobre negro a sangre: dos de contorno lima detrás (−18° y +18°) y uno relleno de lima delante con
una X negra. Solo `#0B0B0B` y `#C6FF3D`. Se genera con `npm run icons` (`scripts/make-icons.mjs`); no se edita a mano.

## Uso correcto

- Lima sobre negro, o negro sobre lima. En tema claro la lima nunca es texto (no llega a AA sobre claro): es relleno,
  siempre con texto o icono de tinta y con contorno `control` (la lima sobre el hueso no llega a 3:1). El texto verde
  del claro es `#3D6B00`.
- Relleno lima sólido solo en dos sitios: el botón principal (uno por pantalla) y el icono de la entrada destacada
  (`.card.feature`, una por pantalla); al pasar el puntero sobre una mezcla, su icono de barajar. Nada más.
- Lo demás es neutro, también al pasar, al enfocar y al pulsar: iconos de tarjeta, chips, botones secundarios,
  números de paso, contadores y cifras de los deslizadores van en `text` o `muted`, sobre `surface2` o sin caja.
- Las superficies se separan por relleno y espacio, no por bordes ni sombras: tarjetas en `surface` sin borde, filas
  planas (sin borde ni divisor) que se iluminan con `hover`. Sombra suave (`--shadow`) solo en lo que flota (hojas,
  menús, avisos). Nada de sombras duras.
- Los enlaces se distinguen por el subrayado (`--link-line`), no por el color del texto: en oscuro el texto es
  `text` con la raya en lima.
- Lo elegido es igual en los dos temas. En chips, segmentos y ejemplos por tiempo, relleno contrastado (`text` con el
  texto en `bg`, como los filtros de un reproductor) y la marca ✓ (`.sel-mark`); en filas y opciones, su casilla o su
  radio marcados y el fondo `selected`. Lo elegido no depende solo del color y nunca se confunde con el botón principal.
- Los iconos de tarjeta van en una baldosa neutra (`surface2`) con el icono en `text`. El aviso de demo es neutro.
- Tema claro: fondo hueso, tarjetas blancas sin borde. Nada lavado ni pálido.
- Fondo liso e igual en todas las pestañas. Solo la pantalla de resultado se tiñe, en los dos temas: un degradado
  vertical desde el color de la carátula que se ve en su cabecera (la portada generada, la de la playlist o la primera
  del mosaico) hasta el fondo, como la cabecera de una playlist (con el peor color, el texto `muted` sigue en AA). Las
  vistas sin cabecera de playlist (el análisis de Duplicados, Tu top…) no se tiñen.
- Las carátulas llevan un filo interior de 1 px (`--cover-line`) para no fundirse con la tarjeta.
- Casillas y radios propios (24 px, borde de 2 px en `control`, ≥ 3:1 en los dos temas): marcados, relleno `accent`
  con la ✓ o el punto en `onAccent`. En modo de alto contraste vuelven los del sistema; los chips, segmentos,
  tarjetas y capas flotantes (hojas, menús, avisos) recuperan un contorno, y lo elegido, un borde `Highlight`.
- Los campos, el buscador (con su lupa) y los desplegables (`<select>`) son píldoras `surface2` con límite `control`.
  Donde el navegador admite `appearance: base-select`, también la lista: superficie `--float`, opciones de 48 px y la
  ✓ de la elegida en `accent`. Siguen siendo el `<select>` nativo.

## Tipografía

Una sola familia, **Figtree** (variable, peso 300-900), autoalojada en `css/fonts/figtree.woff2` (licencia SIL OFL
1.1, con su texto al lado), solo el subconjunto latino, `font-display: swap`, precargada en `index.html` y la guía y
en la caché del service worker. Las portadas y «Tu top en una imagen» la usan también en canvas (`FONT` en
`js/brand.js`). Nada se carga de otros orígenes.

Escala (tokens `--fs-*`, en `rem`): 13 · 14 · 16 · 18 · 22 · 28→36 · 32→44 px. Las dos últimas crecen con la pantalla
(`clamp`): el titular de pantalla mide 32 px en el móvil y 44 px en escritorio. Cuerpo a 16 px y nada de lo que
informa (pestañas, recuentos, metadatos, duraciones, ejes, avisos) por debajo de 14 px. Los 13 px (`--fs-xs`) quedan
solo para la muestra decorativa del alta y el aviso legal del pie del alta. Pesos: 400 el texto, 500 nombres de fila, 600 chips y metadatos destacados,
700 botones y títulos de sección, 800 titulares de pantalla. Los titulares grandes, con `letter-spacing: -.02em`.
Todo en caja de frase: nada de mayúsculas ni de rótulos `//`.

Tres niveles de título:

- **Título de sección** (`h2`): agrupa tarjetas o listas («Herramientas», «Mezclas guardadas», «Canciones»). 22 px,
  700, en `text`.
- **Pregunta** (`h2.q-title`): las preguntas y apartados que guían una decisión en un formulario («¿Cuánto?»,
  «¿Dónde barajar?», «Origen»…). 18 px, 700, en `text`.
- **Metadatos y antetítulos** (`.row-meta`, recuentos, duraciones, ejes, «Tu última baraja», «Paso 2 de 3»):
  14 px en `muted`, con cifras tabulares (`tabular-nums`).
- **Ejemplo de los campos** (`::placeholder`): en `muted`, nunca el gris del navegador (≥ 4,5:1 en los dos temas).

En el escritorio (≥ 1024 px) el texto que informa (subtítulos de tarjeta, notas, fechas, destino) sube a 15 px y el
titular del alta mide `clamp(48px, 4.2vw, 64px)`.

## Espacio, radios y disposición

- Espaciado en pasos de 4 px: `--s-1` … `--s-8` = 4, 8, 12, 16, 24, 32, 48 y 64 px.
- Radios: `--r-1` 4 px (carátulas, casillas), `--r-row` 6 px (filas), `--r-2` 8 px (menús, avisos, cuadros de texto),
  `--r-3` 12 px (tarjetas), `--r-4` 16 px (hojas, arriba) y `--r-pill` (botones, chips, campos).
- Superficies: sin borde; se separan por relleno y espacio. Sombra suave solo en lo que flota (hojas, avisos, menús).
  Nada de bordes discontinuos.
- Móvil: una columna de 40rem como máximo, la cabecera opaca arriba (56 px; nada se lee a través de ella) y la barra de
  pestañas abajo, opaca, en `--foot`, con un degradado corto por encima. La pestaña activa va en `text` con la
  etiqueta en 700 y el trazo del icono más grueso; las demás, en `muted`. Sin pastilla alrededor del icono.
- En el móvil, las barras de acción fijas van pegadas encima de las pestañas: un solo bloque fijo en `--foot`, con el
  degradado encima de la barra. Hay tres y como mucho se ve una: la de Barajar (el destino en 13 px, en una línea o dos si no cabe, nunca
  cortado, con «Cambiar destino» al lado, y el botón de 48 px, a 8 px de las pestañas; como mucho 112 px), la de «Editar
  canciones» del resultado (lo quitado, «Editando · 2 quitadas», con «Deshacer» y «Terminar» de 44 px) y «Compartir
  imagen» de Tu top. La app publica la altura real de la que
  se ve en `--cta-h`; `--dock` (pestañas + área segura + barra) es lo que reservan el contenido, el scroll del foco y
  los avisos flotantes. `tests/e2e/dock.spec.mjs` comprueba que no se solapa a 390 × 844 y 320 × 667.
- Los avisos que confirman algo (reproducción, enlace copiado) flotan encima de ese bloque, en `--float` con sombra
  suave, sin mover el contenido, y se cierran con ×. Los que piden una decisión van en línea, junto a su acción.
- La franja de la demo, en el móvil, se recoge al bajar y vuelve al subir; recogida, la cabecera lleva la etiqueta
  «Demo» junto a la marca. Si la etiqueta no cabe sin tocar «Conectar mi Spotify», la franja no se recoge.
- Ningún botón corta su texto con «…»: si no cabe en una línea, pasa a dos o a una fila propia (`flex-wrap` con
  `min-width: fit-content`). Lo comprueba `tests/e2e/usabilidad.spec.mjs` a 320, 390 y 1440 px.
- En las pantallas secundarias (herramientas, Ajustes, Tu top, ¿Es aleatorio?…), atrás es un botón de icono, como
  en un reproductor: el chevron en un círculo `surface2` de 32 px dentro de un área de 44 px, encima del título; el
  lector oye «Volver a Más», «Volver a Descubrir»… (y lo dice su `title`). El «Volver a la selección» de un
  resultado es el mismo botón.
- Los ejemplos por tiempo, en el móvil, van en una sola fila que se desliza (`.presets`, chips de 44 px, sin barra de
  scroll en táctil) y sangran hasta el borde de la pantalla; el elegido se desplaza hasta verse entero.
- Descubrir y Más tienen tres pesos: la entrada destacada (`.card.feature`), baldosas compactas en rejilla (`.tile`,
  dos por fila en el móvil y tres en el escritorio de Más; `.tile.wide` a lo ancho) y, para la cuenta y la app, filas
  de lista sin tarjeta (`.list-row`: icono, texto y flecha, sin divisores; «Deshacer último cambio» tiene
  la suya y lleva a su apartado de Ajustes). Solo las filas (`.list-row` y `.promo`) llevan la flecha
  (`.card-chevron`): las baldosas y la destacada se pulsan enteras y no la necesitan.
- Las baldosas de una misma rejilla miden lo mismo (la más alta manda): icono y nombre en una línea y la explicación
  debajo en el móvil (por debajo de 375 px, una sola columna de baldosas horizontales); en el escritorio, horizontales,
  con el icono de 44 px a la izquierda.
- Una tarjeta destacada (`.card.feature`) ocupa toda la fila de su rejilla; como mucho una por pantalla. En Más, la
  prueba de aleatoriedad va después de las herramientas como fila destacada (`.card.promo`, de 56 a 72 px) con un gráfico en miniatura en lugar del icono.
- Escritorio (≥ 1024 px): pestañas en la cabecera (como en el móvil: la activa en `text` y 700, sin píldora), área de trabajo de `--work`
  (70rem) y **un solo borde izquierdo**: el del logo de la cabecera. Todos los títulos y contenidos empiezan ahí.
  Inicio en rejilla 7/5 (la última baraja con carátula de 200 px y la parte de la derecha para título y acciones; las
  mezclas a la derecha, con la primera a la altura de la última baraja) y, debajo, una fila de Atajos (`.home-quick`,
  cuatro accesos que abren pantallas que ya existen; solo en el escritorio), Barajar
  con la biblioteca a la izquierda y las opciones y la acción en un panel fijo a la derecha que empieza a la altura del
  título, Descubrir con sus dos grupos lado a lado en filas
  de la misma altura, Más con las herramientas en tres columnas, y el resultado ancho con su cabecera fija al lado de
  la lista, que no pasa de 45rem. Las pantallas de una sola tarea usan una columna de lectura (`--read`, 44rem)
  alineada a la izquierda; solo el asistente de alta va centrado; Tu top en una imagen (controles y Compartir a la izquierda y la imagen de 400 px centrada a la derecha; en el móvil, la
  imagen mide como mucho 360 px de alto y «Ampliar» la abre en un diálogo) y «¿Es aleatorio
  de verdad?» (los dos gráficos al 50 % y el texto en `--read`) usan todo el ancho. El alta usa el mismo ancho, centrada
  en vertical: texto y elección a la izquierda y la muestra a la derecha.

## Botones

Un solo juego en toda la app y en los dos temas, en píldora. Todos con foco visible (anillo de 2 px en `focus`, separado
2 px, que sigue la forma del elemento; en la barra de pestañas del móvil, por dentro del botón para que no se corte) y
desactivados al 40 % de opacidad. Al pulsar, el botón se encoge a `scale(.96)` (salvo con movimiento reducido).

| Tipo | Clase | Aspecto | Alto |
|---|---|---|---|
| Principal | `.btn.primary` | Píldora plana `lime` con texto `onLime` en 700; al pasar `limeHover`, al pulsar `limePress`. En claro, contorno de 1 px en `control` | 48 px |
| Principal grande | `.btn.primary.big` | Igual, a todo el ancho | 56 px |
| Secundario fuerte | `.btn.big.strong` | Contorno en `text`; la segunda opción cuando hay dos caminos (alta) | 56 px |
| Secundario | `.btn` | Contorno de 1 px en `control`, fondo transparente, texto 700; al pasar, contorno `text` | 48 px (44 con `.small`) |
| Fantasma | `.btn.ghost` | Solo texto en `--link`, subrayado (en el texto, no en el icono ni en la flecha) | 48 px |
| Peligro | `.btn.danger` | Contorno y texto `danger` | 48 px |
| Icono | `.icon-btn` | Sin caja: icono de 24 px en un área de 44 × 44 px; al pasar, un círculo `hover` | 44 px |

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

- Arriba, «Inicio» (el nombre de la pestaña) como título de la pantalla.
- La última baraja es la entrada destacada, sin marco: carátula grande (112 px en el móvil, 200 en el escritorio),
  «Tu última baraja», el nombre y cuándo; «Barajar otra vez» es el botón principal y «Elegir otras playlists», un
  enlace (botón fantasma).
- Los accesos (los Atajos del escritorio y las dos baldosas mini del móvil) son como los de un reproductor: tarjeta
  horizontal `surface2` de radio 6 con el icono en un bloque cuadrado pegado a la izquierda (56 px; 80 px en el
  escritorio) y el nombre al lado, a 14 px y 700 en el móvil.
- Cada mezcla guardada es una fila de biblioteca pulsable entera (baraja al tocarla): el icono de su tipo en un hueco
  de carátula de 48 px, nombre y resumen, y el icono de barajar a la vista (44 px, sin aro;
  al pasar el puntero, un círculo lima). Las filas son planas y se iluminan con `hover`. El anillo de foco rodea la fila entera. Atajo de Siri, editar y borrar van en «⋯»: un popover con botones, anclado a su
  botón con anclaje CSS (o una hoja abajo si el navegador no lo tiene), que se cierra con Esc o tocando fuera.
- «Activar agitar para barajar» es un botón pequeño con su icono, alineado con las tarjetas.
- En el móvil, bajo la última baraja y antes de las mezclas, una fila de dos baldosas mini (`.home-quick-mini`: «Por
  tiempo» y «¿Es aleatorio?») con el mismo componente que los Atajos del escritorio, que allí no se ve.

## Resultado

- Lo mismo en Barajar, Novedades, Más de tus álbumes y Olvidadas, como la cabecera de una playlist: la carátula
  entera, el título grande, los datos en `muted` y la barra de acciones. A la izquierda, iconos de 24 px en zonas de
  44 × 44 con su nombre (`.result-tools`: barajar otra vez, editar, ⋯); a la derecha, «Reproducir ahora», un círculo
  lima de 56 px con el icono `play` y el texto como nombre accesible.
- Cada canción lleva su número de orden (`muted`, cifras tabulares: 1, 2…; las quitadas no cuentan) a
  la izquierda y, si ya se conoce, su duración (m:ss, tabular) a la derecha. Filas planas, sin divisores. El número es decorativo para lectores de pantalla.
- Quitar canciones solo dentro del modo «Editar canciones», igual en el móvil y en el escritorio; el aviso de guardado
  y «Deshacer» van junto a la lista (en el móvil, en la barra fija de la edición). La × (`.track-remove`) es un icono sobre un
  círculo `surface-2` dentro de una zona de 44 × 44, separada de la duración; al pasar o pulsar se tiñe de `danger`.
  «Terminar» (el mismo botón pulsado) es, en el escritorio, una píldora con contorno y su texto; en el móvil, la ✓ en
  `accent`, con «Terminar» también en la barra fija.

## Alta

Marca pequeña, un titular de beneficio de 32-36 px y 800 («Tus playlists, barajadas **de verdad**.», con la palabra
resaltada solo en `accent`, sin recuadro), una entradilla de una frase y la elección, que en el móvil cabe en la primera pantalla.
Después, una muestra decorativa de lo que hace la app (naipes con carátulas inventadas y una playlist barajada con
canciones y artistas inventados en texto; HTML y SVG propios, nada de Spotify). La primera vez, «Probar la demo» es
la acción principal y «Configurar con mi Spotify» la secundaria fuerte; si ya empezaste a configurar, al revés.
Debajo, los enlaces de ayuda juntos y con el mismo estilo. En el asistente solo queda el paso: sin titular,
entradilla ni muestra, y en una columna, centrada en el escritorio. En el escritorio el paso 1 no tiene nada que
hacer y enseña «Lo que viene». El paso 2 son tres bloques numerados (abrir Spotify for Developers, rellenar el
formulario, copiar el Client ID); el formulario es una lista «campo → valor» con el nombre del campo tal cual sale en
Spotify (en inglés) y una glosa en español, y un botón «Copiar» en cada valor que se escribe. En ese paso el
botón de avanzar dice «Ya tengo mi Client ID». A la vista solo van los campos que hay que escribir exactamente
(Redirect URIs, la API y las condiciones); nombre, descripción y web se pliegan en «Ver todos los campos». Todos los
«Copiar» miden lo mismo (≥ 44 px) y van a la derecha de su valor. La guía (`guia/`, `guide/`) repite los mismos
bloques y campos.

El progreso del asistente son los tres pasos con su número en un círculo de 24 px (el actual relleno en `text`, los
hechos en `accent`, los pendientes con contorno y los opcionales con contorno discontinuo), su nombre y su estado;
sin barras ni divisores (tampoco entre los bloques del paso 2 ni entre los campos).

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
- Tomar la marca de Spotify (las convenciones de listas y controles sí; su identidad no): nada de su verde (`#1DB954`, `#1ED760`), su logo dentro del nuestro ni círculos con ondas. Su
  logo oficial solo aparece sin modificar (`icons/spotify/`, con el hash fijado en un test) como atribución junto a
  carátulas y metadatos suyos, nunca como parte de la marca de Shuffl.
