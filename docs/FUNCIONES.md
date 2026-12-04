# Funciones de Shuffl en detalle

[English](FEATURES.md) · [Volver al README](../README.md)

Las capturas de esta página salen de los tests (Spotify simulado). Las del README, del modo demo (`npm run media`).

### Inicio y aspecto

![Inicio](capturas/08-inicio.png)

- Cuatro pestañas: **Inicio · Barajar · Descubrir · Más** (en inglés, la segunda es Shuffle). Más va en tres grupos, por uso: **Herramientas** (Ordenar, Duplicados, Dividir, «Tu top en una playlist», Me gusta sin playlist y Copia), **Sobre Shuffl** («¿Es aleatorio de verdad?», una fila destacada con un gráfico en miniatura en vez de icono) y **Cuenta y app** («Encontrar tu playlist en Spotify», «Deshacer último cambio», Ajustes y «Si algo falla»). Las filas llevan una flecha (abren otra pantalla); las baldosas se pulsan enteras.
- Inicio tiene una tarjeta con tu última baraja (carátula, nombre y fecha), «Barajar otra vez» y «Elegir otras playlists»; la primera vez, «Empezar». En el móvil, debajo, una fila con dos atajos («Por tiempo» y «¿Es aleatorio?»; en el ordenador van en la columna de la derecha) y, después, «Lo último» y tus mezclas guardadas.
- Negro y verde lima. Tema oscuro por defecto, claro (blanco con verde oscuro) o como el sistema, en Ajustes. El fondo toma un degradado sutil del color de la portada seleccionada.
- Cambio de pantalla inmediato con un fundido corto y sin saltos (cada pestaña recuerda dónde la dejaste), pantalla «Barajando…» con naipes que se mezclan y el paso real, resultado con las carátulas repartiéndose como naipes y una celebración discreta, esqueletos de carga, deslizar a los lados para cambiar de pestaña y tirar hacia abajo para refrescar. Con «reducir movimiento» no hay animaciones.
- **Agitar para barajar**: en Inicio, agitar el móvil vuelve a barajar la última mezcla, siempre tras confirmar. En iPhone hay que activarlo con un toque (permiso del acelerómetro); se desactiva en Ajustes.

![Tema claro](capturas/09-tema-claro.png)

![Más](capturas/22-mas.png)

### Barajar

![Barajar](capturas/02-barajar.png)

- Arriba, antes de la lista, eliges **Toda la playlist** o **Por tiempo**. Por tiempo tiene ejemplos (🚗 Trayecto 20 min, 🏋️ Gym 45, 🏃 Correr 30, ✈️ Viaje 90, 😴 Dormir 30) y «A medida», con un deslizador de 5 a 180 min; en el móvil van en una sola fila que se desliza, para que con uno elegido se sigan viendo tus playlists. Se baraja de forma uniforme y se llena el tiempo con ±2 min (junto a «¿Cuánto?», «Duración aproximada, ±2 min»): «Gym 45 min · Shuffl» o, a medida, «Rock · 45 min · Shuffl». Las mezclas guardadas y los atajos de Siri recuerdan el tiempo.
- La lista enseña tus 8 primeras playlists y «Ver todas (N)», sin scroll propio; al buscar se ve todo lo que coincide. Si no coincide ninguna, lo dice bajo el buscador («No hay playlists que coincidan con «…»»), recuerda lo que sigue elegido («Sigue elegida: Rock» o «Siguen elegidas 3 · Ver», que abre la lista de lo elegido) y ofrece «Borrar búsqueda». «Elige por mí» va junto al buscador. En la fila de «Origen» están «Toda mi biblioteca» y, con algo elegido, «N elegidas»: se ve siempre (también con una búsqueda que esconde lo elegido) y se abre para ver el total de playlists y canciones y quitar cualquiera con su ×.
- Junto al botón, una línea: sin nada elegido, «Elige al menos una playlist.»; después, el destino: «Se creará «Rock · Shuffl»» o «Se reordena «Rock», sin crear otra». Con **Cambiar destino** eliges entre «Crear «Rock · Shuffl»» (por defecto, con a qué baraja anterior sustituye) y «Barajar mi playlist original». Se recuerda la última elección.
- El botón dice lo que va a hacer («Barajar», «Barajar 45 min» o, en la original, «Reordenar la original») y, en el móvil, va fijo encima de las pestañas con esa línea. En el ordenador, lo mismo en la columna derecha.
- Quitar repetidas, filtros, pegar enlace y guardar como mezcla están en «Más opciones»; sin tocarlos funciona bien.

![Barajar por tiempo](capturas/24-shuffle-tiempo.png)

- Elige una o varias playlists y Tus me gusta: se combinan y se barajan juntas. Por defecto quita las canciones repetidas (misma URI) al combinar. Hay filtros previos (año, fecha de añadida, duración, explícitas): se aplican antes y luego se baraja de forma uniforme lo que queda.
- Destino:
  - Una playlist nueva de Shuffl (por defecto): «Reggaeton · Shuffl», «Tus me gusta · Shuffl», «Mix · Shuffl» (varias playlists; la descripción las lista), «Coche · Shuffl» (mezcla guardada) o «Toda mi música · Shuffl». Sustituye a la anterior de Shuffl (ver abajo).
  - Barajar mi playlist original: cambia el orden de esa playlist sin crear otra, sin quitar canciones y sin borrar nada. Pregunta la primera vez y queda Deshacer. Se puede con una sola playlist tuya o colaborativa, entera; si no, la opción sale desactivada con el motivo en una línea: Tus me gusta (Spotify no deja reordenarla), varias playlists a la vez, por tiempo o con filtros.
- La portada de la playlist generada lleva el icono de Shuffl, el nombre del origen y la fecha (se desactiva en Ajustes).
- El resultado empieza con «‹ Volver a la selección» y enseña el nombre, las canciones y la duración. Debajo, «Reproducir ahora» (Premium, la principal) a todo el ancho y, en una fila de botones iguales con icono y texto, «Barajar otra vez» (o tirar hacia abajo), Deshacer si lo hay y «Más acciones», un menú con «Abrir en Spotify», Compartir y «Cómo fijarla». La confirmación de reproducir o de copiar el enlace sale en un aviso abajo, encima de las pestañas, que no mueve la lista y se cierra con ×. La lista enseña las 12 primeras canciones con su carátula y «Ver N canciones más», que enseña el resto sin pedir nada a Spotify (ya están leídas). Para quitar canciones, igual en el móvil y en el ordenador: «Editar canciones», que enseña todas y, en cada una, su × (en el móvil, también deslizándola a la izquierda); en el móvil, una barra fija encima de las pestañas dice lo quitado («Editando · 2 quitadas») con «Deshacer» y «Terminar». Al terminar, la lista no salta: el foco va a la primera canción a la vista. Se guarda en Spotify de una vez, un momento después del último cambio. El aviso de guardado, «Reintentar» y «Deshacer» salen junto a la lista. En el ordenador, las acciones quedan fijas a la izquierda y la lista a la derecha. Novedades, Más de tus álbumes y Olvidadas usan este mismo resultado.
- Al terminar, el foco va al nombre de la playlist y un lector de pantalla oye el nombre, las canciones y la duración.
- «Reproducir ahora» busca tu Spotify, pone la playlist desde la primera canción, apaga el aleatorio y comprueba que de verdad suena así. Si el móvil no está activo, pide abrir Spotify un momento; sin Premium, en un dispositivo que no se deja controlar o si Spotify no hace caso, lo explica y ofrece abrirla en Spotify.
- En la demo no suena nada y lo dice: el botón es «Simular reproducción» y la confirmación, «Reproducción simulada». No hay «Abrir en Spotify» (la playlist es inventada): bajo el nombre, una línea discreta dice «Playlist inventada: no está en Spotify. Conecta tu Spotify para reproducir y compartir de verdad.», y lo que se edita no se guarda en ningún sitio. En el móvil, la franja «Modo demo» se recoge al bajar y vuelve al subir; recogida, la cabecera lleva la etiqueta «Demo».

![Resultado de barajar](capturas/03-resultado-barajar.png)

### Una playlist de Shuffl de cada tipo en tu cuenta

![Borrar las antiguas](capturas/23-borrar-antiguas.png)

- Cada vez que Shuffl va a crear una playlist, primero lee las canciones, después quita de tu biblioteca la que creó antes **del mismo tipo** y por último crea la nueva. Los tipos son: baraja (`shuffle`, también por tiempo y las mezclas), Descubre, Novedades, Olvidadas, y tus tops guardados («Tu top en una playlist» y «Mi top · Shuffl»). Así, tu baraja y tu Descubre conviven, y otra baraja solo sustituye a la baraja anterior.
- El tipo va en la etiqueta (` · shuffl:cat=<tipo> · shuffl:src=<hash>`). Las creadas antes de la v1.5.0 se clasifican por su etiqueta de origen (una playlist tuya llamada «Descubre» y barajada es una baraja); las que no llevan etiqueta son barajas, salvo «📸 …», que son tops guardados.
- Son de Shuffl las tuyas con su etiqueta en la descripción (` · shuffl:src=<hash>`, sin ids ni nombres) o, las de versiones anteriores, con un nombre «… · Shuffle», «📸 …» o el de la primera versión y una descripción de las que ponía la app. Nunca se tocan las que renombraste, las de otras personas, las colaborativas ni las que no tienen esa descripción, y no se ofrecen como origen.
- La primera vez se enseña la lista con «Borrar y no volver a preguntar»; después es automático, con un aviso. Se desactiva en Ajustes. Lo quitado se recupera durante 90 días en spotify.com → Cuenta → Recuperar playlists.
- Si quitar o crear falla, se explica qué ha pasado con «Reintentar» (las canciones siguen en memoria). «Comprobar conexión», en Más → «Si algo falla», prueba que Shuffl puede quitar playlists.
- Como cada baraja crea una playlist nueva, el pin de Tu biblioteca no se conserva: ordena Tu biblioteca por «Recientes» para tenerla arriba, o baraja tu playlist original.

### Descubrir

Spotify ya no ofrece recomendaciones a apps como esta, así que Shuffl las busca a partir de lo que escuchas y sigues. Novedades, Más de tus álbumes y Olvidadas crean una playlist de Shuffl con portada y «Reproducir ahora»; «Tu top en una imagen» crea una imagen, no una playlist. Cada tarjeta de la pestaña dice qué crea.

- **Novedades**: lanzamientos de los últimos 7, 30 o 90 días.
- **Más de tus álbumes**: canciones que aún no tienes de los álbumes y artistas que escuchas. Crea «Descubre · Shuffl».
- En las dos: unas 30 canciones y «Añadir más canciones» para añadir otras 30 a la misma playlist; en «Más opciones», número (15-100) o duración (30-90 min). Se basan en tus artistas, en una playlist tuya o en Tus me gusta («Como mi playlist…»; de Tus me gusta se usan las 200 más recientes) o en un género (si Spotify da géneros para tus artistas). Nunca salen canciones que ya tienes en tus playlists o en Tus me gusta.
- Variedad: como mucho 3 canciones del mismo artista (1, 2, 3 o 5 en «Más opciones»), repartidas por turnos entre todos. Si no hay bastantes artistas distintos, lo dice en dos líneas junto a «Añadir más canciones» («15 canciones · máximo 3 por artista») en vez de rellenar con el mismo.
- Cuando no encuentra nada o no quedan más, ofrece salidas con nombre: «Buscar en los últimos 90 días» (Novedades, si había menos días) y «Elegir otros artistas de partida».
- **Olvidadas**: 100 al azar entre tus Me gusta de hace más de 1, 2, 3 o 5 años.
- **Tu top en una imagen**: tus 5 artistas y canciones top en una imagen «Mi top» vertical para historias (1080×1920) o cuadrada (1080×1080). Periodo en chips de una línea (4 semanas · 6 meses · Siempre) y, con la imagen hecha, formato (9:16 · 1:1), en un solo bloque; debajo, la vista previa (en el móvil, de 360 px de alto como mucho, con «Ampliar» para verla entera) y **Compartir imagen** (en el móvil, fijo encima de las pestañas), y justo después «Crear playlist con mi top», que crea «Mi top · Shuffl»; las listas, plegadas en «Ver como lista». Si cambias de periodo, la imagen anterior se atenúa, «Compartir imagen» y «Crear playlist» se desactivan (en el móvil, Compartir se quita de la barra) y sale «Actualizar tu top» en el bloque: no se pide nada a Spotify hasta que lo pulsas. Un periodo ya hecho en esa visita se enseña sin pedir nada. En el ordenador, controles y Compartir a la izquierda y tarjeta a la derecha. Las carátulas van enteras y sin nada encima, junto al logo de Spotify.

Spotify limita cuántas peticiones hace cada app, así que Shuffl ahorra: cada búsqueda se para en unas 30 lecturas (en «Más opciones» eliges cuántos artistas mira cada vez), «Añadir más canciones» sigue donde se quedó y lo leído se guarda en el dispositivo (IndexedDB): canciones de tus playlists mientras no cambien, álbumes 30 días, artistas y lanzamientos 24 h. Para no proponerte lo que ya tienes en Me gusta, solo pregunta por las canciones candidatas. Si Spotify corta a mitad, se guarda lo conseguido.

### Si algo falla

En Más → «Si algo falla»: cuántas peticiones lleva la sesión y el día (y cada acción), «Comprobar conexión», una **Prueba completa** que con tu cuenta comprueba paso a paso entrar, leer, crear, sobrescribir y quitar una playlist de prueba, tus dispositivos y la reproducción, y el registro de los últimos errores con «Copiar informe» (sin nombres ni tokens). Ningún error sale en código: siempre un mensaje claro con «Reintentar», «Volver a conectar» o «Abrir en Spotify».

![Descubrir](capturas/21-descubrir.png)

![Novedades](capturas/25-novedades.png)

![Tu top en una imagen](capturas/26-tu-resumen.png)

### Elige por mí y «¿Es aleatorio de verdad?»

- **Elige por mí**: una ruleta elige una de tus playlists, todas con la misma probabilidad (la elección se hace antes de animar), y la baraja en una playlist nueva de Shuffl.
- **¿Es aleatorio de verdad?**: empieza con la conclusión, «Con Shuffl, todas salen primeras casi igual», y sus datos: «En esta simulación, cada canción salió primera entre el 9,6 % y el 10,4 % de las veces con Shuffl» (los números cambian en cada simulación). Antes de los gráficos, una línea dice qué se compara: «Comparamos cuántas veces sale primera cada una de 10 canciones en 10.000 barajas», simuladas en tu dispositivo; con la leyenda «10 % esperado», dos gráficos de barras que se ven a la vez (lado a lado en el ordenador) enseñan cuántas veces sale primera cada canción con el barajado de Shuffl (todas cerca del 10 %) y, en gris, con un «Ejemplo simulado con sesgo» (el error clásico de intercambiar cada canción con cualquier posición). Comparten escala, con ejes rotulados y la línea de lo justo en el 10 %, y cada uno dice su «Desviación máxima» en puntos porcentuales. Justo debajo, «Simular otra vez» y «Ver datos como tabla»; el algoritmo (Fisher-Yates), en una nota técnica plegada.

![Prueba de aleatoriedad](capturas/19-prueba-aleatorio.png)

### Siri, atajos y coche

- Enlaces profundos: `?mezcla=<id>&play=1` rebaraja una mezcla guardada y la reproduce con el aleatorio de Spotify apagado; `?origen=<id de playlist>&play=1` hace lo mismo con una playlist. Solo se ejecutan con la sesión iniciada y si la mezcla o la playlist existen en ese navegador, siempre crean una playlist nueva de Shuffl (nunca escriben en el origen) y se quitan de la dirección al leerlos. Los atajos llevan una clave de ese navegador (`k`); un enlace sin ella, por ejemplo desde otra web, pide confirmación.
- Cada mezcla guardada tiene el botón «Crear atajo de Siri», con el enlace para copiar y los pasos en la app Atajos (acción «Abrir URL» y un nombre como «Shuffl coche»). En iPhone, Atajos abre el enlace en Safari, que no comparte datos con la app de la pantalla de inicio: hay que iniciar sesión, tener la mezcla y crear el atajo también desde Safari.
- CarPlay no admite apps web. Tu playlist de Shuffl sí aparece en Spotify dentro de CarPlay; la ayuda de «Encontrar tu playlist en Spotify» lo explica.

![Atajo de Siri](capturas/18-atajo-siri.png)

### Ordenar

![Ordenar](capturas/04-ordenar.png)

- Criterios: fecha de lanzamiento (ascendente y descendente), artista, álbum, título, duración (ascendente y descendente), fecha de añadida (ascendente y descendente), invertir.
- Atajo para copiar Tus me gusta a una playlist normal, que sí se puede reordenar.
- Filtro por fecha de añadida (desde y hasta, ambos opcionales).
- Destino: playlist nueva, o sobrescribir la propia (no disponible con Tus me gusta ni con el filtro de fechas).

### Duplicados

![Duplicados](capturas/05-duplicados.png)

- Exacto: misma URI.
- Inteligente: mismo ISRC, o mismo título y artista aunque sea otra edición (remaster, radio edit). Live y Acoustic cuentan como versiones distintas.
- Se conserva la primera aparición. Eliges qué repetidas quitar y si lo haces en la playlist original (con Deshacer) o en una copia limpia.

### Copia y restaurar

![Copia](capturas/06-copia.png)

- Exporta las playlists elegidas (y Tus me gusta) a JSON o CSV. En móviles con soporte usa el menú de compartir; si no, descarga el archivo.
- Restaurar lee un JSON de Shuffl y crea una playlist nueva por cada una, con el sufijo «(restaurada)».

### Deshacer

Antes de sobrescribir una playlist, Shuffl guarda en el navegador las canciones y el orden anteriores. Ajustes tiene el botón Deshacer (en Más, «Deshacer último cambio» lleva directo a él), y cada resultado lo ofrece para su playlist. Solo se guarda una copia: la última operación que sobrescribe.

![Ajustes](capturas/07-ajustes.png)
