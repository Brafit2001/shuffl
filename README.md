**Español** · [English](README.en.md)

<p align="center">
  <a href="https://juandelmazovazquez.github.io/shuffl/?demo=1"><img src="docs/media/header-es.png" alt="Shuffl: el shuffle de Spotify, por fin aleatorio de verdad" width="100%"></a>
</p>

<h1 align="center">Shuffl</h1>

<p align="center"><b>El shuffle de Spotify, por fin aleatorio de verdad.</b><br>
Una web app libre y gratuita que ordena tus playlists al azar, con las mismas posibilidades para cada canción. Sin servidor, sin cuentas nuevas y sin analítica.</p>

<p align="center">
  <a href="https://github.com/JuandelMazoVazquez/shuffl/actions/workflows/ci.yml"><img src="https://github.com/JuandelMazoVazquez/shuffl/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/JuandelMazoVazquez/shuffl?color=c6ff3d&labelColor=0b0b0b" alt="Licencia MIT"></a>
  <a href="https://github.com/JuandelMazoVazquez/shuffl/releases/latest"><img src="https://img.shields.io/github/v/release/JuandelMazoVazquez/shuffl?color=c6ff3d&labelColor=0b0b0b" alt="Última versión"></a>
  <a href="https://juandelmazovazquez.github.io/shuffl/?demo=1"><img src="https://img.shields.io/badge/demo-probar_sin_cuenta-c6ff3d?labelColor=0b0b0b" alt="Probar la demo"></a>
</p>

<p align="center">
  <a href="https://juandelmazovazquez.github.io/shuffl/?demo=1"><img src="https://img.shields.io/badge/%E2%96%B6%20Probar%20la%20demo-c6ff3d?style=for-the-badge&labelColor=c6ff3d" alt="Probar la demo" height="44"></a>
  &nbsp;
  <a href="#empezar-en-5-minutos"><img src="https://img.shields.io/badge/Usar%20con%20mi%20Spotify-0b0b0b?style=for-the-badge&labelColor=0b0b0b" alt="Usar con mi Spotify" height="44"></a>
</p>

<p align="center">
  <img src="docs/media/shuffle-es.gif" alt="Barajar una playlist, ver el resultado con carátulas y reproducirla" width="320">
</p>

## El problema

Usando Spotify notaba que el aleatorio me ponía siempre las mismas canciones. A veces hasta entraba en una especie de bucle: un grupo pequeño se repetía una y otra vez, aunque mis playlists tienen muchas más. Busqué y vi que no era el único: en los foros de Spotify hay gente contando lo mismo desde hace años ([1](https://community.spotify.com/forum/en/discussion/4880594/all-platforms-option-to-have-a-true-shuffle), [2](https://community.spotify.com/forum/en/discussion/5280042/shuffle-mode-playing-the-same-songs-all-the-time), [3](https://community.spotify.com/forum/en/discussion/7037040/add-a-true-random-shuffle-option)).

Así nació Shuffl: **un aleatorio de verdad, en el que todas las canciones tienen las mismas posibilidades**. Según la propia Spotify, su aleatorio por defecto (Fewer Repeats) [tiene en cuenta lo que has escuchado hace poco](https://newsroom.spotify.com/2025-11-13/shuffle-update-fewer-repeats/); Shuffl no mira tu historial: deja tu playlist en un orden al azar y Spotify la reproduce tal cual. Y lo puedes comprobar en la propia app:

<p align="center">
  <img src="docs/media/proof-es.gif" alt="¿Es aleatorio de verdad?: 10.000 barajas simuladas, Shuffl plano frente a un barajado sesgado" width="300">
</p>

## Funciones

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/media/screens/es-dark/04-result.png" alt="Resultado de barajar" width="180"><br><b>Barajar de verdad</b><br>Una o varias playlists y Tus me gusta, con filtros y sin repetidas.</td>
    <td align="center" width="25%"><img src="docs/media/screens/es-light/05-time.png" alt="Barajar por tiempo" width="180"><br><b>Por tiempo</b><br>Gym 45 min, Trayecto 20 o a medida de 5 a 180 min.</td>
    <td align="center" width="25%"><img src="docs/media/screens/es-dark/06-new.png" alt="Novedades" width="180"><br><b>Novedades y Más de tus álbumes</b><br>Lanzamientos de tus artistas y canciones que aún no tienes.</td>
    <td align="center" width="25%"><img src="docs/media/screens/es-light/07-summary.png" alt="Tu top en una imagen" width="180"><br><b>Tu top en una imagen</b><br>Tus artistas y canciones favoritos, listos para compartir.</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/media/screens/es-dark/01-home.png" alt="Inicio" width="180"><br><b>Un toque</b><br>Barajar otra vez, mezclas guardadas, atajos de Siri y agitar el móvil.</td>
    <td align="center"><img src="docs/media/screens/es-light/02-pick.png" alt="Elegir playlist" width="180"><br><b>Reproducir ahora</b><br>La pone en tu Spotify con el aleatorio apagado y comprueba que suena.</td>
    <td align="center"><img src="docs/media/screens/es-dark/08-proof.png" alt="¿Es aleatorio de verdad?" width="180"><br><b>¿Es aleatorio?</b><br>10.000 barajas simuladas en tu móvil, con gráfico y tabla.</td>
    <td align="center"><img src="docs/media/screens/es-dark/09-more.png" alt="Más herramientas" width="180"><br><b>Y más herramientas</b><br>Ordenar, duplicados, copia de seguridad, dividir, tu top en una playlist y Deshacer.</td>
  </tr>
</table>

Cada función en detalle: [docs/FUNCIONES.md](docs/FUNCIONES.md). Tema oscuro y claro, en español y en inglés.

<p align="center">
  <img src="docs/media/time-es.gif" alt="Barajar por tiempo: elegir Gym y crear una playlist de 45 minutos" width="300">
</p>

## Empezar en 5 minutos

**¿Solo quieres verla?** Abre la [demo](https://juandelmazovazquez.github.io/shuffl/?demo=1): datos inventados, sin cuenta y sin tocar Spotify.

**Con tu Spotify** son tres pasos, una sola vez y en este orden, para no tener que iniciar sesión dos veces:

1. **Instala Shuffl en tu móvil.** iPhone: abre [la app](https://juandelmazovazquez.github.io/shuffl/) en Safari, pulsa Compartir y elige «Añadir a pantalla de inicio». Android: ábrela en Chrome, pulsa el menú ⋮ y elige «Instalar app». En el ordenador no hace falta instalarla: sigue en el navegador. **No inicies sesión todavía en el navegador**: en iPhone, Safari y la app instalada guardan los datos por separado.
2. **Desde la app instalada, crea tu app en Spotify for Developers.** Pulsa «Create app» y rellena el formulario: App name «Shuffl», cualquier App description, Website vacío, en Redirect URIs pega `https://juandelmazovazquez.github.io/shuffl/` (con la barra final) y pulsa «Add», marca «Web API», acepta las condiciones y pulsa «Save». El Client ID aparece en la página de tu app: no hace falta abrir Settings.
3. **Pega el Client ID en la app instalada y conecta.**

<p align="center">
  <a href="https://juandelmazovazquez.github.io/shuffl/guia/"><img src="https://img.shields.io/badge/%F0%9F%93%96%20Gu%C3%ADa%20de%20instalaci%C3%B3n%20paso%20a%20paso-c6ff3d?style=for-the-badge&labelColor=c6ff3d" alt="📖 Guía de instalación paso a paso" height="44"></a>
</p>

La guía explica cada campo del formulario de Spotify, con un botón para copiar la Redirect URI, y qué hacer si algo falla. Dentro de la app, el asistente de la pantalla de inicio sigue los mismos pasos y **Más → Si algo falla** hace una prueba completa con tu cuenta.

> **¿La configuraste antes de la v1.4.1?** Shuffl se ha mudado a `https://juandelmazovazquez.github.io/shuffl/`. La dirección anterior redirige aquí, pero Spotify solo acepta el inicio de sesión en una Redirect URI que conozca: en la página de tu app en Spotify for Developers, abre **Settings** → **Edit** → **Redirect URIs**, añade la dirección nueva (con la barra final), pulsa **Add** y **Save**. Puedes dejar la antigua. Si falta, la app te lo dice y te da la URI para copiar.

## Requisitos y limitaciones

Spotify pone reglas a las apps como esta, y es mejor saberlas antes:

- **Spotify Premium** en la cuenta dueña del Client ID (regla de Spotify para las apps de uso personal, las que llama «Development Mode»). «Reproducir ahora» también necesita Premium.
- **5 usuarios por Client ID** como máximo, añadidos a mano en User Management. Por eso no hay un Client ID común: cada persona o familia crea el suyo.
- **Cuota de Spotify**: limita cuántas peticiones hace cada app. Shuffl guarda lo leído en el dispositivo y ninguna acción normal pasa de unas 40 peticiones; si se agota, lo explica y conserva lo conseguido.
- **Solo tus playlists o las colaborativas**: Spotify no deja leer el contenido de playlists de otras personas ni las suyas propias (las editoriales).
- **No hay CarPlay ni integración dentro de la app de Spotify**: CarPlay no admite apps web. La playlist que crea Shuffl sí aparece en Spotify, también en el coche.
- Los archivos locales se omiten, y una playlist admite hasta 10.000 canciones.

## Privacidad

Todo ocurre en tu dispositivo. Shuffl es una página estática: no tiene servidor, base de datos, analítica ni cookies, y solo habla con Spotify: `accounts.spotify.com`, `api.spotify.com` y su servidor de carátulas (`i.scdn.co`). Tu sesión, tus mezclas y la caché se quedan en tu navegador. El inicio de sesión usa PKCE, así que no hay ninguna contraseña ni secreto en el código. Detalle en [PRIVACY.md](PRIVACY.md).

## Cómo funciona por dentro

Shuffl no toca el reproductor: reescribe el orden de la playlist con el algoritmo de Fisher-Yates y números de `crypto.getRandomValues` (sin sesgo de módulo), así que cualquier orden es igual de probable, y Spotify la reproduce en orden.

```mermaid
flowchart LR
  U([Tú]) --> A[Shuffl<br/>PWA en tu navegador]
  A -- "PKCE: login" --> S[(accounts.spotify.com)]
  A -- "Web API: leer y escribir playlists" --> W[(api.spotify.com)]
  A <--> L[(localStorage e IndexedDB<br/>sesión, mezclas, caché)]
  G[GitHub Pages] -. sirve los archivos .-> A
```

```mermaid
sequenceDiagram
  participant App as Shuffl
  participant Acc as accounts.spotify.com
  participant API as api.spotify.com
  App->>App: genera code_verifier y su code_challenge (SHA-256)
  App->>Acc: /authorize con client_id y code_challenge
  Acc-->>App: vuelve a la Redirect URI con ?code
  App->>Acc: /api/token con code y code_verifier
  Acc-->>App: access_token y refresh_token
  App->>API: GET /me/playlists, /playlists/{id}/items…
  App->>App: Fisher-Yates uniforme
  App->>API: POST /me/playlists y PUT /playlists/{id}/items
```

**Stack:** HTML, CSS y JavaScript vanilla con ES modules nativos. Sin build, sin frameworks y sin dependencias en tiempo de ejecución. Un service worker la hace instalable y la deja abrir sin conexión, y GitHub Pages despliega cada versión cuando el CI pasa. Hay más de 150 tests unitarios (`node --test`) y unos 170 de extremo a extremo con Playwright contra un Spotify simulado.

## Preguntas frecuentes

<details><summary><b>¿Por qué necesito mi propio Client ID?</b></summary>

Spotify limita cada app de uso personal a 5 usuarios que el dueño añade a mano. Una app compartida se llenaría con 5 personas. Con tu propio Client ID, tú controlas quién la usa, y Shuffl no necesita servidor.
</details>

<details><summary><b>¿Borra mis playlists?</b></summary>

No. Shuffl crea una playlist nueva, por ejemplo «Rock · Shuffl», y tu playlist original queda igual. Para no llenar tu biblioteca, antes de crear otra quita la anterior que creó él del mismo tipo, y solo esa: una baraja nueva sustituye a la baraja anterior y un Descubre nuevo al Descubre anterior, pero tu baraja y tu Descubre conviven (igual con Novedades, Olvidadas y tus tops guardados). Nunca quita una tuya, una renombrada ni una de otra persona. La primera vez te enseña la lista y te pregunta. Lo quitado se recupera durante 90 días en spotify.com → Cuenta → Recuperar playlists. Si eliges «Barajar mi playlist original», solo cambia el orden de esa playlist, no borra nada, te lo confirma la primera vez y puedes Deshacer.
</details>

<details><summary><b>¿Es seguro?</b></summary>

El código es abierto y se puede revisar entero. No hay servidor que guarde nada; el login usa PKCE (el estándar para apps sin secreto) y los tokens se quedan en tu navegador. La app pide solo los permisos que usa y nunca mete datos de Spotify en la página como HTML. Cada versión pasa una revisión de seguridad; si encuentras un problema, mira [SECURITY.md](SECURITY.md).
</details>

<details><summary><b>¿Funciona sin Premium?</b></summary>

La cuenta que crea el Client ID necesita Premium: es una regla de Spotify para las apps de uso personal. «Reproducir ahora» también lo necesita. Si solo quieres ver cómo es, la demo no necesita nada.
</details>

<details><summary><b>¿En qué se diferencia del aleatorio de Spotify?</b></summary>

Depende de lo que busques. Según Spotify, su aleatorio por defecto [tiene en cuenta lo que has escuchado hace poco](https://newsroom.spotify.com/2025-11-13/shuffle-update-fewer-repeats/) para que se repita menos. Shuffl hace otra cosa: no mira tu historial y da a todas las canciones las mismas posibilidades. Deja la playlist en ese orden y Spotify la reproduce tal cual, con su aleatorio apagado.
</details>

<details><summary><b>¿Qué ve Shuffl de mi cuenta?</b></summary>

Lo justo para cada función: tus playlists, Tus me gusta, artistas que sigues, tu top y tus últimas escuchas (para Descubrir y tu top), y el reproductor para «Reproducir ahora». Nada sale de tu dispositivo salvo las peticiones a Spotify.
</details>

<details><summary><b>¿Funciona en el iPhone?</b></summary>

Sí. Es una PWA: añádela a la pantalla de inicio desde Safari y se abre como una app. Los atajos de Siri funcionan con un enlace por mezcla; CarPlay no admite apps web.
</details>

<details><summary><b>¿Puedo usarla con mi familia?</b></summary>

Sí, hasta 5 personas por Client ID: añade sus emails en User Management. Cada persona inicia sesión con su propia cuenta de Spotify.
</details>

<details><summary><b>Dice «Spotify limita cuántas búsquedas…». ¿Qué hago?</b></summary>

Es la cuota de Spotify para tu Client ID. Espera un rato; mientras tanto puedes seguir barajando las playlists ya leídas, que se guardan en el dispositivo. En Más → Si algo falla ves cuántas peticiones lleva cada acción.
</details>

<details><summary><b>¿Puedo tener mi propia copia?</b></summary>

Sí. Haz un fork, activa GitHub Pages con «GitHub Actions» como origen y añade tu dirección como Redirect URI. Opcionalmente, pon tu Client ID en `js/config.js`. Los pasos están en [CONTRIBUTING.md](CONTRIBUTING.md).
</details>

## Hoja de ruta

Las próximas ideas están en [ROADMAP.md](ROADMAP.md) y en los [issues](https://github.com/JuandelMazoVazquez/shuffl/issues). Las propuestas nuevas van a [Discussions → Ideas](https://github.com/JuandelMazoVazquez/shuffl/discussions/categories/ideas).

## Contribuir

¡Bienvenidas! Los issues marcados como [`good first issue`](https://github.com/JuandelMazoVazquez/shuffl/labels/good%20first%20issue) son un buen punto de partida, y no hace falta cuenta de Spotify: con `npm run dev` y la demo puedes probarlo todo. Cómo arrancar, los tests y el estilo están en [CONTRIBUTING.md](CONTRIBUTING.md). Hay un [código de conducta](CODE_OF_CONDUCT.md).

## Créditos

Construido con agentes de Claude (Anthropic), con decisiones y revisiones documentadas en [DECISIONES.md](DECISIONES.md) y [docs/registro](docs/registro). Las carátulas, canciones y artistas de la demo y de las capturas son inventados y los genera la propia app.

## Licencia y aviso

[MIT](LICENSE). Shuffl es un proyecto independiente, **no afiliado ni respaldado por Spotify**. Spotify es una marca de Spotify AB; su logo (`icons/spotify/`) se usa sin modificar según sus normas de marca para desarrolladores.
