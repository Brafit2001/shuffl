import {
  LIKED_ID, shuffle, uniqueByUri, capPlaylist, normalizeEntries, normalizePlaylist, sortTracks, SORT_KEYS,
  filterByAdded, findDuplicates, removeIndexes, buildBackup, toCsv, validateBackup, MAX_BACKUP_BYTES, MAX_BACKUP_PLAYLISTS,
  EXPLICIT_MODES, emptyFilters, hasFilters, filterTracks, sanitizeFilters, organizePlaylists, parsePlaylistRef,
  SPLIT_MODES, MAX_SPLIT_PARTS, splitTracks, MULTI_KEYS, sortTracksBy, normalizeAlbum, normalizeFollowedArtist, toLibraryCsv,
  pickThumb, isImageUrl, allowDemoImages, selfBlocker,
} from './core.js';
import { sanitizeMix, sanitizeMixes, upsertMix, removeMix, newMixId, mixSources } from './mixes.js';
import {
  sourceKey, generatedName, snapshotName, generatedDescription, tagFor, withTag, isAppPlaylist, timeName, appCategory, replacedBy, CATEGORIES,
} from './targets.js';
import { SpotifyApi, ApiError } from './api.js';
import * as auth from './auth.js';
import { KEYS, OBSOLETE_KEYS, getItem, setItem, removeItem, setVolatile, migrateLegacyKeys } from './storage.js';
import { DEMO_ME, demoAuth, wantsDemo, createDemoState, createDemoFetch, demoMixes, coverSvg } from './demo.js';
import { t, setLang, getLang, LANGS } from './i18n.js';
import { REPO_URL, APP_NAME, APP_VERSION, SPOTIFY_SHUFFLE_NEWS } from './config.js';
import { idbGet, idbSet, idbClear, idbPrune, idbVolatile } from './idb.js';
import {
  countRequest, requestStats, beginAction, endAction, actionSpent, logError, getErrors, clearErrors, buildReport,
} from './diag.js';
import { pickDevice, playProblem, checkPlayback } from './player.js';
import { registerUpdates } from './update.js';
import { makeCover } from './cover.js';
import { parseDeepLink, buildDeepLink, withoutDeepLink, LINK_PARAMS } from './links.js';
import {
  createShakeDetector, pickIndex, spinSequence, spinDelays, naiveShuffle, fairShuffle, firstSongHistogram,
} from './random.js';
import { imageDominantColor, rgbCss } from './color.js';
import {
  MINUTE, TIME_PRESETS, presetByKey, MIN_MINUTES, SLIDER_MAX, sanitizeMinutes, fitDuration, forgottenTracks, FORGOTTEN_YEARS,
  pickArtists, recentAlbums, RELEASE_DAYS, albumsFromListening, withoutUris, CACHE_TTL_MS,
  DISCOVER_COUNTS, DISCOVER_MINUTES, DEFAULT_DISCOVER_COUNT, MAX_DISCOVER_ARTISTS, takeAmount, topGenres,
  artistsFromTracks, notInLibrary, ARTISTS_PER_SEARCH, READ_BUDGET, MIN_TRACKS_ON_QUOTA, sanitizeArtistsPerSearch,
  PER_ARTIST, sanitizePerArtist, spreadByArtist, countArtists, mainArtist,
} from './generators.js';
import { renderSummary } from './summary.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const root = document.getElementById('app');
const S = { demo: false, api: null, me: null, playlists: [], raw: [], sourceCache: new Map(), loaded: false, busy: false, tab: 'home', pickers: [], scroll: {}, covers: new Map() };
let pickerSeq = 0;

// ---------- DOM ----------

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = (c) => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(add);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  };
  kids.forEach(add);
  return el;
}

/** replaceChildren convierte null y false en el texto "null"/"false"; aquí se descartan. */
const setKids = (el, ...kids) => el.replaceChildren(...kids.flat().filter((k) => k != null && k !== false));

function icon(...paths) {
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}

const ICONS = {
  orphans: ['M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z'],
  split: ['M12 3v18', 'M3 8l4 4-4 4', 'M21 8l-4 4 4 4'],
  edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'],
  mic: ['M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Z', 'M5 10v1a7 7 0 0 0 14 0v-1', 'M12 18v4', 'M8 22h8'],
  roulette: ['M4 4h16v16H4Z', 'M8.5 8.5h.01', 'M15.5 8.5h.01', 'M12 12h.01', 'M8.5 15.5h.01', 'M15.5 15.5h.01'],
  proof: ['M3 21h18', 'M6 21v-8', 'M10.5 21V9', 'M15 21v-6', 'M19.5 21V5'],
  trash: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6'],
  home: ['M3 11 12 3l9 8', 'M5 9.5V21h14V9.5'],
  shuffle: ['M16 3h5v5', 'M4 20 21 3', 'M21 16v5h-5', 'M15 15l6 6', 'M4 4l5 5'],
  sort: ['m21 16-4 4-4-4', 'M17 20V4', 'm3 8 4-4 4 4', 'M7 4v16'],
  dups: ['M9 9h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2z', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'],
  backup: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5', 'M12 15V3'],
  discover: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', 'm15.5 8.5-2 5-5 2 2-5Z'],
  more: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  spark: ['M12 3v4', 'M12 17v4', 'M3 12h4', 'M17 12h4', 'm6 6 2.5 2.5', 'm15.5 15.5 2.5 2.5', 'm6 18 2.5-2.5', 'm15.5 8.5 2.5-2.5'],
  calendar: ['M4 6h16v15H4Z', 'M4 10h16', 'M8 3v4', 'M16 3v4'],
  clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', 'M12 7v5l3 2'],
  trophy: ['M8 4h8v5a4 4 0 0 1-8 0Z', 'M8 6H4a3 3 0 0 0 4 4', 'M16 6h4a3 3 0 0 1-4 4', 'M12 13v4', 'M8 21h8', 'M10 17h4v4h-4Z'],
  album: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4'],
  // Ronda 6, un concepto por icono: imagen (Tu top en una imagen) y capas (una mezcla de varias playlists).
  image: ['M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', 'm4 16 4.5-4.5 4 4L15 13l5 5', 'M15 7.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3'],
  layers: ['m12 2 10 5-10 5L2 7Z', 'm2 12 10 5 10-5', 'm2 17 10 5 10-5'],
  pin: ['M12 17v5', 'M9 4h6l-1 6 3 3H7l3-3Z'],
  diag: ['M3 12h4l3-8 4 16 3-8h4'],
  settings: ['M4 21v-7', 'M4 10V3', 'M12 21v-9', 'M12 8V3', 'M20 21v-5', 'M20 12V3', 'M1 14h6', 'M9 8h6', 'M17 16h6'],
  share: ['M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7', 'm16 6-4-4-4 4', 'M12 2v13'],
  undo: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11'],
  plus: ['M12 5v14', 'M5 12h14'],
  check: ['M20 6 9 17l-5-5'],
  play: ['M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z'],
  chevron: ['m9 6 6 6-6 6'],
  back: ['m15 6-6 6 6 6'],
  external: ['M14 4h6v6', 'M20 4 10 14', 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
  // Ejemplos por tiempo (v1.6): el mismo trazo de 2 px que el resto, en vez de emoji (que cambian con cada sistema).
  commute: ['M5 17H3v-4.5L5.5 7h13l2.5 5.5V17h-2', 'M3 12.5h18', 'M9 17h6', 'M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4', 'M17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4'],
  gym: ['M6 6v12', 'M3 9v6', 'M18 6v12', 'M21 9v6', 'M6 12h12'],
  run: ['M3 17V8.5h3.5l1.5 2h3L9.5 7 12 5l4.5 6 3 1.2a2.5 2.5 0 0 1 1.5 2.3V17Z', 'M3 14h18', 'M12 10.5l1.5-1', 'M14 12.5l1.5-1'],
  trip: ['M12 3c.8 0 1.5.9 1.5 2.5V9.5l7.5 4.5v2l-7.5-2.3V18l2.5 1.8V21L12 20l-4 1v-1.2l2.5-1.8v-4.3L3 16v-2l7.5-4.5V5.5C10.5 3.9 11.2 3 12 3Z'],
  sleep: ['M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5Z', 'M15 3h4l-4 5h4'],
  custom: ['M4 21v-7', 'M4 10V3', 'M12 21v-9', 'M12 8V3', 'M20 21v-5', 'M20 12V3', 'M1 14h6', 'M9 8h6', 'M17 16h6'],
  shake: ['M9 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z', 'M11.5 17.5h1', 'M3.5 9v6', 'M20.5 9v6'],
  dots: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
  close: ['M18 6 6 18', 'm6 6 12 12'],
  expand: ['M15 3h6v6', 'M9 21H3v-6', 'M21 3l-7 7', 'M3 21l7-7'],
  speaker: ['M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z', 'M12 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6', 'M12 7h.01'],
};

/**
 * Un solo aviso para lectores de pantalla en toda la app (polite): lo que cambia sin mover el foco ni la vista, como
 * «Lista: 42 canciones, 2 h 24 min». Se vacía y se rellena un instante después para que se lea aunque repita el texto.
 */
let announcer = null;
function announce(text) {
  if (!announcer?.isConnected) {
    announcer = h('div', { class: 'visually-hidden', id: 'sr-announce', 'aria-live': 'polite', 'aria-atomic': 'true' });
    document.body.append(announcer);
  }
  announcer.textContent = '';
  setTimeout(() => { announcer.textContent = text; }, 120);
}

/** Lleva el foco a un título (tabindex=-1) sin mover la vista: el lector lo lee y el siguiente Tab sigue desde ahí. */
function focusHeading(el, { scroll = false } = {}) {
  if (!el?.isConnected) return;
  el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: !scroll });
}

/** Ilustración de los estados vacíos: tres naipes abiertos en abanico con una nota (SVG, sin imágenes externas). */
function emptyArt() {
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('viewBox', '0 0 120 80');
  svg.setAttribute('class', 'empty-art');
  svg.setAttribute('aria-hidden', 'true');
  const card = (rot, cls) => {
    const r = document.createElementNS(SVGNS, 'rect');
    for (const [k, v] of Object.entries({ x: '45', y: '12', width: '30', height: '44', rx: '5', class: cls, transform: `rotate(${rot} 60 70)` })) r.setAttribute(k, v);
    return r;
  };
  const note = document.createElementNS(SVGNS, 'path');
  note.setAttribute('d', 'M57 42V27l9-2v13 M57 42a3 3 0 1 1-3-3 3 3 0 0 1 3 3 M66 38a3 3 0 1 1-3-3 3 3 0 0 1 3 3');
  note.setAttribute('class', 'empty-note');
  svg.append(card(-16, 'empty-card back'), card(16, 'empty-card back'), card(0, 'empty-card'), note);
  return svg;
}

const fmt = (n) => Number(n).toLocaleString(getLang());
const spotifyUrl = (id) => `https://open.spotify.com/playlist/${encodeURIComponent(id)}`;

/**
 * Atribución obligatoria junto a carátulas y metadatos: logo completo oficial sin modificar, enlazado a Spotify.
 * Blanco en tema oscuro y negro en claro (el verde solo vale sobre negro o blanco puros); el CSS elige cuál se ve.
 */
const spotifyAttribution = (href = 'https://open.spotify.com/') =>
  h('a', { class: 'spotify-attrib', href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': t('contentFromSpotify') },
    h('img', { class: 'on-dark', src: 'icons/spotify/full-logo-white.svg', alt: '', width: '88', height: '24' }),
    h('img', { class: 'on-light', src: 'icons/spotify/full-logo-black.svg', alt: '', width: '88', height: '24' }));
const nowLabel = () => new Date().toLocaleString(getLang(), { dateStyle: 'short', timeStyle: 'short' });
const artistsOf = (tr) => tr.artists.join(', ');

/** Error explicado al usuario. `code` es la clave de texto: va al registro en vez del mensaje (que puede llevar nombres). */
class UserError extends Error {
  constructor(message, code = 'user', cause = undefined) {
    super(message, { cause });
    this.code = code;
  }
}

const isQuota = (e) => e instanceof ApiError && e.reason === 'QUOTA_EXCEEDED';
const isNetworkError = (e) => (e instanceof TypeError && /fetch|network|load failed|internet/i.test(e.message ?? ''))
  || (typeof navigator !== 'undefined' && navigator.onLine === false && !(e instanceof UserError));

/**
 * Qué clase de error es, para elegir el mensaje, la acción («Reintentar», «Volver a conectar») y el registro.
 * Nunca se enseña un código ni un texto técnico de Spotify.
 */
function errorKind(e) {
  if (e instanceof UserError) return 'user';
  if (e instanceof auth.AuthError) return e.code === 'invalid_grant' ? 'session' : 'auth';
  if (e instanceof ApiError) {
    const msg = String(e.apiMessage ?? '');
    if (e.status === 0) return 'incomplete';
    if (e.reason === 'QUOTA_EXCEEDED') return 'quota';
    if (e.reason === 'PREMIUM_REQUIRED') return 'premium';
    if (e.status === 401) return 'session';
    if (e.status === 403 && /scope/i.test(msg)) return 'scope';
    if (e.status === 403 && /regist|dashboard|user may not/i.test(msg)) return 'notRegistered';
    if (e.status === 403) return 'forbidden';
    if (e.status === 404) return 'notFound';
    if (e.status === 429) return 'rate';
    if (e.status >= 500) return 'server';
    return 'other';
  }
  if (isNetworkError(e)) return 'network';
  return 'bug';
}

const ERROR_TEXT = {
  session: 'errSession', scope: 'errScope', notRegistered: 'err403', forbidden: 'errForbidden', premium: 'errPremiumPlayer',
  notFound: 'err404', rate: 'errRate', server: 'errServer', network: 'errNetwork', quota: 'errQuota', incomplete: 'errIncomplete',
  other: 'errBug', bug: 'errBug',
};
/** Se arreglan solos reintentando (red, Spotify caído o lento). La cuota no: reintentar solo gasta más. */
const TRANSIENT = new Set(['network', 'server', 'rate', 'incomplete', 'other', 'bug']);
const RECONNECT = new Set(['session', 'scope', 'auth', 'forbidden']);

function errorInfo(e) {
  const kind = errorKind(e);
  const text = kind === 'user' ? e.message : kind === 'auth' ? t(`authErr_${e.code}`) : t(ERROR_TEXT[kind]);
  // Un error explicado («no se pudo crear…») hereda la acción de su causa: sin permiso, «Volver a conectar».
  const base = kind === 'user' && e.cause ? errorKind(e.cause) : kind;
  return { kind, base, text, transient: kind !== 'user' && TRANSIENT.has(kind), reconnect: RECONNECT.has(base) };
}

const errorMessage = (e) => errorInfo(e).text;
/** El motivo dentro de otra frase («No se pudo crear la playlist: {reason}.»): sin el punto final. */
const reasonOf = (e) => errorMessage(e).replace(/[.\s]+$/, '');

/** Guarda el error en el registro local (Más → Diagnóstico) sin nombres ni tokens. */
function recordError(e) {
  const { kind, base } = errorInfo(e);
  logError(e.cause instanceof ApiError ? e.cause : e, kind === 'user' ? `user:${e.code}${base !== 'user' ? `/${base}` : ''}` : kind);
}

// ---------- Estado de tarea (progreso y errores) ----------

/**
 * Con `loader` muestra los naipes mezclándose; su barra sigue el progreso real. `phase(clave)` enseña un paso sin cifras
 * (barajando, quitando las antiguas…), con la barra indeterminada, y `fail(e, retry)` añade «Reintentar».
 */
function createStatus({ loader = false } = {}) {
  const bar = h('progress', { hidden: true, max: '1', value: '0' });
  const live = h('p', { class: 'live', role: 'status', 'aria-live': 'polite' });
  const retryBtn = h('button', { class: 'btn primary', type: 'button', hidden: true }, t('retry'));
  const reconnectBtn = h('button', { class: 'btn', type: 'button', hidden: true, onclick: () => reconnect() }, t('reconnectBtn'));
  const openLink = h('a', { class: 'btn', href: 'https://open.spotify.com/', target: '_blank', rel: 'noopener noreferrer', hidden: true }, t('openInSpotify'));
  const err = h('div', { class: 'error-box', role: 'alert', hidden: true }, h('p', { class: 'error' }), h('div', { class: 'error-actions' }, retryBtn, reconnectBtn, openLink));
  const cards = loader
    ? h('div', { class: 'loader', 'aria-hidden': 'true' }, h('div', { class: 'deck' }, h('div', { class: 'lcard' }), h('div', { class: 'lcard' }), h('div', { class: 'lcard' })), h('div', { class: 'loader-bar' }))
    : null;
  const showCards = (on) => cards?.classList.toggle('on', on);
  return {
    el: h('div', { class: 'status' }, cards, live, bar, err),
    say(msg) { live.textContent = msg; err.hidden = true; showCards(false); },
    phase(key) {
      live.textContent = t(`phase_${key}`);
      err.hidden = true;
      bar.hidden = true;
      showCards(true);
      cards?.classList.add('indeterminate');
    },
    progress(key, done, total) {
      live.textContent = t(key, { done: fmt(done), total: fmt(total) });
      bar.hidden = false;
      bar.max = Math.max(total, 1);
      bar.value = done;
      if (cards) { showCards(true); cards.classList.remove('indeterminate'); cards.style.setProperty('--p', String(Math.min(1, done / Math.max(total, 1)))); }
    },
    stop() { bar.hidden = true; showCards(false); },
    clear() { live.textContent = ''; bar.hidden = true; err.hidden = true; showCards(false); },
    /**
     * Enseña el error en palabras normales y una acción que lo resuelve: «Reintentar» (si se pasa `retry`),
     * «Volver a conectar» (sesión caducada o falta un permiso) y, con `open`, «Abrir en Spotify».
     */
    fail(e, retry = null, { open = null } = {}) {
      console.error(e);
      recordError(e);
      const info = errorInfo(e);
      live.textContent = '';
      bar.hidden = true;
      showCards(false);
      err.firstChild.textContent = info.text;
      retryBtn.hidden = !retry;
      retryBtn.onclick = retry;
      reconnectBtn.hidden = !info.reconnect;
      openLink.hidden = !open;
      if (open) openLink.href = open;
      err.hidden = false;
    },
  };
}

/**
 * Ejecuta una acción con su estado. Cuenta sus peticiones (Diagnóstico) y, si falla por algo pasajero (red, Spotify
 * lento o caído), ofrece «Reintentar», que repite la acción entera, igual que volver a pulsar el botón.
 */
async function task(status, fn, name = S.tab) {
  if (S.busy) return;
  S.busy = true;
  document.body.classList.add('busy');
  beginAction(name);
  status.clear();
  try {
    await fn();
  } catch (e) {
    status.fail(e, errorInfo(e).transient ? () => task(status, fn, name) : null);
  } finally {
    endAction();
    S.busy = false;
    document.body.classList.remove('busy');
    status.stop();
  }
}

// ---------- Datos ----------

const likedEntry = (prev) => ({
  id: LIKED_ID, name: t('liked'), total: prev?.total ?? null, image: '', owner: '', owned: false,
  collaborative: false, readable: true, isLiked: true, error: prev?.error ?? false,
});

async function loadPlaylists() {
  const raw = (await S.api.getMyPlaylists()).filter(Boolean);
  S.raw = raw;
  S.loadedAt = Date.now();
  // Las playlists de Shuffl se borran antes de crear la siguiente: no se ofrecen como origen en ningún selector.
  S.playlists = organizePlaylists([likedEntry(S.playlists.find((p) => p.isLiked)), ...raw.filter((p) => !isAppPlaylist(p, S.me.id)).map((p) => normalizePlaylist(p, S.me.id))]);
  S.loaded = true;
  S.sourceCache.clear();
  S.pickers.forEach((p) => p.update());
}

const getMixes = () => sanitizeMixes(getItem(KEYS.mixes, []));
const setMixes = (list) => setItem(KEYS.mixes, list);
const nameLabels = () => ({ liked: t('liked'), library: t('allMyMusic') });

/** Hoja inferior con un campo de texto. Devuelve el texto o null si se cancela. */
function askName({ title, value = '' }) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'text', class: 'text', id: 'ask-name', maxlength: '60', value, 'aria-label': title });
    const onKey = (e) => { if (e.key === 'Escape') close(null); if (e.key === 'Enter') close(input.value.trim() || null); };
    const close = (v) => { document.removeEventListener('keydown', onKey); sheet.remove(); resolve(v); };
    const sheet = h('div', { class: 'sheet-backdrop', onclick: (e) => { if (e.target === sheet) close(null); } },
      h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('h2', {}, title), input,
        h('button', { class: 'btn primary', type: 'button', id: 'ask-ok', onclick: () => close(input.value.trim() || null) }, t('save')),
        h('button', { class: 'btn', type: 'button', onclick: () => close(null) }, t('cancel'))));
    document.addEventListener('keydown', onKey);
    document.body.append(sheet);
    input.focus();
    input.select();
  });
}

let tintToken = 0;

/** El fondo toma un degradado suave del color dominante de la portada seleccionada. */
function setTint(pl) {
  return tintFrom(pl && !pl.isLiked ? pl.image : null);
}

/** Fondo sutil con el color dominante de una carátula (la del origen o la primera del resultado). */
async function tintFrom(url) {
  const token = ++tintToken;
  const root = document.documentElement;
  const color = isImageUrl(url) ? await imageDominantColor(url) : null;
  if (token !== tintToken) return;
  if (color) root.style.setProperty('--tint', rgbCss(color)); else root.style.removeProperty('--tint');
}

async function probeLiked() {
  const liked = S.playlists.find((p) => p.isLiked);
  try {
    liked.total = (await S.api.request('GET', '/me/tracks?limit=1')).total;
    liked.error = false;
  } catch (e) {
    console.warn('Tus me gusta no disponible', e.status);
    liked.error = true;
  }
  S.pickers.forEach((p) => p.update());
}

// ---------- Caché en el dispositivo (IndexedDB): gastar poca cuota de Spotify ----------

const DAY_MS = CACHE_TTL_MS;
/** Canciones de una playlist (válidas mientras no cambie su snapshot_id) y de álbumes (no cambian). */
const LONG_TTL_MS = 30 * DAY_MS;
/** Las claves llevan el id de la cuenta: otra cuenta en el mismo navegador no ve ni usa los datos de la anterior. */
const cacheKey = (k) => `${S.me.id}:${k}`;

async function cacheRead(k, maxAge) {
  const v = await idbGet(cacheKey(k));
  const now = Date.now();
  return v && typeof v.t === 'number' && now - v.t < maxAge && now >= v.t ? v.d : undefined;
}

/** Lee de la caché o pide a Spotify y guarda (artistas y lanzamientos 24 h; canciones de álbumes 30 días). */
const inflight = new Map();
/** Dos pantallas que piden lo mismo a la vez (p. ej. al terminar de cargar) comparten la petición en curso. */
function cached(rawKey, fetcher, maxAge = DAY_MS) {
  const key = cacheKey(rawKey);
  if (inflight.has(key)) return inflight.get(key);
  const run = (async () => {
    const hit = await cacheRead(rawKey, maxAge);
    if (hit !== undefined) return hit;
    const data = await fetcher();
    idbSet(key, data);
    return data;
  })().finally(() => inflight.delete(key));
  inflight.set(key, run);
  return run;
}

/**
 * Canciones de una playlist o de Tus me gusta. Con `useCache`, si no ha cambiado desde la última lectura no se vuelve a
 * pedir: las playlists por su snapshot_id y Tus me gusta por el total y la más reciente (una petición en vez de todas).
 * Lo que escribe en su propio origen (Ordenar, Duplicados, «Barajar la misma playlist»…) lee siempre de Spotify.
 */
async function readSource(pl, onProgress, { useCache = false } = {}) {
  if (pl.isLiked) {
    const head = useCache ? await S.api.getLikedHead() : null;
    if (head) {
      const hit = await cacheRead('liked', LONG_TTL_MS);
      if (hit && hit.total === head.total && hit.first === head.first) return { tracks: hit.tracks, skipped: hit.skipped };
    }
    const r = normalizeEntries(await S.api.getLikedTracks(onProgress));
    if (head) idbSet(cacheKey('liked'), { total: head.total, first: head.first, tracks: r.tracks, skipped: r.skipped });
    return r;
  }
  const snap = S.raw.find((p) => p?.id === pl.id)?.snapshot_id;
  if (useCache && snap) {
    const hit = await cacheRead(`pl:${pl.id}`, LONG_TTL_MS);
    if (hit?.snap === snap) return { tracks: hit.tracks, skipped: hit.skipped };
  }
  const r = normalizeEntries(await S.api.getPlaylistItems(pl.id, onProgress));
  if (snap) idbSet(cacheKey(`pl:${pl.id}`), { snap, tracks: r.tracks, skipped: r.skipped });
  return r;
}

/**
 * Antes de fiarse de la caché, la lista de playlists (con sus snapshot_id) tiene que ser reciente: si cambiaste una en
 * Spotify y vuelves a Shuffl, su snapshot_id ya no coincide y se vuelve a leer. Cuesta una petición por cada 50 playlists.
 */
const LIBRARY_FRESH_MS = 60000;
async function ensureFreshLibrary() {
  if (!S.loadedAt || Date.now() - S.loadedAt > LIBRARY_FRESH_MS) await loadPlaylists();
}

async function readSources(list, status, opts = {}) {
  if (opts.useCache && list.some((p) => !p.isLiked)) await ensureFreshLibrary();
  const grand = list.reduce((n, p) => n + (p.total ?? 0), 0);
  const tracks = [];
  const skipped = { local: 0, empty: 0 };
  let base = 0;
  for (const pl of list) {
    const r = await readSource(pl, (d, tot) => status.progress('reading', base + d, Math.max(grand, base + tot)), opts);
    tracks.push(...r.tracks);
    skipped.local += r.skipped.local;
    skipped.empty += r.skipped.empty;
    base += r.tracks.length + r.skipped.local + r.skipped.empty;
  }
  return { tracks, skipped };
}

const skippedCount = (s) => s.local + s.empty;

// ---------- Deshacer ----------

/** Con `soft` no pisa un Deshacer ya guardado (así no se pierde el estado original). */
function saveUndo(playlistId, name, uris, { soft = false } = {}) {
  const prev = getItem(KEYS.undo);
  if (soft && prev) return;
  if (prev?.pending) throw new UserError(t('errPending', { name: prev.name || prev.playlistId }), 'errPending');
  const entry = { playlistId, name, uris, pending: true, date: new Date().toISOString() };
  if (setItem(KEYS.undo, entry, { strict: true })) return;
  // Deshacer va antes que el registro de errores: si el almacenamiento está lleno, se vacía el registro.
  clearErrors();
  if (!setItem(KEYS.undo, entry, { strict: true })) throw new UserError(t('errUndoStorage'), 'errUndoStorage');
}

/** Marca el Deshacer como seguro de aplicar: la escritura terminó y la playlist tiene `count` elementos. */
function finishUndo(playlistId, count) {
  const u = getItem(KEYS.undo);
  if (u?.playlistId === playlistId) setItem(KEYS.undo, { ...u, pending: false, after: count });
}

/** Vuelve a marcar el Deshacer como pendiente antes de tocar su playlist, por si la escritura falla a medias. */
function markUndoPending(playlistId) {
  const u = getItem(KEYS.undo);
  if (u?.playlistId !== playlistId || u.pending) return;
  if (!setItem(KEYS.undo, { ...u, pending: true }, { strict: true })) throw new UserError(t('errUndoStorage'), 'errUndoStorage');
}

async function overwritePlaylist(id, uris, status) {
  markUndoPending(id);
  await S.api.replaceItems(id, uris, (d, tot) => status.progress('saving', d, tot));
  finishUndo(id, uris.length);
}

/** Comprueba el total y la primera página (si se pasa `expected`) antes de escribir con datos leídos antes. */
async function assertUnchanged(playlistId, expectedTotal, expected) {
  const page = await S.api.request('GET', `/playlists/${encodeURIComponent(playlistId)}/items?limit=50&additional_types=track,episode`);
  if (page.total !== expectedTotal) throw new UserError(t('errChanged'), 'errChanged');
  if (!expected) return;
  if (!Array.isArray(page.items)) throw new ApiError(0, 'incomplete');
  const head = normalizeEntries(page.items).tracks;
  if (head.some((x, i) => x.uri !== expected[i]?.uri)) throw new UserError(t('errChanged'), 'errChanged');
}

/**
 * Barajar en la playlist original: desde el formulario se pregunta la primera vez en esta cuenta (luego queda Deshacer);
 * siempre si viene de un acceso rápido (`always`: «Barajar otra vez», una mezcla guardada) o se fueran a perder
 * elementos que Spotify no deja volver a escribir (archivos locales o no disponibles). El «no volver a preguntar» lo
 * guarda `rememberSelf`, solo cuando la escritura ha ido bien.
 */
function confirmSelf(name, skipped, always = false) {
  if (!always && !skipped && getItem(KEYS.selfOk)?.me === S.me?.id) return true;
  const lost = skipped ? ` ${t('confirmLost', { n: fmt(skipped) })}` : '';
  return confirm(t('confirmSelf', { name }) + lost);
}
const rememberSelf = () => setItem(KEYS.selfOk, { me: S.me.id });

function confirmOverwrite(name, skipped) {
  const lost = skipped ? ` ${t('confirmLost', { n: fmt(skipped) })}` : '';
  return confirm(t('confirmOverwrite', { name }) + lost);
}

async function applyUndo(status, expectedId) {
  const u = getItem(KEYS.undo);
  if (!u) return false;
  if (expectedId && u.playlistId !== expectedId) throw new UserError(t('errUndoOther'), 'errUndoOther');
  if (!u.pending && Number.isInteger(u.after)) await assertUnchanged(u.playlistId, u.after);
  if (!confirm(t('confirmUndo', { name: u.name || u.playlistId, date: new Date(u.date).toLocaleString(getLang()) }))) return false;
  await withWriteLock(async () => {
    if (!u.pending && Number.isInteger(u.after)) await assertUnchanged(u.playlistId, u.after);
    markUndoPending(u.playlistId);
    await S.api.replaceItems(u.playlistId, u.uris, (d, tot) => status.progress('saving', d, tot));
  });
  removeItem(KEYS.undo);
  await loadPlaylists();
  return true;
}

// ---------- Playlists de Shuffl: la última de cada categoría (v1.3.1; por categorías desde la v1.5.0) ----------

/** Borrar las antiguas antes de crear (por defecto sí; se desactiva en Ajustes). */
const purgeEnabled = () => getItem(KEYS.purge) !== false;
/** La primera vez se enseña la lista y se pide confirmación; el «no volver a preguntar» es de esta cuenta. */
const purgeConfirmed = () => getItem(KEYS.purgeOk)?.me === S.me?.id;

/** Hoja con lo que se va a borrar y un único botón «Borrar y no volver a preguntar» (y Cancelar). Devuelve si se acepta. */
function confirmPurge(list) {
  return new Promise((resolve) => {
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    const close = (ok) => { document.removeEventListener('keydown', onKey); sheet.remove(); resolve(ok); };
    const sheet = h('div', { class: 'sheet-backdrop', onclick: (e) => { if (e.target === sheet) close(false); } },
      h('div', { class: 'sheet', id: 'purge-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('purgeTitle') },
        h('h2', { class: 'sheet-title' }, t('purgeTitle')),
        h('p', {}, t('purgeLead')),
        h('ul', { class: 'purge-list', id: 'purge-list' }, list.map((p) => h('li', {}, p.name))),
        h('p', { class: 'muted small' }, t('purgeRecover')),
        h('button', { class: 'btn primary', type: 'button', id: 'purge-ok', onclick: () => close(true) }, t('purgeOk')),
        h('button', { class: 'btn', type: 'button', id: 'purge-cancel', onclick: () => close(false) }, t('cancel'))));
    document.addEventListener('keydown', onKey);
    document.body.append(sheet);
    sheet.querySelector('#purge-ok').focus();
  });
}

class CancelledError extends UserError {}

class RetryableError extends Error {
  constructor(cause, retry) {
    super(cause?.message, { cause });
    this.retry = retry;
  }
}

/**
 * Las playlists de Shuffl de tu biblioteca ahora mismo (lectura fresca) que sustituye una nueva de `category`: las de
 * su misma categoría (y una prueba del diagnóstico que se quedara), salvo las de `exclude` (los orígenes).
 */
async function appPlaylistsNow(exclude, category) {
  const mine = (await S.api.getMyPlaylists()).filter((p) => isAppPlaylist(p, S.me.id) && !exclude.includes(p.id));
  const cats = await Promise.all(mine.map(appCategory));
  return mine.filter((_, i) => replacedBy(category, cats[i]));
}

/**
 * Las playlists de Shuffl de categoría «shuffle» de la última lectura de tu biblioteca (sin pedir nada a Spotify), salvo
 * `exclude`. Solo para explicar a cuál sustituye la siguiente baraja.
 */
const categoryMemo = new Map();
async function previousShuffles(exclude) {
  if (!S.me) return [];
  const mine = S.raw.filter((p) => isAppPlaylist(p, S.me.id) && !exclude.includes(p.id));
  const cats = await Promise.all(mine.map((p) => {
    const key = `${p.id}:${p.description ?? ''}`;
    if (!categoryMemo.has(key)) categoryMemo.set(key, appCategory(p));
    return categoryMemo.get(key);
  }));
  return mine.filter((_, i) => cats[i] === 'shuffle');
}

/**
 * Quita `ids` de tu biblioteca y comprueba con GET /me/library/contains que de verdad se han quitado: si Spotify
 * respondiera bien sin quitar nada, se vería el error en vez de ir acumulando playlists. Si un Deshacer apuntaba a una
 * de ellas, se descarta (ya no se puede aplicar). Lanza un error con el motivo real si algo falla.
 */
async function removePlaylists(ids) {
  try {
    await S.api.unfollowPlaylists(ids);
    const uris = ids.map((id) => `spotify:playlist:${id}`);
    // Spotify puede tardar un momento en reflejar el borrado: se mira otra vez antes de dar el error.
    let still = await S.api.libraryContains(uris);
    if (still.some(Boolean)) {
      await wait(1500);
      still = await S.api.libraryContains(uris);
    }
    if (still.some(Boolean)) throw new UserError(t('purgeStillThere'), 'purgeStillThere');
  } catch (e) {
    throw new UserError(t('purgeFailed', { reason: reasonOf(e) }), 'purgeFailed', e);
  }
  if (ids.includes(getItem(KEYS.undo)?.playlistId)) removeItem(KEYS.undo);
  S.raw = S.raw.filter((p) => !ids.includes(p?.id));
}

/**
 * Crea una playlist de Shuffl con `uris` (ya leídas y barajadas, en memoria). Antes quita de tu biblioteca las playlists
 * de Shuffl de su misma `category` (`appCategory`), salvo `protect` (los orígenes de esta baraja).
 * - La hoja de la primera vez va fuera del candado; dentro se vuelve a leer la biblioteca y solo se quita lo que sigue
 *   siendo de Shuffl y estaba en la lista que viste (si renombras una mientras la hoja está abierta, se salva).
 * - Si borrar o crear falla, lanza un error con «Reintentar», que repite solo lo que falta sin volver a leer: si la
 *   playlist llegó a crearse, se rellena esa en vez de crear otra.
 * Devuelve { id, notes }.
 */
async function createAppPlaylist({ key, category, name, description, uris, protect = [] }, status) {
  if (!CATEGORIES.includes(category)) throw new Error(`Categoría desconocida: ${category}`);
  const tag = await tagFor(key ?? 'none');
  const full = withTag(description, tag, name, category);
  let createdId = null;
  const step = async () => {
    const notes = [];
    let confirmed = null;
    if (purgeEnabled() && !purgeConfirmed()) {
      status.phase('cleaning');
      // La playlist de un intento anterior se rellena, no se quita: no se enseña en la hoja.
      const old = await appPlaylistsNow([...protect, createdId].filter(Boolean), category);
      if (old.length) {
        if (!await confirmPurge(old)) throw new CancelledError(t('purgeCancelled'));
        confirmed = new Set(old.map((p) => p.id));
      }
    }
    const id = await withWriteLock(async () => {
      // Una sola lectura fresca: sirve para saber si la playlist de un intento anterior sigue ahí y para borrar.
      // Con el borrado desactivado y sin intento anterior no hace falta leer la biblioteca.
      const fresh = purgeEnabled() || createdId ? await appPlaylistsNow(protect, category) : [];
      if (createdId && !fresh.some((p) => p.id === createdId)) createdId = null;
      if (purgeEnabled()) {
        status.phase('cleaning');
        // Sin la hoja aceptada en esta cuenta solo se borra lo que se enseñó en ella (nada, si no se enseñó).
        const allowed = confirmed ?? (purgeConfirmed() ? null : new Set());
        const old = fresh.filter((p) => p.id !== createdId && (allowed === null || allowed.has(p.id)));
        if (old.length) {
          await removePlaylists(old.map((p) => p.id));
          notes.push(t('purgeDone', { n: fmt(old.length) }));
        }
        // Solo cuando el borrado ha ido bien: si falla, la próxima vez se vuelve a enseñar la lista.
        if (confirmed) setItem(KEYS.purgeOk, { me: S.me.id });
      }
      status.phase('creating');
      try {
        if (createdId) {
          await S.api.replaceItems(createdId, uris, (d, tot) => status.progress('saving', d, tot));
        } else {
          createdId = (await S.api.createPlaylist(name, full)).id;
          await S.api.addItems(createdId, uris, (d, tot) => status.progress('saving', d, tot));
        }
      } catch (e) {
        throw new UserError(t('createFailed', { reason: reasonOf(e) }), 'createFailed', e);
      }
      return createdId;
    });
    setItem(KEYS.lastTarget, id);
    // La copia local de tu biblioteca la incluye (sin leer otra vez): así «Dónde barajar» sabe a cuál sustituirá la próxima.
    if (!S.raw.some((p) => p?.id === id)) S.raw = [...S.raw, { id, name, description: full, owner: { id: S.me.id }, collaborative: false, images: [], tracks: { total: uris.length } }];
    return { id, notes };
  };
  const attempt = async () => {
    try {
      return await step();
    } catch (e) {
      if (e instanceof CancelledError) throw e;
      throw new RetryableError(e, attempt);
    }
  };
  return attempt();
}

/**
 * «Buscar más» y «Volver a barajar» escriben en la playlist que se acaba de crear. Si otra pestaña o dispositivo la ha
 * quitado o la has renombrado, no se toca y se avisa.
 */
async function assertStillAppPlaylist(id) {
  // Dos peticiones en vez de leer toda tu biblioteca: sus datos y si sigue en tu biblioteca.
  let info = null;
  try {
    info = await S.api.getPlaylistInfo(id);
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e;
  }
  const [inLibrary] = info ? await S.api.libraryContains([`spotify:playlist:${id}`]) : [false];
  if (!inLibrary || !isAppPlaylist(info, S.me.id)) throw new UserError(t('playlistGone'), 'playlistGone');
}

/**
 * Crea la playlist y sigue con `after(written)`. Si crear falla, enseña el error real con «Reintentar», que repite
 * solo lo que falló (las canciones siguen en memoria) y después continúa con `after`.
 */
async function commitApp(args, status, after, attempt = () => createAppPlaylist(args, status)) {
  let written;
  try {
    written = await attempt();
  } catch (e) {
    if (!(e instanceof RetryableError)) throw e;
    status.fail(e.cause, () => task(status, () => commitApp(args, status, after, e.retry)));
    return null;
  }
  await after(written);
  return written.id;
}

/** Aviso en lo alto de Inicio con «Entendido». `once`: clave que lo marca como visto para siempre. */
function showNotice(id, text, once = null) {
  document.getElementById(id)?.remove();
  const home = document.getElementById('panel-home');
  if (!home || (once && getItem(once))) return;
  const box = h('div', { class: 'notice', id, role: 'note' },
    h('p', {}, text),
    h('div', { class: 'notice-actions' },
      h('button', { class: 'btn', type: 'button', onclick: () => { box.remove(); if (once) setItem(once, true); } }, t('gotIt'))));
  home.prepend(box);
}


// ---------- Selector de playlists ----------

/**
 * Selector de playlists con buscador. Con `compact` (v1.6, Barajar) enseña solo las primeras `compact` filas (más las
 * marcadas) y «Ver todas (N)» debajo: sin scroll dentro del scroll. Al buscar se ve todo lo que coincide.
 */
function createPicker({ multi, disabledReason, onChange, compact = 0, onShowSelected = null }) {
  const group = `pick-${++pickerSeq}`;
  const selected = new Set();
  const list = h('ul', { class: compact ? 'picker compact' : 'picker', id: `${group}-list` });
  const searchId = `${group}-search`;
  let expanded = !compact;
  const more = compact ? h('button', { class: 'btn small picker-more', type: 'button', id: `${group}-more`, hidden: true, 'aria-controls': `${group}-list`, 'aria-expanded': 'false', onclick: () => {
    expanded = !expanded;
    filter();
  } }) : null;
  function filter() {
    const q = search.value.trim().toLowerCase();
    const rows = [...list.querySelectorAll('li:not(.picker-group)')];
    let n = 0;
    for (const li of rows) {
      const match = q === '' || (li.dataset.name ?? '').includes(q);
      const within = expanded || q !== '' || n < compact || li.querySelector('input:checked');
      li.hidden = !match || !within;
      if (match) n++;
    }
    // El rótulo de «Playlists que sigues» solo si se ve alguna de ellas.
    for (const head of list.querySelectorAll('.picker-group')) {
      let x = head.nextElementSibling;
      let any = false;
      while (x && !x.classList.contains('picker-group')) { if (!x.hidden) any = true; x = x.nextElementSibling; }
      head.hidden = !any;
    }
    // Búsqueda sin resultados: se dice junto al buscador y se ofrece volver a la lista entera.
    const none = q !== '' && rows.length > 0 && n === 0;
    emptyMsg.textContent = none ? t('pickerNoMatch', { q: search.value.trim() }) : '';
    clearBtn.hidden = !none;
    // Sin resultados ya está «Borrar búsqueda» junto al motivo: la × del campo sobra.
    searchX.hidden = search.value === '' || none;
    // Lo elegido sigue valiendo aunque la búsqueda lo esconda: se dice junto a «Borrar búsqueda» (con «Ver» si son varias).
    const sel = none ? picker.getSelected() : [];
    keptBox.hidden = !sel.length;
    setKids(keptBox, sel.length === 1
      ? [t('pickerKeptOne'), ' ', h('strong', {}, sel[0].isLiked ? t('liked') : sel[0].name)]
      : sel.length ? [t('pickerKeptMany', { n: fmt(sel.length) }), ...(onShowSelected ? [h('span', { 'aria-hidden': 'true' }, '·'),
        h('button', { class: 'btn small ghost', type: 'button', id: `${group}-kept-show`, 'aria-label': t('pickerKeptShowLabel', { n: fmt(sel.length) }), onclick: () => onShowSelected() }, t('pickerKeptShow'))] : [])] : []);
    if (more) {
      const total = rows.length;
      more.hidden = q !== '' || total <= compact;
      more.setAttribute('aria-expanded', String(expanded));
      more.textContent = expanded ? t('pickerLess') : t('pickerAll', { n: fmt(total) });
    }
  }
  const search = h('input', { type: 'search', class: 'search', id: searchId, placeholder: t('search'), oninput: () => filter() });
  // Borrar lo escrito: un botón propio de 44 px dentro del campo (la × del navegador, azul, se oculta en CSS).
  const searchX = h('button', { class: 'search-x', type: 'button', hidden: true, 'aria-label': t('pickerClear'), onclick: () => {
    search.value = '';
    filter();
    search.focus();
  } }, icon(...ICONS.close));
  const searchField = h('div', { class: 'search-field' }, search, searchX);
  const emptyMsg = h('p', { class: 'picker-empty-msg', id: `${group}-empty`, role: 'status' });
  const clearBtn = h('button', { class: 'btn small ghost', type: 'button', id: `${group}-clear`, hidden: true, onclick: () => {
    search.value = '';
    filter();
    search.focus();
  } }, t('pickerClear'));
  const keptBox = h('p', { class: 'picker-kept', id: `${group}-kept`, hidden: true });
  const empty = h('div', { class: 'picker-empty' }, emptyMsg, keptBox, clearBtn);

  function followedRow(pl) {
    const cover = isImageUrl(pl.image) ? h('img', { class: 'cover', src: pl.image, alt: '', loading: 'lazy' }) : h('span', { class: 'cover', 'aria-hidden': 'true' }, '♪');
    return h('li', { 'data-name': pl.name.toLowerCase(), class: 'followed' },
      h('button', { class: 'row', type: 'button', onclick: () => showFollowedHelp(pl) }, cover,
        h('span', { class: 'row-text' }, h('span', { class: 'row-name' }, pl.name),
          h('span', { class: 'row-meta' }, [t('cannotRead'), pl.hasCopy !== undefined ? t('hasCopyShort') : ''].filter(Boolean).join(' · ')))));
  }

  function row(pl) {
    if (!pl.isLiked && !pl.readable) return followedRow(pl);
    const reason = disabledReason?.(pl);
    const input = h('input', { type: multi ? 'checkbox' : 'radio', name: group, value: pl.id, disabled: !!reason, onchange: () => {
      if (multi) { if (input.checked) selected.add(pl.id); else selected.delete(pl.id); } else { selected.clear(); selected.add(pl.id); }
      setTint(input.checked ? pl : picker.getSelected().at(-1));
      onChange?.(picker.getSelected());
    } });
    input.checked = selected.has(pl.id);
    const cover = pl.isLiked
      ? h('span', { class: 'cover liked', 'aria-hidden': 'true' }, '♥')
      : isImageUrl(pl.image) ? h('img', { class: 'cover', src: pl.image, alt: '', loading: 'lazy' }) : h('span', { class: 'cover', 'aria-hidden': 'true' }, '♪');
    const songs = pl.total != null ? t('songs', { n: fmt(pl.total) }) : '';
    const meta = reason || (pl.copyOf !== undefined ? [t('yourCopyOf', { name: pl.copyOf }), songs].filter(Boolean).join(' · ') : songs);
    return h('li', { 'data-name': pl.name.toLowerCase(), class: reason ? 'disabled' : '' },
      h('label', { class: 'row' }, input, cover,
        h('span', { class: 'row-text' }, h('span', { class: 'row-name' }, pl.name), h('span', { class: 'row-meta' }, meta))));
  }

  const picker = {
    el: h('div', { class: 'picker-wrap' }, h('label', { class: compact ? 'search-label visually-hidden' : 'search-label', for: searchId }, t('searchLabel')), searchField, empty, list, more, spotifyAttribution()),
    /** Hueco para una acción pequeña al lado del buscador (Barajar: «Elige por mí»). */
    addBeside(el) { const row = h('div', { class: 'search-row' }); searchField.replaceWith(row); row.append(searchField, el); },
    getSelected: () => S.playlists.filter((p) => selected.has(p.id)),
    /** Sustituye la selección por las playlists de `ids` que se puedan elegir. Devuelve cuántas quedaron. */
    setSelected(ids) {
      selected.clear();
      for (const id of ids) if (S.playlists.some((p) => p.id === id && !disabledReason?.(p))) selected.add(id);
      picker.update();
      return selected.size;
    },
    update(silent = false) {
      for (const id of [...selected]) if (!S.playlists.some((p) => p.id === id && !disabledReason?.(p))) selected.delete(id);
      if (!S.loaded) {
        list.replaceChildren(...Array.from({ length: 6 }, () => h('li', { class: 'skeleton-row' }, h('div', { class: 'sk sk-cover' }), h('div', { class: 'sk sk-line' }))));
        list.classList.add('skeleton');
        return;
      }
      list.classList.remove('skeleton');
      let headed = false;
      list.replaceChildren(...S.playlists.flatMap((pl) => {
        const followed = !pl.isLiked && !pl.readable;
        const head = followed && !headed ? [h('li', { class: 'picker-group' }, t('followedGroup'))] : [];
        if (followed) headed = true;
        return [...head, row(pl)];
      }));
      filter();
      if (!silent) onChange?.(picker.getSelected());
    },
  };
  S.pickers.push(picker);
  picker.update(true);
  return picker;
}

function baseReason(pl) {
  if (pl.isLiked) return pl.error ? t('likedUnavailable') : '';
  return pl.readable ? '' : t('notReadable');
}

// ---------- Playlists de otras personas ----------

/** Explica por qué no se puede leer y cómo hacerse una copia propia en Spotify. */
function showFollowedHelp(pl) {
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const close = () => { document.removeEventListener('keydown', onKey); sheet.remove(); };
  const cover = isImageUrl(pl.image) ? h('img', { class: 'cover', src: pl.image, alt: '', loading: 'lazy' }) : null;
  const sheet = h('div', { class: 'sheet-backdrop', onclick: (e) => { if (e.target === sheet) close(); } },
    h('div', { class: 'sheet', id: 'followed-help', role: 'dialog', 'aria-modal': 'true', 'aria-label': pl.name },
      h('div', { class: 'row' }, cover, h('span', { class: 'row-text' }, h('strong', {}, pl.name), pl.owner ? h('span', { class: 'row-meta' }, pl.owner) : null)),
      spotifyAttribution(spotifyUrl(pl.id)),
      h('p', {}, t('followedWhy')),
      pl.hasCopy !== undefined ? h('p', { class: 'note', id: 'followed-has-copy' }, t('followedHasCopy', { name: pl.hasCopy })) : null,
      h('h2', {}, t('copyGuideTitle')),
      h('p', {}, h('strong', {}, `${t('onPhone')}: `), t('copyPhone')),
      h('p', {}, h('strong', {}, `${t('onComputer')}: `), t('copyComputer')),
      h('p', { class: 'muted' }, t('copyThenRefresh')),
      h('div', { class: 'actions' },
        h('a', { class: 'btn primary', href: spotifyUrl(pl.id), target: '_blank', rel: 'noopener noreferrer', id: 'followed-open' }, t('openInSpotify')),
        h('button', { class: 'btn', type: 'button', id: 'followed-close', onclick: close }, t('close')))));
  document.addEventListener('keydown', onKey);
  document.body.append(sheet);
  sheet.querySelector('#followed-close').focus();
}

/** Comparte el enlace de la playlist: hoja de compartir del sistema, o copiar el enlace, o mostrarlo para copiarlo a mano. */
async function shareLink(playlistId, info) {
  setKids(info);
  if (S.demo) { flash(h('p', { id: 'share-done' }, t('demoNoSpotify'))); return; }
  const url = spotifyUrl(playlistId);
  try {
    if (navigator.share) {
      await navigator.share({ title: APP_NAME, url });
    } else {
      await navigator.clipboard.writeText(url);
      flash(h('p', { id: 'share-done' }, t('linkCopied')));
    }
  } catch (e) {
    if (e?.name === 'AbortError') return;
    setKids(info, copyBox(url));
  }
}

// ---------- Reproducir ahora ----------

function chooseDevice(devices) {
  return new Promise((resolve) => {
    const onKey = (e) => { if (e.key === 'Escape') close(null); };
    const close = (value) => {
      document.removeEventListener('keydown', onKey);
      sheet.remove();
      resolve(value);
    };
    const sheet = h('div', { class: 'sheet-backdrop', onclick: (e) => { if (e.target === sheet) close(null); } },
      h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('chooseDevice') },
        h('h2', { class: 'q-title' }, t('chooseDevice')),
        // Una fila por dispositivo (icono, nombre y tipo debajo), como la lista de dispositivos de un reproductor.
        h('div', { class: 'sheet-rows' }, devices.map((d) => h('button', { class: 'sheet-row', type: 'button', onclick: () => close(d) },
          icon(...ICONS.speaker), h('span', { class: 'sheet-row-text' }, h('span', { class: 'sheet-row-name' }, d.name), h('span', { class: 'sheet-row-sub' }, d.type))))),
        h('button', { class: 'btn', type: 'button', onclick: () => close(null) }, t('cancel'))));
    document.addEventListener('keydown', onKey);
    document.body.append(sheet);
    sheet.querySelector('button').focus();
  });
}

/** Espera antes de mirar qué suena: Spotify tarda un momento en cambiar de playlist. */
const VERIFY_DELAY_MS = 1200;
/** Merece la pena repetir la orden una vez (el móvil estaba dormido, o Spotify la aceptó sin hacerla). */
const PLAY_RETRY = new Set(['shuffle', 'paused', 'idle', 'other', 'asleep', 'device']);

/**
 * Da la orden (reproducir desde la primera y apagar el aleatorio) y mira con GET /me/player si de verdad suena esta
 * playlist en orden. Devuelve 'ok', 'sent' (no se pudo comprobar) o el problema (ver player.js).
 */
async function startAndVerify(playlistId, device) {
  try {
    await S.api.play(playlistId, device.id);
    await S.api.setShuffle(false, device.id);
  } catch (e) {
    const problem = playProblem(e);
    if (problem) return problem;
    throw e;
  }
  await wait(VERIFY_DELAY_MS);
  try {
    return checkPlayback(await S.api.getPlayer(), playlistId);
  } catch (e) {
    if (isQuota(e)) throw e;
    return 'sent';
  }
}

/** Mensaje claro de lo que ha pasado al reproducir, con la acción que lo arregla («Abrir en Spotify», «Volver a intentar»). */
function showPlayOutcome(info, outcome, { device, playlistId, again }) {
  const open = h('a', { class: 'btn', href: spotifyUrl(playlistId), target: '_blank', rel: 'noopener noreferrer', id: 'play-open' }, t('openInSpotify'));
  const retry = h('button', { class: 'btn primary', type: 'button', id: 'play-again', onclick: again }, t('playAgain'));
  const name = device?.name ?? '';
  const msg = {
    ok: t('playOk', { device: name }), sent: t('playSent', { device: name }),
    none: t('playNoDevice'), device: t('playNoDevice'), asleep: t('playAsleep', { device: name || 'Spotify' }),
    restricted: t('playRestricted'), premium: t('playPremium'), forbidden: t('playForbidden'),
    shuffle: t('playShuffleOn', { device: name }), paused: t('playNotStarted'), idle: t('playNotStarted'), other: t('playNotStarted'),
  }[outcome] ?? t('playNotStarted');
  const ok = outcome === 'ok' || outcome === 'sent';
  // En la demo no suena nada: se dice que es una simulación, nunca «Sonando en…».
  if (ok) { setKids(info); flash(h('p', { class: 'play-ok', id: 'play-msg' }, S.demo ? t('playOkDemo') : msg)); return; }
  const canRetry = ['none', 'device', 'asleep', 'paused', 'idle', 'other'].includes(outcome);
  setKids(info,
    h('p', { class: 'play-warn', id: 'play-msg' }, msg),
    h('div', { class: 'actions' }, canRetry ? retry : null, open));
}

async function playNow(playlistId, info, status) {
  setKids(info);
  const again = () => playNow(playlistId, info, status);
  await task(status, async () => {
    status.phase('devices');
    const pick = pickDevice(await S.api.getDevices());
    if (pick.problem) { status.clear(); showPlayOutcome(info, pick.problem, { playlistId, again }); return; }
    const device = pick.device ?? await chooseDevice(pick.choose);
    if (!device) { status.clear(); return; }
    status.phase('starting');
    let outcome = await startAndVerify(playlistId, device);
    if (PLAY_RETRY.has(outcome)) outcome = await startAndVerify(playlistId, device);
    status.clear();
    showPlayOutcome(info, outcome, { device, playlistId, again });
  }, 'play');
}

// ---------- Resultado compartido ----------

/** «1 h 23 min» o «45 min». */
function formatDuration(ms) {
  const min = Math.max(0, Math.round(ms / MINUTE));
  return min >= 60 ? t('durationHours', { h: Math.floor(min / 60), m: min % 60 }) : t('minutesShort', { n: min });
}

/**
 * Hueco de carátula de 48 px: siempre ocupa lo mismo (nada salta al cargar). Dentro, la imagen que ya trae la respuesta
 * de Spotify, entera (sin recortar, deformar ni nada encima) y en diferido; si no hay o falla, queda el hueco con ♪.
 */
function coverSlot(url) {
  const slot = h('span', { class: 'cover-slot', 'aria-hidden': 'true' }, h('span', { class: 'cover-note' }, '♪'));
  if (isImageUrl(url)) {
    const img = h('img', { class: 'track-cover', src: url, alt: '', loading: 'lazy', decoding: 'async', width: '48', height: '48' });
    img.addEventListener('error', () => img.remove(), { once: true });
    slot.append(img);
  }
  return slot;
}

/** «3:07»: la duración de una canción, en minutos y segundos. */
const clockLabel = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/**
 * Fila común de canción (o álbum, o artista): carátula, título y debajo artistas u otro dato; a la derecha, la duración
 * si ya está en memoria (no se pide nada para mostrarla). El número de orden lo pone el CSS en las listas de resultado.
 */
function trackRow(tr, i = 0, { extra = null } = {}) {
  return h('li', { class: 'track', style: `--i:${Math.min(i, 12)}` },
    coverSlot(tr.thumb),
    h('span', { class: 'track-text' }, h('span', { class: 'track-name' }, tr.name), h('span', { class: 'track-artist' }, tr.sub ?? artistsOf(tr))),
    tr.durationMs > 0 ? h('span', { class: 'track-dur' }, clockLabel(tr.durationMs)) : null,
    extra);
}

/**
 * Filas que se ven al terminar. «Ver N canciones más» (o entrar en «Editar canciones») pinta todas las demás: ya están en
 * memoria (carátulas incluidas, en la misma respuesta), así que no hace falta ninguna petición más.
 */
const RESULT_PREVIEW = 12;

/**
 * Aviso breve abajo, encima de las pestañas y de la barra fija (popover manual: no roba el foco ni empuja la lista). Para
 * confirmaciones («Reproducción simulada…», «Enlace copiado»): se quedan hasta que pulsas × o cambias de pantalla, y se
 * anuncian al lector. `p` es el párrafo con su id y su clase.
 */
function flash(p) {
  closeFlash();
  const prev = document.activeElement;
  const box = h('div', { class: 'flash', id: 'flash', role: 'region', 'aria-label': t('noticeRegion'), popover: 'manual' },
    p,
    h('button', { class: 'icon-btn flash-close', type: 'button', id: 'flash-close', 'aria-label': t('close'), onclick: () => {
      const had = box.contains(document.activeElement);
      box.remove();
      if (had && prev?.isConnected) prev.focus();
    } }, '×'));
  document.body.append(box);
  try { box.showPopover?.(); } catch { /* sin popover: se ve igual, fijo abajo */ }
  announce(p.textContent);
}
const closeFlash = () => document.getElementById('flash')?.remove();

/**
 * Deslizar una fila hacia la izquierda (o tocar su ×) la quita de la lista. `onRemove(tr, li)` hace el resto.
 * Solo se mueve la propia fila con transform (sin tocar el layout hasta que se va): fluido en el iPhone.
 */
function makeRemovable(li, tr, onRemove) {
  const btn = h('button', { class: 'track-remove', type: 'button', 'aria-label': t('removeSong', { name: tr.name }), onclick: () => go() }, '×');
  li.append(btn);
  li.classList.add('removable');
  let x0 = null;
  let y0 = 0;
  let dx = 0;
  const go = () => {
    if (li.classList.contains('gone')) return;
    if (S.busy) { li.style.transform = ''; return; }
    // Con teclado, el foco pasa a la × de la fila siguiente (o la anterior): no cae en la página al irse esta.
    if (li.contains(document.activeElement)) {
      const next = [li.nextElementSibling, li.previousElementSibling].find((x) => x && !x.hidden && !x.classList.contains('gone'));
      next?.querySelector('.track-remove')?.focus();
    }
    li.classList.add('gone');
    onRemove(tr, li);
    if (prefersReducedMotion()) li.remove(); else setTimeout(() => li.remove(), 220);
  };
  // Deslizar es un atajo dentro de «Editar canciones»: fuera de ese modo la fila no se mueve (nada se quita sin querer).
  li.addEventListener('touchstart', (e) => {
    if (!li.closest('.tracks.editing')) { x0 = null; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; li.style.transition = 'none';
  }, { passive: true });
  li.addEventListener('touchmove', (e) => {
    if (x0 === null) return;
    const p = e.touches[0];
    // Si el dedo va más en vertical, es scroll: la fila no se mueve.
    if (Math.abs(p.clientY - y0) > Math.abs(p.clientX - x0)) { dx = 0; li.style.transform = ''; return; }
    dx = Math.min(0, p.clientX - x0);
    li.style.transform = `translateX(${dx}px)`;
  }, { passive: true });
  li.addEventListener('touchend', () => {
    li.style.transition = '';
    if (dx < -90) go(); else li.style.transform = '';
    x0 = null;
  }, { passive: true });
}

/**
 * Si un elemento se ve entero entre la cabecera (con la franja de la demo) y lo fijo de abajo (pestañas y barras de
 * acción del móvil). Para llevar el foco a algo visible sin mover la página.
 */
function onScreen(el) {
  if (!el?.isConnected || !el.getClientRects().length) return false;
  const top = document.querySelector('.top');
  const strip = top?.querySelector('.demo-strip');
  const head = !top || getComputedStyle(top).position === 'static' ? 0 : Math.max(top.getBoundingClientRect().bottom,
    strip && getComputedStyle(strip).visibility !== 'hidden' ? strip.getBoundingClientRect().bottom : 0);
  const floors = [...document.querySelectorAll('nav.tabs, .shuffle-cta, .edit-dock, .summary-share')]
    .filter((x) => x.getClientRects().length && getComputedStyle(x).position === 'fixed' && x.getBoundingClientRect().top > innerHeight / 2)
    .map((x) => x.getBoundingClientRect().top);
  const floor = Math.min(innerHeight, ...floors);
  const r = el.getBoundingClientRect();
  return r.top >= head - 0.5 && r.bottom <= floor + 0.5;
}

/** Aviso del resultado que remite a una acción (va junto a la fila principal, no debajo de todo). */
const isActionNote = (n) => n instanceof Node && n.classList.contains('note-action');
let resultSeq = 0;

/**
 * Carátula de la cabecera del resultado, entera y sin nada encima: la portada de Shuffl recién subida; si no hay, la de
 * la playlist en Spotify (barajar la original) o, como hace Spotify con las playlists sin portada, un mosaico con las
 * cuatro primeras carátulas. Sin ninguna, el hueco con ♪.
 */
function resultCover(playlistId, tracks) {
  const img = (src) => {
    const el = h('img', { src, alt: '', decoding: 'async' });
    el.addEventListener('error', () => el.remove(), { once: true });
    return el;
  };
  const own = S.covers.get(playlistId);
  const image = S.playlists.find((p) => p.id === playlistId)?.image;
  const thumbs = [...new Set(tracks.map((x) => x.thumb).filter(isImageUrl))];
  const art = own ? img(own) : isImageUrl(image) ? img(image)
    : thumbs.length >= 4 ? h('span', { class: 'result-mosaic' }, thumbs.slice(0, 4).map(img)) : thumbs[0] ? img(thumbs[0]) : null;
  return h('div', { class: 'result-cover', 'aria-hidden': 'true' }, h('span', { class: 'cover-note' }, '♪'), art);
}

/**
 * Resultado común, como la vista de una playlist. A un lado (fija en escritorio) todo lo que se hace con ella:
 * «‹ Volver a…» arriba, la carátula entera junto al nombre, canciones y duración, sobre el tinte de su color; debajo, la
 * barra de acciones: iconos a la izquierda (la propia de la pantalla, `headExtra`: «Barajar otra vez»; «Editar
 * canciones», Deshacer si se puede y «Más acciones»: Abrir en Spotify, Compartir, `extra`) y reproducir en el círculo
 * lima a la derecha. Una acción con texto (`headAction`: «Añadir más canciones») va debajo, en su píldora. Al otro
 * lado, la lista: las primeras filas y «Ver N canciones más», que enseña todas.
 * Si se puede editar, «Editar canciones» es la entrada en todos los tamaños: enseña todas las canciones, las × (y
 * deslizar, con el dedo) solo dentro de ese modo, y en el móvil «Terminar» queda fijo encima de las pestañas. Lo quitado
 * se guarda y se puede deshacer junto a la lista. En la demo, la reproducción se dice simulada, no hay «Abrir en Spotify»
 * (la playlist no existe) y una línea lo explica; «Conectar mi Spotify» ya está en la cabecera.
 * Al terminar, el foco va al nombre y se anuncia lo creado. `kicker`: línea corta encima del nombre («Listo»).
 */
function renderResult(container, status, o) {
  closeFlash();
  const undoBtn = h('button', { class: 'btn small', type: 'button', id: 'result-undo', hidden: true, 'aria-label': t('undo'), title: t('undo'), onclick: () => task(status, async () => {
    if (await applyUndo(status, o.playlistId)) { status.say(t('undone')); undoBtn.hidden = true; }
  }) }, icon(...ICONS.undo), h('span', {}, t('undoShort')));
  // Lo de quitar canciones (guardando, guardado, error con «Reintentar») se dice junto a la lista, no arriba del todo.
  const listStatus = createStatus();
  listStatus.el.id = 'list-status';
  const sync = () => { const u = getItem(KEYS.undo); undoBtn.hidden = !(u && u.playlistId === o.playlistId); };
  sync();
  const info = h('div', { class: 'play-info', role: 'status' });
  const name = o.name ?? S.raw.find((p) => p.id === o.playlistId)?.name ?? '';
  let tracks = [...o.tracks];
  const meta = h('p', { class: 'result-meta', id: 'result-meta' });
  const totalLabel = () => t('resultMeta', { n: fmt(tracks.length), dur: formatDuration(tracks.reduce((n, tr) => n + (tr.durationMs || 0), 0)) });
  const syncMeta = () => { meta.textContent = totalLabel(); };
  let rowsEl = null;

  // Quitar canciones (solo en playlists de Shuffl): se guarda en Spotify un momento después del último gesto, de una vez.
  container.cancelPending?.();
  let saveTimer = null;
  let pending = false;
  let rev = 0;
  /** Guarda lo quitado. «Pendiente» solo se limpia cuando Spotify lo ha guardado entero: si falla, «Reintentar» lo repite. */
  const writeRemovals = async (st = status) => {
    clearTimeout(saveTimer);
    if (!pending) return;
    const v = ++rev;
    const uris = tracks.map((x) => x.uri);
    // Errores que reintentar no arregla (la quitaste toda, o ya no es de Shuffl): no queda nada que guardar ahí.
    if (!uris.length) { pending = false; throw new UserError(t('errEmpty'), 'errEmpty'); }
    st.phase('saving');
    try {
      await withWriteLock(async () => {
        await assertStillAppPlaylist(o.playlistId);
        await overwritePlaylist(o.playlistId, uris, st);
      });
    } catch (e) {
      if (e instanceof UserError && e.code === 'playlistGone') pending = false;
      throw e;
    }
    if (rev === v) pending = false;
  };
  const saveRemovals = () => {
    if (S.busy) { saveTimer = setTimeout(saveRemovals, 800); return; }
    task(listStatus, async () => { await writeRemovals(listStatus); listStatus.say(t(S.demo ? 'removedSavedDemo' : 'removedSaved')); }, 'remove');
  };
  const scheduleSave = () => {
    pending = true;
    rev++;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveRemovals, 1200);
  };
  /** Al volver, el foco va al título de la pantalla (el resultado desaparece: no se queda en la página). */
  const leave = () => {
    o.onBack?.();
    const panel = container.closest('.panel');
    const head = [...(panel?.querySelectorAll('.tool-title') ?? [])].find((x) => x.checkVisibility?.() ?? x.offsetParent);
    if (head) { window.scrollTo(0, 0); focusHeading(head); }
  };
  const back = () => {
    if (!pending) { leave(); return; }
    if (S.busy) return;
    clearTimeout(saveTimer);
    task(listStatus, () => writeRemovals(listStatus), 'remove').then(() => { if (!pending) leave(); });
  };

  // Deshacer lo quitado: la última canción vuelve a su sitio, en la lista y (con el mismo guardado) en la playlist.
  const removedStack = [];
  const undoRemove = h('button', { class: 'btn small', type: 'button', id: 'undo-remove', onclick: () => restore() }, icon(...ICONS.undo), h('span', {}, t('undoRemove')));
  const removedMsg = h('p', { class: 'removed-msg', id: 'removed-msg' });
  const removedBar = h('div', { class: 'removed-bar', id: 'removed-bar', hidden: true }, removedMsg, undoRemove);
  // En la barra fija de la edición (móvil): «Editando · 2 quitadas» y Deshacer, junto a «Terminar».
  const dockText = h('p', { class: 'edit-dock-text', id: 'edit-dock-text' });
  const dockUndo = h('button', { class: 'btn small', type: 'button', id: 'edit-dock-undo', hidden: true, onclick: () => restore() }, icon(...ICONS.undo), h('span', {}, t('undoShort')));
  const syncRemoved = () => {
    const last = removedStack.at(-1);
    removedBar.hidden = !last;
    if (last) removedMsg.textContent = t('removedOne', { name: last.tr.name });
    dockText.textContent = removedStack.length ? t('editingCount', { n: fmt(removedStack.length) }) : t('editingNow');
    dockUndo.hidden = !last;
    if (last) dockUndo.setAttribute('aria-label', t('undoRemoveNamed', { name: last.tr.name }));
  };
  const rowOf = new WeakMap();
  const rowFor = (tr, i) => {
    const li = trackRow(tr, i);
    if (o.editable) makeRemovable(li, tr, onRemove);
    rowOf.set(tr, li);
    return li;
  };
  const onRemove = (tr, li) => {
    const index = tracks.indexOf(tr);
    tracks = tracks.filter((x) => x !== tr);
    removedStack.push({ tr, index });
    o.onTracks?.(tracks, tr);
    syncMeta();
    syncRows();
    syncRemoved();
    announce(t('removedOne', { name: tr.name }));
    scheduleSave();
  };
  function restore() {
    if (S.busy) return;
    const fromDock = dockUndo.contains(document.activeElement);
    const item = removedStack.pop();
    if (!item) return;
    tracks.splice(Math.min(item.index, tracks.length), 0, item.tr);
    const li = rowFor(item.tr, 0);
    li.style.animation = 'none';
    // Delante de la primera canción que la sigue en la lista y sigue pintada (la de al lado puede haberse ido también).
    const anchor = tracks.slice(tracks.indexOf(item.tr) + 1).map((x) => rowOf.get(x))
      .find((r) => r?.isConnected && !r.classList.contains('gone')) ?? null;
    rowsEl.insertBefore(li, anchor);
    o.onTracks?.(tracks, item.tr, true);
    syncMeta();
    syncRows();
    syncRemoved();
    announce(t('restoredOne', { name: item.tr.name }));
    if (undoRemove.contains(document.activeElement) && !removedStack.length) li.querySelector('.track-remove')?.focus();
    // Desde la barra fija, si ya no queda nada que deshacer, el foco pasa a «Terminar» (a la vista, al lado).
    if (fromDock && dockUndo.hidden) editDock?.querySelector('#edit-done')?.focus();
    scheduleSave();
  }

  // Lista: primero unas pocas; «Ver N canciones más» (o «Editar canciones») pinta todas las demás de una vez. Lo que se
  // quita solo se puede quitar de lo pintado, así que lo que falta por pintar es siempre el final de `o.tracks`.
  const short = o.tracks.length <= RESULT_PREVIEW + 3;
  let painted = short ? o.tracks.length : RESULT_PREVIEW;
  const showAll = h('button', { class: 'btn small show-all', type: 'button', id: 'show-all-tracks', onclick: () => {
    const first = paintAll();
    // El botón desaparece: el foco pasa a la primera canción que acaba de salir.
    if (first) { first.tabIndex = -1; first.focus(); }
  } });
  /** Pinta las que faltan y devuelve la primera nueva. */
  function paintAll() {
    if (painted >= o.tracks.length) return null;
    const rest = o.tracks.slice(painted).map((tr, i) => rowFor(tr, painted + i));
    painted = o.tracks.length;
    rowsEl.append(...rest);
    syncRows();
    return rest[0];
  }
  function syncRows() {
    if (!rowsEl) return;
    const left = o.tracks.length - painted;
    showAll.hidden = !left;
    showAll.textContent = t('showMoreTracks', { n: fmt(left) });
  }
  rowsEl = h('ol', { class: 'tracks', id: 'result-tracks', 'aria-label': t('preview') }, o.tracks.slice(0, painted).map(rowFor));
  syncMeta();
  syncRows();

  // Editar: la misma entrada con ratón y con el dedo. Las × solo salen dentro del modo; con el dedo, deslizar es un atajo.
  // Dentro del modo, una línea dice cómo se quita y que se guarda solo (y se puede deshacer); también la oye el lector
  // desde «Terminar» (aria-describedby; id propio, porque cada pantalla con resultado tiene el suyo).
  const hintId = `editing-hint-${++resultSeq}`;
  const editingHint = h('p', { class: 'muted small editing-hint', id: hintId }, h('span', { class: 'hint-touch' }, t('editingHintTouch')), h('span', { class: 'hint-mouse' }, t('editingHint')),
    ' ', t(S.demo ? 'editingSavesDemo' : 'editingSaves'));
  const setEditing = (on) => {
    editBtn.setAttribute('aria-pressed', String(on));
    rowsEl.classList.toggle('editing', on);
    container.classList.toggle('is-editing', on);
    editBtn.title = t(on ? 'editDone' : 'editTracks');
    if (on) editBtn.setAttribute('aria-describedby', hintId); else editBtn.removeAttribute('aria-describedby');
    setKids(editBtn, icon(...ICONS[on ? 'check' : 'edit']), h('span', {}, t(on ? 'editDone' : 'editTracks')));
    // Para quitar hay que ver la lista entera.
    if (on) paintAll();
  };
  // En la barra de acciones es un icono (lápiz); pulsado, «✓ Terminar» con su texto a la vista.
  const editBtn = h('button', { class: 'btn small edit-toggle', type: 'button', id: 'edit-tracks', title: t('editTracks'), 'aria-pressed': 'false', 'aria-controls': 'result-tracks', onclick: () => {
    setEditing(editBtn.getAttribute('aria-pressed') !== 'true');
  } }, icon(...ICONS.edit), h('span', {}, t('editTracks')));
  container.classList.remove('is-editing');
  // Mientras editas, en el móvil «Terminar» queda fijo encima de las pestañas (con su sitio reservado al final de la
  // página): no hay que volver arriba para salir. Va fuera del resultado, junto a él, y solo se ve en modo edición.
  container.nextElementSibling?.classList.contains('edit-dock') && container.nextElementSibling.remove();
  /**
   * «Terminar» desde la barra fija: la página no se mueve y el foco va a algo que se ve. «Editar canciones» si está en
   * pantalla; si no, la primera canción a la vista (o el nombre de la playlist). Nunca a un botón 800 px más arriba.
   */
  const finishEditing = () => {
    setEditing(false);
    const target = [editBtn, ...rowsEl.querySelectorAll('.track:not(.gone)'), title].find((el) => onScreen(el));
    if (target && target !== editBtn && !target.hasAttribute('tabindex')) target.tabIndex = -1;
    (target ?? editBtn).focus({ preventScroll: true });
  };
  const editDock = o.editable ? h('div', { class: 'edit-dock', id: 'edit-dock' },
    dockText,
    h('div', { class: 'edit-dock-actions' }, dockUndo,
      h('button', { class: 'btn', type: 'button', id: 'edit-done', onclick: () => finishEditing() }, icon(...ICONS.check), h('span', {}, t('editDone'))))) : null;
  syncRemoved();
  if (editDock) { container.after(editDock); dockCta(editDock); }

  // «· Shuffl» no se queda solo al principio de una línea: el espacio de antes del punto no parte.
  const title = h('h2', { class: 'result-title', id: 'result-playlist', tabindex: '-1' }, name.replace(/ ·/g, '\u00a0·'));
  // «Más acciones»: lo que no cabe en la fila. Menú en un popover justo después de su botón (Esc o tocar fuera lo
  // cierra), con focusgroup («menu»: una parada de tabulador y flechas); donde no hay focusgroup, roles y teclas a mano.
  // En la demo la playlist no existe en Spotify: sin «Abrir en Spotify».
  const menuId = `result-menu-${++resultSeq}`;
  const menu = h('div', { class: 'mix-menu result-menu', id: menuId, popover: 'auto' });
  const menuItem = (el) => {
    el.className = 'mix-menu-item';
    el.addEventListener('click', () => menu.hidePopover?.());
    return el;
  };
  const menuItems = [
    S.demo ? null : h('a', { href: spotifyUrl(o.playlistId), target: '_blank', rel: 'noopener noreferrer', id: 'open-spotify' }, icon(...ICONS.external), h('span', {}, t('openInSpotify'))),
    h('button', { type: 'button', id: 'share-link', onclick: () => shareLink(o.playlistId, info) }, icon(...ICONS.share), h('span', {}, t('share'))),
    ...(o.extra ?? []),
  ].filter(Boolean).map(menuItem);
  // Nombre con aria-label: #result-more se repite en cada pantalla con resultado (como #play-now), así que
  // aria-labelledby podría apuntar al de otra.
  const group = h('div', { focusgroup: 'menu nomemory', 'aria-label': t('moreActions') }, menuItems);
  if (!('focusGroup' in HTMLElement.prototype)) {
    group.setAttribute('role', 'menu');
    for (const item of menuItems) if (!item.hasAttribute('role')) item.setAttribute('role', 'menuitem');
    group.addEventListener('keydown', (e) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      const i = menuItems.indexOf(document.activeElement);
      if (i < 0) return;
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? menuItems.length - 1 : (i + (e.key === 'ArrowUp' ? -1 : 1) + menuItems.length) % menuItems.length;
      e.preventDefault();
      menuItems[next].focus({ preventScroll: true });
    });
  }
  menu.append(group);
  const moreBtn = h('button', { class: 'btn small more-actions', type: 'button', id: 'result-more', title: t('moreActions'), popovertarget: menuId, 'aria-expanded': 'false', 'aria-haspopup': 'menu' },
    icon(...ICONS.dots), h('span', {}, t('moreActions')));
  menu.addEventListener('toggle', (e) => {
    moreBtn.setAttribute('aria-expanded', String(e.newState === 'open'));
    // Abierto con el teclado, el foco entra en la primera acción.
    if (e.newState === 'open' && moreBtn.matches(':focus-visible')) menuItems[0]?.focus();
  });
  // Barra de acciones (como la de una playlist): a la izquierda, iconos con su nombre en `title` y para el lector
  // (barajar otra vez, editar, deshacer, más acciones); a la derecha, reproducir en el círculo lima. En la demo, su
  // nombre es «Simular reproducción» y la línea de la demo, justo encima, explica que la playlist no está en Spotify.
  if (o.headExtra && !o.headExtra.title) o.headExtra.title = o.headExtra.textContent.trim();
  const tools = [o.headExtra ?? null, o.editable ? editBtn : null, undoBtn, menuItems.length ? moreBtn : null, menuItems.length ? menu : null];
  const playLabel = t(S.demo ? 'playNowDemo' : 'playNow');
  // Demo: una línea discreta bajo el nombre (la salida a tu cuenta ya está en la cabecera).
  // Y, en la misma línea, lo que daría conectar tu cuenta (sin tarjeta ni otra fila que baje la lista).
  const demoNote = S.demo ? h('p', { class: 'demo-note', id: 'demo-note' }, t('demoResultLine'), ' ',
    h('span', { class: 'demo-real', id: 'demo-real' }, t('demoRealLine'))) : null;
  setKids(container, h('div', { class: 'result-grid' }, h('div', { class: 'result-side' },
    o.onBack ? h('button', { class: 'back-link back-icon', type: 'button', id: 'result-back', title: o.backLabel ?? t('backToPick'), onclick: () => back() },
      icon(...ICONS.back), h('span', { class: 'visually-hidden' }, o.backLabel ?? t('backToPick'))) : null,
    h('header', { class: 'result-head' },
      h('div', { class: 'result-hero' },
        resultCover(o.playlistId, tracks),
        // Antetítulo: el genérico «Listo» solo lo oye el lector; uno con datos propios (por tiempo, «45 min ± 2»;
        // Duplicados, cuántas se quitaron; Ordenar, Copia…) se ve, porque no está en otro sitio.
        h('div', { class: 'result-heading' }, h('p', { class: o.kicker || o.title ? 'result-kicker' : 'result-kicker visually-hidden' }, o.kicker || o.title || t('resultDone')), title, meta)),
      demoNote,
      h('div', { class: 'result-actions', role: 'group', 'aria-label': t('resultActions') },
        h('div', { class: 'result-tools' }, tools.filter(Boolean)),
        h('button', { class: 'btn primary play-btn', type: 'button', id: 'play-now', title: playLabel, onclick: () => playNow(o.playlistId, info, status) },
          icon(...ICONS.play), h('span', { class: 'visually-hidden' }, playLabel))),
      // La acción propia con texto (Novedades: «Añadir más canciones») y, debajo, el aviso que remite a ella
      // (.note-action, p. ej. «15 canciones · máximo 3 por artista»).
      o.headAction ?? null,
      o.notes.filter(isActionNote),
      info),
    ...o.notes.filter((n) => !isActionNote(n)).map((n) => (n instanceof Node ? n : h('p', { class: 'note' }, n)))),
  h('div', { class: 'result-body' },
    // Cabecera de columnas (en ancho): número, título y duración. En el móvil solo queda el título para el lector.
    h('div', { class: 'list-head' },
      h('span', { class: 'list-num', 'aria-hidden': 'true' }, '#'),
      h('h3', { class: 'list-title' }, t('resultSongs')),
      h('span', { class: 'list-dur', 'aria-hidden': 'true' }, icon(...ICONS.clock))),
    o.editable ? editingHint : null,
    o.editable ? listStatus.el : null,
    rowsEl,
    o.editable ? removedBar : null,
    showAll,
    spotifyAttribution(spotifyUrl(o.playlistId)))),
  );
  container.playNow = () => playNow(o.playlistId, info, status);
  // Tirar hacia abajo en el resultado rebaraja (si la pantalla lo permite); fuera del resultado, refresca las playlists.
  container.pullAction = o.reshuffle ?? null;
  container.lastOptions = o;
  container.cancelPending = () => { clearTimeout(saveTimer); pending = false; };
  container.listStatus = listStatus;
  /** Para usar dentro de otra tarea (p. ej. «Añadir más canciones») antes de escribir en la misma playlist. */
  container.flushPending = writeRemovals;
  container.hidden = false;
  if (o.scrollTop !== false) window.scrollTo(0, 0);
  // Cada resultado guarda su color y lo vuelve a poner al mostrarse su pantalla (otra pudo cambiarlo mientras).
  container.tint = o.tint === false ? null : () => tintFrom(o.tintUrl ?? tracks.find((x) => x.thumb)?.thumb);
  container.tint?.();
  celebrate(container);
  // El foco va al nombre (no se queda en la página) y se anuncia qué se ha creado.
  focusHeading(title, { scroll: o.scrollTop === false });
  announce(t('resultAnnounce', { name, total: totalLabel() }));
  return sync;
}

const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/**
 * Web Locks: si dos pestañas (por ejemplo, dos órdenes de Siri seguidas) barajan a la vez, escriben una detrás de otra.
 * Espera como mucho 30 s: iOS congela pestañas en segundo plano y una podría no soltar nunca el candado.
 */
async function withWriteLock(fn) {
  if (!navigator.locks) return fn();
  try {
    return await navigator.locks.request('shuffl-write', { signal: AbortSignal.timeout(30000) }, fn);
  } catch (e) {
    if (e?.name === 'AbortError' || e?.name === 'TimeoutError') throw new UserError(t('errOtherTab'), 'errOtherTab');
    throw e;
  }
}
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Celebración discreta al terminar: unos naipes lima que caen y se desvanecen (nada con movimiento reducido). */
function celebrate(container) {
  if (prefersReducedMotion()) return;
  const burst = h('div', { class: 'confetti', 'aria-hidden': 'true' },
    Array.from({ length: 14 }, (_, i) => h('span', { style: `--x:${(i * 37) % 100}%;--r:${(i * 53) % 90 - 45}deg;--d:${(i % 5) * 60}ms` })));
  // Debajo de la cabecera: los naipes no caen sobre «Reproducir ahora».
  const head = container.querySelector('.result-head');
  if (head) head.after(burst); else container.prepend(burst);
  setTimeout(() => burst.remove(), 1600);
}

// ---------- Agitar para barajar ----------

const shakeEnabled = () => getItem(KEYS.shake) !== false;
/** En iOS el permiso del acelerómetro solo se puede pedir tras un toque. */
const motionNeedsPermission = () => typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function';
const SHAKE = { granted: false, tried: false, listening: false, feed: createShakeDetector() };

function onMotion(e) {
  const a = e.accelerationIncludingGravity;
  if (!a || !SHAKE.feed(a.x, a.y, a.z, e.timeStamp)) return;
  if (S.tab === 'home' && !S.busy && shakeEnabled()) S.shakeShuffle?.();
}

function syncShake() {
  const want = typeof DeviceMotionEvent !== 'undefined' && shakeEnabled() && (!motionNeedsPermission() || SHAKE.granted);
  if (want && !SHAKE.listening) window.addEventListener('devicemotion', onMotion);
  if (!want && SHAKE.listening) window.removeEventListener('devicemotion', onMotion);
  SHAKE.listening = want;
}

async function requestMotion() {
  try {
    SHAKE.granted = (await DeviceMotionEvent.requestPermission()) === 'granted';
  } catch {
    SHAKE.granted = false;
  }
  syncShake();
  return SHAKE.granted;
}

const coverEnabled = () => getItem(KEYS.cover) !== false;

const skipNotes = (s) => (skippedCount(s) ? [t('skipped', { n: fmt(skippedCount(s)) })] : []);

/** La portada nunca hace fallar la baraja: si algo va mal solo devuelve un aviso. */
async function uploadCover(playlistId, title) {
  if (!coverEnabled()) return [];
  try {
    const image = await makeCover({ title, label: `SHUFFLE · ${nowLabel()}` });
    await S.api.setPlaylistImage(playlistId, image);
    // La misma portada sale en la cabecera del resultado (la genera la app: no es un dato de Spotify).
    S.covers.set(playlistId, `data:image/jpeg;base64,${image}`);
    return [];
  } catch (e) {
    console.warn('Portada no subida:', e?.status ?? e?.message);
    return [t('coverFailed')];
  }
}

/**
 * Barras de acción fijas del móvil (la de Barajar, la de «Editar canciones», «Compartir imagen» de Tu top): miden su altura real y la publican en
 * --cta-h para que el contenido, los avisos y el scroll del foco dejen ese sitio libre. Se calcula con todas a la vez
 * (como mucho se ve una): sin ninguna a la vista (otra pantalla, escritorio), 0.
 */
const DOCK_BARS = new Set();
function syncDock() {
  const root = document.documentElement;
  for (const bar of DOCK_BARS) if (!bar.isConnected) DOCK_BARS.delete(bar);
  const docked = [...DOCK_BARS].filter((bar) => bar.isConnected && bar.getClientRects().length > 0 && getComputedStyle(bar).position === 'fixed');
  root.classList.toggle('has-dock', docked.length > 0);
  if (docked.length) root.style.setProperty('--cta-h', `${Math.ceil(Math.max(...docked.map((bar) => bar.getBoundingClientRect().height)))}px`);
  else root.style.removeProperty('--cta-h');
}
function dockCta(bar) {
  DOCK_BARS.add(bar);
  if (typeof ResizeObserver === 'function') new ResizeObserver(syncDock).observe(bar);
  if (DOCK_BARS.size === 1) matchMedia('(width < 1024px)').addEventListener?.('change', syncDock);
}

/** La marca ✓ de lo elegido (segmentos y ejemplos por tiempo): decorativa, el estado ya lo dicen checked y aria-pressed. */
const selMark = () => h('span', { class: 'sel-mark', 'aria-hidden': 'true' }, icon(...ICONS.check));

/** Grupo de opciones excluyentes con aspecto de pastillas (radios nativos: teclado y lector de pantalla gratis). */
function segmented(name, label, options, onChange) {
  const inputs = new Map();
  const el = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label, id: name },
    // `full`: nombre completo para el lector cuando el texto visible es corto («4 semanas» → «Últimas 4 semanas»).
    options.map(([value, text, full], i) => {
      const input = h('input', { type: 'radio', name, value, id: `${name}-${value}`, 'aria-label': full ?? null, onchange: () => onChange?.(value) });
      if (i === 0) input.checked = true;
      inputs.set(value, input);
      return h('label', { class: 'seg', for: `${name}-${value}` }, input, h('span', {}, selMark(), text));
    }));
  return {
    el,
    get value() { return [...inputs.values()].find((i) => i.checked)?.value ?? options[0][0]; },
    set(value) { const i = inputs.get(value); if (i) i.checked = true; },
  };
}

// ---------- Álbumes ----------

/** Lo que se guarda de un álbum: sus imágenes con tamaño (para elegir la miniatura) y su fecha. */
const albumInfo = (a) => ({
  id: a.id, name: a.name ?? '', release_date: a.release_date ?? '', release_date_precision: a.release_date_precision ?? '', album_type: a.album_type ?? '',
  images: (Array.isArray(a.images) ? a.images : []).filter((i) => typeof i?.url === 'string').map(({ url, width, height }) => ({ url, width, height })),
});

/** Canciones completas de un álbum (las devuelve sin datos del álbum: se los añadimos). */
async function albumTracks(album) {
  const items = await cached(`album:${album.id}`, async () => (await S.api.getAlbumTracks(album.id))
    .map((tr) => ({ id: tr.id, uri: tr.uri, name: tr.name, type: 'track', artists: (tr.artists ?? []).map((x) => ({ id: x.id, name: x.name })), duration_ms: tr.duration_ms, explicit: tr.explicit, disc_number: tr.disc_number, track_number: tr.track_number, is_local: tr.is_local })), LONG_TTL_MS);
  return normalizeEntries(items.map((tr) => ({ track: { ...tr, album: albumInfo(album) } }))).tracks;
}

// ---------- Barajar ----------

function shufflePanel() {
  const status = createStatus({ loader: true });
  const result = h('div', { class: 'result', hidden: true });
  const dedupe = h('input', { type: 'checkbox', id: 'sh-dedupe', checked: true });
  // Dónde barajar (v1.5.0: a la vista, recuerda la última elección). Si la original no se puede, se dice por qué.
  const radios = {};
  let preferred = getItem(KEYS.dest) === 'self' ? 'self' : 'reuse';
  const selfWhy = h('small', { class: 'choice-why', id: 'dest-self-why', hidden: true });
  const destText = {};
  const mkRadio = (value, label, hint, extra = null) => {
    const input = h('input', { type: 'radio', name: 'sh-dest', value, id: `sh-dest-${value}`, onchange: () => {
      preferred = value;
      setItem(KEYS.dest, value);
      explainDestination();
    } });
    radios[value] = input;
    destText[value] = { label: h('strong', { id: `dest-${value}-label` }, label), hint: h('small', { id: `dest-${value}-hint` }, hint) };
    return h('label', { class: 'choice', for: `sh-dest-${value}` }, input, h('span', {}, destText[value].label, destText[value].hint, extra));
  };
  const destBox = h('div', { class: 'choices', role: 'radiogroup', 'aria-label': t('shuffleWhere'), id: 'dest-box' },
    mkRadio('reuse', t('destReuse'), t('destReuseHintNone')), mkRadio('self', t('destSelf'), t('destSelfHint'), selfWhy));
  radios.self.setAttribute('aria-describedby', 'dest-self-why');
  radios.reuse.checked = true;
  const go = h('button', { class: 'btn primary big', type: 'button', id: 'shuffle-go', disabled: true, onclick: () => run() }, t('shuffleBtn'));
  // v1.6: el destino, resumido en una línea junto a la acción («Se creará «Rock · Shuffl»» · Cambiar destino); el botón
  // abre las dos opciones. Sin nada elegido, la línea dice qué falta. Si la original no se puede y era la preferida, el
  // motivo sale también en el resumen.
  const destSummary = h('span', { id: 'dest-summary', role: 'status' });
  const destNote = h('small', { class: 'dest-note', id: 'dest-note', hidden: true });
  const destWrap = h('div', { class: 'dest-wrap', id: 'dest-wrap', hidden: true }, h('h2', { class: 'q-title' }, t('shuffleWhere')), destBox);
  const destChange = h('button', { class: 'btn small ghost', type: 'button', id: 'dest-change', 'aria-expanded': 'false', 'aria-controls': 'dest-wrap', onclick: () => toggleDest() }, t('destChange'));
  function toggleDest(open = destWrap.hidden) {
    destWrap.hidden = !open;
    destChange.setAttribute('aria-expanded', String(open));
    destChange.textContent = t(open ? 'destClose' : 'destChange');
    // Las opciones se abren encima de la barra: el foco va a la elegida (y la vista con él).
    if (open) destBox.querySelector('input:checked')?.focus();
  }

  // Toda la playlist o por tiempo (v1.3.2: a la vista, junto al botón). Por tiempo: accesos rápidos o personalizado.
  const kindSel = segmented('sh-kind', t('kindLabel'), [['songs', t('kindAll')], ['time', t('kindTime')]], () => syncTime());
  kindSel.el.classList.add('filters');
  let preset = 'gym';
  const presetBtns = new Map();
  const presetBtn = (key, label, sub) => {
    const b = h('button', { type: 'button', class: 'preset', id: `sh-preset-${key}`, 'aria-pressed': 'false', onclick: () => { preset = key; syncTime(); } },
      selMark(), icon(...ICONS[key]), h('span', { class: 'preset-text' }, h('span', { class: 'preset-name' }, label), sub ? h('span', { class: 'preset-min' }, sub) : null));
    presetBtns.set(key, b);
    return b;
  };
  const slider = h('input', { type: 'range', id: 'sh-slider', min: String(MIN_MINUTES), max: String(SLIDER_MAX), step: '5', value: '45', 'aria-label': t('timeCustomLabel'), oninput: () => syncTime() });
  const sliderOut = h('output', { id: 'sh-slider-out', for: 'sh-slider' });
  const customBox = h('label', { class: 'slider-box', id: 'sh-custom', hidden: true }, h('span', { class: 'slider-head' }, t('timeCustomLabel'), sliderOut), slider);
  // En el móvil, los ejemplos van en una sola fila que se desliza (ronda 5): la lista de playlists queda a la vista.
  const presetsEl = h('div', { class: 'presets', id: 'sh-presets', role: 'group', 'aria-label': t('presetsLabel') },
    TIME_PRESETS.map((p) => presetBtn(p.key, t(`preset_${p.key}`), t('minutesShort', { n: p.minutes }))),
    presetBtn('custom', t('timeCustom'), ''));
  // La tolerancia («±2 min») va en la línea de «¿Cuánto?»: no ocupa una fila más encima de la lista.
  const timeHint = h('p', { class: 'muted small time-hint', id: 'time-hint', hidden: true }, t('timeHint'));
  const timeBox = h('div', { id: 'time-box', hidden: true }, presetsEl, customBox);
  const isTime = () => kindSel.value === 'time';
  const readPreset = () => (isTime() && preset !== 'custom' && presetByKey(preset) ? preset : null);
  const readMinutes = () => (!isTime() ? null : readPreset() ? presetByKey(preset).minutes : sanitizeMinutes(Number(slider.value)));
  /** El ejemplo elegido, entero a la vista dentro de la fila (sin mover la página). */
  function revealPreset() {
    const b = presetBtns.get(preset);
    if (!b || timeBox.hidden || presetsEl.scrollWidth <= presetsEl.clientWidth) return;
    const box = presetsEl.getBoundingClientRect();
    const r = b.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(presetsEl).scrollPaddingLeft) || 0;
    const dx = r.left < box.left + pad ? r.left - box.left - pad : r.right > box.right - pad ? r.right - box.right + pad : 0;
    if (dx) presetsEl.scrollBy({ left: dx, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
  }
  function syncTime() {
    timeBox.hidden = !isTime();
    timeHint.hidden = !isTime();
    for (const [key, b] of presetBtns) b.setAttribute('aria-pressed', String(key === preset));
    customBox.hidden = preset !== 'custom';
    sliderOut.textContent = t('minutesShort', { n: slider.value });
    revealPreset();
    syncDestination();
  }

  // Filtros (se aplican antes de barajar; el barajado sigue siendo uniforme sobre lo que queda)
  const fields = {};
  const field = (key, label, props) => {
    fields[key] = h('input', { class: 'text', id: `f-${key}`, ...props });
    fields[key].addEventListener('input', onFilterChange);
    return h('label', {}, label, fields[key]);
  };
  fields.explicit = h('select', { id: 'f-explicit', onchange: () => onFilterChange() },
    EXPLICIT_MODES.map((k) => h('option', { value: k }, t(`explicit_${k}`))));
  const countEl = h('p', { class: 'muted', id: 'filter-count', role: 'status', 'aria-live': 'polite' });
  const filtersBox = h('details', { class: 'more', id: 'filters-box', ontoggle: () => { if (filtersBox.open) refreshCount(); } },
    h('summary', {}, h('span', { class: 'sum-text' }, t('filters'))),
    h('div', { class: 'dates' },
      field('yearFrom', t('yearFrom'), { type: 'number', inputmode: 'numeric', min: '1900', max: '2100' }),
      field('yearTo', t('yearTo'), { type: 'number', inputmode: 'numeric', min: '1900', max: '2100' }),
      field('addedFrom', t('addedFrom'), { type: 'date' }),
      field('addedTo', t('addedTo'), { type: 'date' }),
      field('minMin', t('minMinutes'), { type: 'number', inputmode: 'decimal', min: '0', step: '0.5' }),
      field('maxMin', t('maxMinutes'), { type: 'number', inputmode: 'decimal', min: '0', step: '0.5' })),
    h('label', { class: 'field-wide' }, t('explicitLabel'), fields.explicit),
    countEl);
  const readFilters = () => sanitizeFilters(Object.fromEntries(Object.entries(fields).map(([k, el]) => [k, el.value])));
  const setFilters = (f) => { for (const [k, el] of Object.entries(fields)) el.value = f[k] ?? ''; };

  // Origen: toda la biblioteca, resumen y contador
  let libraryMode = false;
  let programmatic = false;
  const libraryIds = () => S.playlists.filter((p) => !baseReason(p)).map((p) => p.id);
  // Lo elegido, siempre a la vista junto a «Origen» («3 elegidas»), aunque la búsqueda oculte esas filas: al pulsarlo se
  // ven todas con su × para quitarlas, y el total de canciones.
  const selInfo = h('span', { id: 'selection-info', role: 'status' });
  const pickedTotal = h('p', { class: 'picked-total', id: 'picked-total' });
  const pickedList = h('ul', { class: 'picked-list', id: 'picked-list' });
  const pickedBox = h('div', { class: 'picked-box', id: 'picked-box', hidden: true }, pickedTotal, pickedList);
  const pickedBtn = h('button', { class: 'btn small picked-toggle', type: 'button', id: 'picked-toggle', hidden: true, 'aria-expanded': 'false', 'aria-controls': 'picked-box', onclick: () => togglePicked() },
    selInfo, h('span', { class: 'picked-chev', 'aria-hidden': 'true' }, icon(...ICONS.chevron)));
  function togglePicked(open = pickedBox.hidden) {
    pickedBox.hidden = !open;
    pickedBtn.setAttribute('aria-expanded', String(open));
  }
  function removePicked(id) {
    const li = pickedList.querySelector(`[data-id="${CSS.escape(id)}"]`);
    const next = li?.nextElementSibling ?? li?.previousElementSibling;
    picker.setSelected(picker.getSelected().map((p) => p.id).filter((x) => x !== id));
    // El foco sigue en la lista (la × de al lado) o, si ya no queda ninguna, vuelve al buscador.
    const again = next && pickedList.querySelector(`[data-id="${CSS.escape(next.dataset.id)}"] button`);
    if (again) again.focus(); else search().focus();
  }
  const search = () => picker.el.querySelector('input[type=search]');
  // Las de otras personas que se saltan con «toda mi biblioteca»: su propia línea, debajo de «Origen».
  const skipInfo = h('p', { class: 'cta-skip', id: 'library-skipped', role: 'status', hidden: true });
  const libBtn = h('button', { class: 'btn small lib-chip', type: 'button', id: 'select-library', onclick: () => {
    libraryMode = true;
    programmatic = true;
    picker.setSelected(libraryIds());
    programmatic = false;
    syncSelection(picker.getSelected());
  } }, t('selectLibraryShort'));

  let countTimer = null;
  let countToken = 0;
  function onFilterChange() {
    syncDestination();
    clearTimeout(countTimer);
    countTimer = setTimeout(refreshCount, 250);
  }
  async function refreshCount() {
    const token = ++countToken;
    const sel = picker.getSelected();
    if (!filtersBox.open || !sel.length) { countEl.textContent = ''; return; }
    countEl.textContent = t('counting');
    try {
      const tracks = [];
      for (const pl of sel) {
        const key = `${pl.id}:${pl.total}`;
        if (!S.sourceCache.has(key)) S.sourceCache.set(key, readSource(pl, null, { useCache: true }).then((r) => r.tracks));
        tracks.push(...await S.sourceCache.get(key));
      }
      if (token !== countToken) return;
      const base = dedupe.checked ? uniqueByUri(tracks) : tracks;
      countEl.textContent = t('filterCount', { n: fmt(filterTracks(base, readFilters()).length), m: fmt(base.length) });
    } catch (e) {
      S.sourceCache.clear();
      if (token === countToken) countEl.textContent = t('countFailed');
    }
  }
  function syncDestination() {
    const why = selfBlocker({ sel: picker.getSelected(), library: libraryMode, timed: isTime(), filtered: hasFilters(readFilters()) });
    radios.self.disabled = !!why;
    selfWhy.textContent = why ? t(why) : '';
    selfWhy.hidden = !why;
    // La preferencia se recuerda aunque ahora no se pueda: vuelve en cuanto se pueda otra vez.
    (why ? radios.reuse : radios[preferred]).checked = true;
    destNote.textContent = why && preferred === 'self' ? t('destSelfOff', { why: t(why).replace(/[.\s]+$/, '') }) : '';
    destNote.hidden = !destNote.textContent;
    explainDestination();
  }
  /**
   * Qué va a pasar, con nombres: «Crear “Rock · Shuffl”» y a qué baraja anterior sustituye (las de Shuffl de la misma
   * categoría que hay en tu biblioteca, según la última lectura). Solo lo explica: lo que se quita lo decide
   * createAppPlaylist con una lectura fresca, como siempre.
   */
  let explainToken = 0;
  async function explainDestination() {
    const token = ++explainToken;
    const sel = picker.getSelected();
    const one = sel.length === 1 && !libraryMode ? sel[0] : null;
    destText.self.hint.textContent = one && !one.isLiked ? t('destSelfHintNamed', { name: one.name }) : t('destSelfHint');
    const planned = sel.length ? plannedName(sel, readMinutes(), readPreset(), { library: libraryMode }) : '';
    const inSelf = radios.self.checked && !!one;
    destSummary.textContent = inSelf ? t('destSummarySelf', { name: one.name })
      : planned ? t('destSummaryNew', { name: planned }) : t('pickHint');
    // El botón dice lo que va a pasar: en la original solo cambia el orden.
    go.textContent = inSelf ? t('shuffleSelfBtn') : isTime() && readMinutes() ? t('shuffleTimeBtn', { n: readMinutes() }) : t('shuffleBtn');
    if (!sel.length) {
      destText.reuse.label.textContent = t('destReuse');
      destText.reuse.hint.textContent = t('destReuseHintNone');
      return;
    }
    destText.reuse.label.textContent = t('destReuseNamed', { name: planned });
    if (!purgeEnabled()) { destText.reuse.hint.textContent = t('destKeepsOld'); return; }
    const old = await previousShuffles(sel.map((p) => p.id));
    if (token !== explainToken) return;
    const ask = old.length && !purgeConfirmed() ? ` ${t('destAsksFirst')}` : '';
    destText.reuse.hint.textContent = (old.length === 1 ? t('destReplacesOne', { name: old[0].name })
      : old.length ? t('destReplacesMany', { n: fmt(old.length) }) : t('destReplacesNone')) + ask;
  }
  function syncSelection(sel) {
    go.disabled = sel.length === 0;
    saveMixBtn.disabled = sel.length === 0;
    const songs = sel.reduce((n, p) => n + (p.total ?? 0), 0);
    const unreadable = S.playlists.filter((p) => !p.isLiked && !p.readable).length;
    selInfo.textContent = sel.length ? t('pickedCount', { n: fmt(sel.length) }) : '';
    pickedBtn.hidden = !sel.length;
    pickedBtn.setAttribute('aria-label', sel.length ? t('pickedShow', { n: fmt(sel.length), m: fmt(songs) }) : '');
    pickedTotal.textContent = sel.length ? t('selectionSummary', { n: fmt(sel.length), m: fmt(songs) }) : '';
    setKids(pickedList, sel.map((p) => h('li', { 'data-id': p.id },
      h('span', { class: 'picked-name' }, p.isLiked ? t('liked') : p.name),
      h('button', { class: 'track-remove', type: 'button', 'aria-label': t('pickedRemove', { name: p.isLiked ? t('liked') : p.name }), onclick: () => removePicked(p.id) }, '×'))));
    if (!sel.length) togglePicked(false);
    skipInfo.textContent = libraryMode && unreadable ? t('librarySkipped', { n: fmt(unreadable) }) : '';
    skipInfo.hidden = !skipInfo.textContent;
    syncDestination();
    refreshCount();
  }

  const picker = createPicker({
    multi: true,
    compact: 8,
    disabledReason: baseReason,
    // «Siguen elegidas 3 · Ver» (con la búsqueda sin resultados): abre la lista de lo elegido, con sus ×.
    onShowSelected() { togglePicked(true); pickedBtn.focus(); },
    onChange(sel) {
      if (!programmatic) libraryMode = false;
      syncSelection(sel);
    },
  });
  dedupe.addEventListener('change', refreshCount);

  // Mezclas guardadas
  let editingId = null;
  const saveMixBtn = h('button', { class: 'btn', type: 'button', id: 'save-mix', disabled: true, onclick: () => saveMix() }, t('saveMix'));
  const cancelEditBtn = h('button', { class: 'btn', type: 'button', id: 'cancel-edit-mix', hidden: true, onclick: () => setEditing(null) }, t('cancelEdit'));
  function setEditing(mix) {
    editingId = mix?.id ?? null;
    saveMixBtn.textContent = mix ? t('mixUpdate', { name: mix.name }) : t('saveMix');
    cancelEditBtn.hidden = !mix;
    if (mix) moreBox.open = true;
  }
  const currentConfig = () => {
    const sel = picker.getSelected();
    const minutes = readMinutes();
    return {
      library: libraryMode, ids: sel.map((p) => p.id), names: sel.map((p) => p.name), filters: readFilters(), dedupe: dedupe.checked, mode: dest(),
      kind: minutes ? 'time' : 'songs', ...(minutes ? { minutes } : {}), ...(readPreset() ? { preset: readPreset() } : {}),
    };
  };
  async function saveMix() {
    const cfg = currentConfig();
    const existing = getMixes().find((m) => m.id === editingId);
    const name = await askName({ title: t('mixName'), value: existing?.name ?? (libraryMode ? t('libraryName') : cfg.names.join(' + ')).slice(0, 60) });
    if (!name) return;
    const mix = sanitizeMix({ ...cfg, id: editingId ?? newMixId(), name });
    const { list, ok } = upsertMix(getMixes(), mix);
    if (!ok) { status.fail(new UserError(t('errMixLimit'), 'errMixLimit')); return; }
    setMixes(list);
    setEditing(null);
    status.say(t('mixSaved', { name: mix.name }));
  }

  // Enlace de una playlist pública o de otra persona: solo metadatos y la guía de copia
  const linkIn = h('input', { type: 'text', class: 'text', id: 'link-input', placeholder: t('linkPlaceholder'), 'aria-label': t('linkTitle'), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const linkMsg = h('p', { class: 'muted', id: 'link-msg', role: 'status' });
  async function checkLink() {
    linkMsg.textContent = '';
    const id = parsePlaylistRef(linkIn.value);
    if (!id) { linkMsg.textContent = t('linkInvalid'); return; }
    const known = S.playlists.find((p) => p.id === id);
    if (known?.readable) { linkMsg.textContent = t('linkOwn', { name: known.name }); return; }
    let meta = null;
    await task(status, async () => {
      try {
        meta = await S.api.getPlaylistMeta(id);
      } catch (e) {
        if (!(e instanceof ApiError) || ![403, 404].includes(e.status)) throw e;
        linkMsg.textContent = t('linkNotFound');
      }
    });
    if (!meta) return;
    if (meta.owner?.id === S.me.id || meta.collaborative) { linkMsg.textContent = t('linkOwn', { name: meta.name }); return; }
    const images = meta.images ?? [];
    showFollowedHelp({
      id, name: meta.name ?? '', owner: meta.owner?.display_name ?? meta.owner?.id ?? '',
      image: images.length ? images[images.length - 1].url : '',
      hasCopy: S.playlists.find((p) => p.copyOf !== undefined && p.copyOf === meta.name)?.name,
    });
  }
  const linkBox = h('details', { class: 'more', id: 'link-box' },
    h('summary', {}, h('span', { class: 'sum-text' }, t('linkTitle'))), h('p', { class: 'muted small' }, t('linkLead')), linkIn,
    h('button', { class: 'btn', type: 'button', id: 'link-check', onclick: () => checkLink() }, t('linkCheck')), linkMsg);

  // «Elige por mí» (la ruleta), pequeño y junto al buscador: no compite con Barajar.
  const rouletteBtn = h('button', { class: 'btn small roulette-btn', type: 'button', id: 'card-roulette', onclick: () => S.show('roulette') },
    icon(...ICONS.roulette), h('span', {}, t('rouletteTitle')));
  picker.addBeside(rouletteBtn);
  const sourceBox = h('div', {},
    h('div', { class: 'source-head' }, h('h2', { class: 'q-title' }, t('source')), pickedBtn, libBtn),
    skipInfo, pickedBox, picker.el);
  // Barra de acción: una línea con el destino («Se creará…» y «Cambiar destino») y el botón. En el móvil se queda fija
  // encima de las pestañas mientras eliges; en escritorio, en la columna de opciones.
  const ctaBar = h('div', { class: 'shuffle-cta', id: 'shuffle-cta' },
    h('div', { class: 'dest-line' }, h('p', {}, destSummary, destNote), destChange),
    go);
  dockCta(ctaBar);
  // El modo va arriba, antes de la lista: se ve antes de elegir.
  const kindBox = h('div', { class: 'kind-box' }, h('div', { class: 'kind-head' }, h('h2', { class: 'q-title' }, t('kindTitle')), timeHint), kindSel.el, timeBox);
  const moreBox = h('details', { class: 'more', id: 'shuffle-more' },
    h('summary', {}, h('span', { class: 'sum-text' }, t('moreOptions'))),
    h('label', { class: 'check' }, dedupe, h('span', {}, t('dedupeOpt'))),
    filtersBox,
    linkBox,
    h('div', { class: 'actions' }, saveMixBtn, cancelEditBtn));
  const form = h('div', { class: 'shuffle-form' },
    h('h2', { class: 'tool-title' }, t('shuffleTitle')),
    h('p', { class: 'lead' }, t('shuffleLead')),
    kindBox,
    h('div', { class: 'shuffle-grid' },
      h('div', { class: 'shuffle-pick' }, sourceBox),
      h('div', { class: 'shuffle-opts' }, destWrap, ctaBar, moreBox)));
  // Mientras se baraja, el formulario se oculta y queda la pantalla «Barajando…» con los naipes y el paso real.
  const working = h('h2', { class: 'tool-title', id: 'shuffle-working', tabindex: '-1', hidden: true }, t('working'));
  const showForm = () => { result.hidden = true; working.hidden = true; form.hidden = false; explainDestination(); };
  const back = h('button', { class: 'btn', type: 'button', id: 'working-back', hidden: true, onclick: () => { status.clear(); back.hidden = true; showForm(); } }, t('back'));

  let last = null;

  /** Carga una mezcla en el formulario. Devuelve si todas sus playlists siguen disponibles. */
  function applyMix(mix, modeOverride = null) {
    S.show('shuffle');
    showForm();
    const timed = mix.kind === 'time' && !!mix.minutes;
    kindSel.set(timed ? 'time' : 'songs');
    if (timed) {
      preset = presetByKey(mix.preset)?.minutes === mix.minutes ? mix.preset : 'custom';
      if (preset === 'custom') slider.value = String(Math.min(mix.minutes, SLIDER_MAX));
    }
    syncTime();
    const ids = mix.library ? libraryIds() : mix.ids;
    programmatic = true;
    const n = picker.setSelected(ids);
    programmatic = false;
    libraryMode = !!mix.library;
    setFilters(mix.filters ?? emptyFilters());
    if (hasFilters(mix.filters)) moreBox.open = true;
    if (hasFilters(mix.filters)) filtersBox.open = true;
    dedupe.checked = mix.dedupe !== false;
    // La mezcla trae su destino (sin cambiar la elección guardada); si ahora no se puede barajar en la original, se crea
    // una nueva y el motivo sale a la vista.
    if (radios[mix.mode] && !modeOverride) preferred = mix.mode;
    syncSelection(picker.getSelected());
    return mix.library ? n > 0 : n === ids.length;
  }
  /** `origin.mixId`/`origin.mixName`: la mezcla guardada de la que viene, para nombrar su playlist. */
  S.runMix = (mix, origin = null, opts = {}) => {
    if (applyMix(mix, opts.modeOverride)) return run(origin, { ...opts, shortcut: true });
    status.fail(new UserError(t('mixMissing'), 'mixMissing'));
    return Promise.resolve(null);
  };

  /**
   * Enlace profundo (Siri, Atajos): solo con sesión válida (lo garantiza boot) y si la mezcla o la playlist
   * existen en este dispositivo. Siempre crea una playlist de Shuffl, nunca escribe en el origen.
   * Sin la clave de este dispositivo (un enlace de otra web, o el atajo abierto en otro navegador) pide confirmación.
   */
  S.openDeepLink = async (link) => {
    S.show('shuffle');
    const trusted = !!link.key && link.key === getItem(KEYS.linkKey);
    let mix;
    let origin = null;
    if (link.kind === 'mix') {
      const saved = getMixes().find((m) => m.id === link.id);
      if (!saved) { status.fail(new UserError(t('deepLinkMixMissing'), 'deepLinkMixMissing')); return; }
      mix = saved;
      origin = mixOrigin(saved);
    } else {
      const pl = S.playlists.find((p) => p.id === link.id && !baseReason(p));
      if (!pl) { status.fail(new UserError(t('deepLinkSourceMissing'), 'deepLinkSourceMissing')); return; }
      mix = { name: pl.name, library: false, ids: [pl.id], filters: emptyFilters(), dedupe: true, mode: 'reuse' };
    }
    if (!trusted && !confirm(t(link.play ? 'deepLinkConfirmPlay' : 'deepLinkConfirm', { name: mix.name }))) {
      status.say(t('deepLinkCancelled'));
      return;
    }
    const written = await S.runMix(mix, origin, { modeOverride: 'reuse' });
    if (written && link.play) await result.playNow?.();
  };
  S.editMix = (mix) => {
    if (!applyMix(mix)) status.fail(new UserError(t('mixMissing'), 'mixMissing'));
    setEditing(mix);
  };

  const dest = () => Object.values(radios).find((r) => r.checked).value;

  /** Texto grande de la portada: el origen sin el sufijo. */
  const coverTitle = (sel, origin) => origin?.mixName || (origin?.library ? t('allMyMusic')
    : sel.length === 1 ? (sel[0].isLiked ? t('liked') : sel[0].name) : 'Mix');

  /** Nombre de la playlist que se creará: el mismo cálculo para el aviso de «Dónde barajar» y para run(). */
  function plannedName(sel, minutes, presetKey, origin) {
    const presetLabel = presetKey ? t(`preset_${presetKey}`) : '';
    // «Gym 45 min · Shuffl» con un acceso rápido; «Rock · 45 min · Shuffl» si es personalizado.
    return minutes ? timeName({ minutes, presetLabel, base: coverTitle(sel, origin) })
      : generatedName({ mixName: origin.mixName, library: origin.library, sources: sel }, nameLabels());
  }

  /** Orden final: Fisher-Yates; con tiempo, barajar y llenar la duración. */
  function arrange(base, minutes) {
    if (minutes) {
      const fit = fitDuration(base, minutes);
      if (!fit.tracks.length) throw new UserError(t('errTimeEmpty'), 'errTimeEmpty');
      return { order: fit.tracks, truncated: 0, notes: fit.reached ? [] : [t('timeShort', { got: fmt(Math.round(fit.totalMs / MINUTE)), m: fmt(minutes) })] };
    }
    const capped = capPlaylist(shuffle(base));
    return { order: capped.tracks, truncated: capped.truncated, notes: [] };
  }

  function showResult(info) {
    form.hidden = true;
    working.hidden = true;
    back.hidden = true;
    last = info;
    const notes = [...(info.purgeNotes ?? []), ...skipNotes(info.skipped), ...(info.kindNotes ?? []), ...(info.coverNotes ?? [])];
    if (info.dedupRemoved) notes.push(t('dedupRemoved', { n: fmt(info.dedupRemoved) }));
    if (info.filteredOut) notes.push(t('filteredOut', { n: fmt(info.filteredOut) }));
    if (info.truncated) notes.push(t('truncated', { n: fmt(info.truncated) }));
    const app = info.mode !== 'self';
    // `info` suele ser `last`: se guarda aquí el orden pintado, porque `last.order` cambia al quitar canciones.
    const painted = info.order;
    renderResult(result, status, {
      name: info.name, notes, tracks: info.order, playlistId: info.playlistId,
      kicker: info.minutes ? t('timeKicker', { n: info.minutes }) : null,
      headExtra: h('button', { class: 'btn reshuffle', type: 'button', id: 'reshuffle', onclick: () => reshuffle() },
        icon(...ICONS.shuffle), h('span', {}, t('reshuffle'))),
      extra: [h('button', { class: 'btn small', type: 'button', id: 'open-pin-result', onclick: () => S.show('pin') }, icon(...ICONS.pin), h('span', {}, t('pinResultBtn')))],
      // Quitar canciones deslizando solo en la playlist de Shuffl, nunca en tu propia playlist.
      editable: app,
      // Lo quitado se cuenta desde el orden de este resultado (lo de rebarajes anteriores ya no está en `base`): así
      // una canción recuperada con «Deshacer» vuelve a contar.
      onTracks: (list) => {
        const keep = new Set(list);
        last.removed = new Set(painted.filter((x) => !keep.has(x)).map((x) => x.uri));
        last.order = list;
      },
      reshuffle: () => reshuffle(),
      tintUrl: info.tintUrl,
      onBack: () => { status.clear(); showForm(); },
    });
  }

  /** Devuelve una promesa con el id de la playlist escrita (o null si no se barajó). */
  function run(fromMix = null, { modeOverride, shortcut = false } = {}) {
    let written = null;
    if (S.busy) return Promise.resolve(null);
    // Respuesta inmediata: la pantalla de trabajo sale antes de la primera petición.
    // El foco sigue al trabajo: el título «Barajando…» (el botón desaparece y no se queda en la página).
    const hadFocus = form.contains(document.activeElement) || result.contains(document.activeElement);
    form.hidden = true;
    result.hidden = true;
    back.hidden = true;
    working.textContent = t('working');
    working.hidden = false;
    status.phase('reading');
    window.scrollTo(0, 0);
    if (hadFocus) focusHeading(working);
    return task(status, async () => {
      // Todo el formulario se lee antes de esperar a la red: si otra pantalla lo cambia a mitad, esta baraja no se ve afectada.
      const sel = picker.getSelected();
      const minutes = readMinutes();
      const origin = { mixId: fromMix?.mixId, mixName: fromMix?.mixName, library: libraryMode };
      const filters = readFilters();
      // Por si el formulario cambió entre pulsar y leer: si la original no se puede, se crea una nueva, nunca se escribe en ella.
      const wanted = modeOverride ?? dest();
      const mode = wanted === 'self' && selfBlocker({ sel, library: libraryMode, timed: isTime(), filtered: hasFilters(filters) }) ? 'reuse' : wanted;
      // En la original solo cambia el orden: no se quitan las repetidas (para eso está Duplicados).
      const doDedupe = dedupe.checked && mode !== 'self';
      const presetKey = readPreset();
      const config = { ...currentConfig(), mode, mixId: origin.mixId, at: new Date().toISOString() };
      if (isTime() && !minutes) throw new UserError(t('errMinutes', { min: MIN_MINUTES, max: SLIDER_MAX }), 'errMinutes');
      status.phase('reading');
      // Si una playlist no ha cambiado desde la última vez, no se vuelve a leer (cuota). Para escribir en ella misma, sí.
      const { tracks, skipped } = await readSources(sel, status, { useCache: mode !== 'self' });
      if (mode === 'self' && !confirmSelf(sel[0].name, skippedCount(skipped), shortcut)) { status.clear(); showForm(); return; }
      status.phase('shuffling');
      const unique = doDedupe ? uniqueByUri(tracks) : tracks;
      const base = filterTracks(unique, filters);
      if (!base.length) throw hasFilters(filters) ? new UserError(t('errFiltersEmpty'), 'errFiltersEmpty') : new UserError(t('errEmpty'), 'errEmpty');
      const { order, truncated, notes: kindNotes } = arrange(base, minutes);
      const source = coverTitle(sel, origin);
      const presetLabel = presetKey ? t(`preset_${presetKey}`) : '';
      const name = plannedName(sel, minutes, presetKey, origin);
      const title = minutes ? (presetLabel ? `${presetLabel} ${t('minutesShort', { n: minutes })}` : `${source} · ${t('minutesShort', { n: minutes })}`) : source;
      const uris = order.map((x) => x.uri);
      const tintUrl = sel.length === 1 && !sel[0].isLiked ? sel[0].image : null;
      const finish = async (w, purgeNotes) => {
        const coverNotes = mode === 'self' ? [] : await uploadCover(w.id, title);
        setItem(KEYS.lastMix, config);
        written = w.id;
        // Solo al escribir en tu propia playlist cambia tu biblioteca: la de Shuffl no sale en los selectores.
        if (mode === 'self') await loadPlaylists();
        status.clear();
        showResult({
          base, order, skipped, truncated, dedupRemoved: tracks.length - unique.length, filteredOut: unique.length - base.length,
          playlistId: w.id, name: mode === 'self' ? sel[0].name : name, mode, coverNotes, kindNotes, purgeNotes, title, minutes, tintUrl,
        });
      };
      if (mode === 'self') {
        await withWriteLock(async () => {
          // Lo leído es de antes de la confirmación: si alguien (otro colaborador, otro dispositivo) la ha cambiado, no se escribe.
          await assertUnchanged(sel[0].id, tracks.length + skippedCount(skipped), tracks);
          saveUndo(sel[0].id, sel[0].name, tracks.map((x) => x.uri));
          status.phase('saving');
          await overwritePlaylist(sel[0].id, uris, status);
        });
        rememberSelf();
        await finish({ id: sel[0].id }, []);
        return;
      }
      const description = generatedDescription(t('shuffleDescFrom'), origin.library ? [t('allMyMusic')] : sel.map((p) => (p.isLiked ? t('liked') : p.name)));
      const key = sourceKey({ mixId: origin.mixId, library: origin.library, ids: sel.map((p) => p.id) });
      await commitApp({ key, category: 'shuffle', name, description, uris, protect: sel.map((p) => p.id) }, status, (w) => finish(w, w.notes));
    }).then(() => {
      // Si no hubo resultado (error o cancelación), «Volver» lleva al formulario; el error y «Reintentar» siguen arriba.
      if (result.hidden && !working.hidden) {
        back.hidden = false;
        working.textContent = t('workingStopped');
      }
      return written;
    });
  }
  S.shuffleWith = run;

  /**
   * «Volver a barajar» (botón 🔀 o tirar hacia abajo) reordena la misma playlist sin crear otra. Las canciones que
   * quitaste no vuelven. En la playlist de Shuffl basta con comprobar que sigue siendo de Shuffl; en la tuya, además,
   * que nadie la ha cambiado desde que se leyó.
   */
  function reshuffle() {
    if (S.busy || !last) return;
    result.cancelPending?.();
    task(status, async () => {
      const base = last.removed?.size ? last.base.filter((x) => !last.removed.has(x.uri)) : last.base;
      const { order, truncated, notes: kindNotes } = arrange(base, last.minutes);
      await withWriteLock(async () => {
        if (last.mode !== 'self') {
          await assertStillAppPlaylist(last.playlistId);
          saveUndo(last.playlistId, '', last.order.map((x) => x.uri), { soft: true });
          await overwritePlaylist(last.playlistId, order.map((x) => x.uri), status);
        } else {
          await assertUnchanged(last.playlistId, last.order.length, last.order);
          saveUndo(last.playlistId, '', last.order.map((x) => x.uri), { soft: true });
          await overwritePlaylist(last.playlistId, order.map((x) => x.uri), status);
        }
      });
      status.clear();
      navigator.vibrate?.(20);
      showResult({ ...last, base, order, truncated, kindNotes, coverNotes: [], purgeNotes: [], removed: null });
    }, 'reshuffle');
  }

  syncTime();
  const panel = h('section', { class: 'panel', id: 'panel-shuffle' }, working, status.el, back, form, result);
  // Al volver a la pestaña, el destino se explica con la biblioteca de ahora (otra baraja puede haber cambiado cuál sustituye).
  panel.refresh = () => explainDestination();
  return panel;
}


// ---------- Ordenar ----------

function sortPanel() {
  const status = createStatus();
  const result = h('div', { class: 'result', hidden: true });
  const sortSel = h('select', { id: 'sort-key', 'aria-label': t('sortBy') }, SORT_KEYS.map((k) => h('option', { value: k }, t(`sort_${k}`))));
  const thenSelect = (id) => h('select', { id, 'aria-label': t('thenBy') }, h('option', { value: '' }, t('thenNone')), MULTI_KEYS.map((k) => h('option', { value: k }, t(`sort_${k}`))));
  const then1 = thenSelect('sort-then1');
  const then2 = thenSelect('sort-then2');
  const criteria = () => [sortSel.value, then1.value, then2.value].filter(Boolean);
  const criteriaLabel = () => criteria().map((k) => t(`sort_${k}`).toLowerCase()).join(' → ');
  const syncCriteria = () => {
    const multi = MULTI_KEYS.includes(sortSel.value);
    then1.disabled = !multi;
    if (!multi) then1.value = '';
    then2.disabled = !multi || !then1.value;
    if (then2.disabled) then2.value = '';
  };
  const from = h('input', { type: 'date', id: 'sort-from', 'aria-label': t('addedFrom') });
  const to = h('input', { type: 'date', id: 'sort-to', 'aria-label': t('addedTo') });
  const nameIn = h('input', { type: 'text', id: 'sort-name', class: 'text', maxlength: '100', 'aria-label': t('newName') });
  const rNew = h('input', { type: 'radio', name: 'sort-dest', value: 'new', checked: true });
  const rOver = h('input', { type: 'radio', name: 'sort-dest', value: 'over', disabled: true });
  const go = h('button', { class: 'btn primary big', type: 'button', disabled: true, onclick: () => run() }, t('sortBtn'));
  let touched = false;

  const suggest = () => {
    if (touched) return;
    const sel = picker.getSelected()[0];
    nameIn.value = sel ? `${sel.name} (${criteriaLabel()})`.slice(0, 100) : '';
  };
  const refresh = () => {
    const sel = picker.getSelected();
    go.disabled = sel.length === 0;
    const overOk = sel.length === 1 && sel[0].owned && !sel[0].isLiked && !from.value && !to.value;
    rOver.disabled = !overOk;
    if (!overOk && rOver.checked) rNew.checked = true;
    suggest();
  };
  const picker = createPicker({ multi: false, disabledReason: baseReason, onChange: refresh });
  [from, to].forEach((el) => el.addEventListener('change', refresh));
  for (const el of [sortSel, then1, then2]) el.addEventListener('change', () => { syncCriteria(); suggest(); });
  syncCriteria();
  nameIn.addEventListener('input', () => { touched = true; });

  const likedShortcut = h('button', { class: 'btn shortcut', type: 'button', onclick: () => copyLiked() }, t('copyLikedShortcut'));
  const form = h('div', {},
    h('p', { class: 'lead' }, t('sortLead')), likedShortcut,
    h('h2', { class: 'q-title' }, t('source')), picker.el,
    h('h2', { class: 'q-title' }, t('sortBy')), sortSel,
    h('label', { class: 'field-wide' }, t('thenBy'), then1),
    h('label', { class: 'field-wide' }, t('thenBy'), then2),
    h('details', { class: 'more' }, h('summary', {}, h('span', { class: 'sum-text' }, t('dateFilter'))),
      h('div', { class: 'dates' }, h('label', {}, t('addedFrom'), from), h('label', {}, t('addedTo'), to))),
    h('h2', { class: 'q-title' }, t('destination')),
    h('div', { class: 'choices' },
      h('label', { class: 'choice' }, rNew, h('span', {}, h('strong', {}, t('destNew')), nameIn)),
      h('label', { class: 'choice' }, rOver, h('span', {}, h('strong', {}, t('destOverwrite')), h('small', {}, t('destOverwriteHint'))))),
    go);

  const finish = (title, tracks, playlistId, skipped) => {
    form.hidden = true;
    renderResult(result, status, {
      title, notes: skipNotes(skipped), tracks, playlistId,
      onBack: () => { result.hidden = true; form.hidden = false; status.clear(); },
    });
  };

  function run() {
    task(status, async () => {
      const sel = picker.getSelected()[0];
      const overwrite = rOver.checked;
      const { tracks, skipped } = await readSources([sel], status);
      if (overwrite && !confirmOverwrite(sel.name, skippedCount(skipped))) { status.clear(); return; }
      const keys = criteria();
      if (new Set(keys).size !== keys.length) throw new UserError(t('sortDup'), 'sortDup');
      const filtered = filterByAdded(tracks, from.value, to.value);
      const sorted = keys.length === 1 ? sortTracks(filtered, keys[0]) : sortTracksBy(filtered, keys);
      if (!sorted.length) throw new UserError(t('errEmpty'), 'errEmpty');
      let playlistId;
      if (overwrite) {
        saveUndo(sel.id, sel.name, tracks.map((x) => x.uri));
        playlistId = sel.id;
        await overwritePlaylist(playlistId, sorted.map((x) => x.uri), status);
      } else {
        playlistId = (await S.api.createPlaylist(nameIn.value.trim() || sel.name, t('barajaDesc'))).id;
        await S.api.addItems(playlistId, sorted.map((x) => x.uri), (d, tot) => status.progress('saving', d, tot));
      }
      await loadPlaylists();
      status.clear();
      finish(t('sortedDone', { n: fmt(sorted.length) }), sorted, playlistId, skipped);
    });
  }

  function copyLiked() {
    task(status, async () => {
      const liked = S.playlists.find((p) => p.isLiked);
      const { tracks, skipped } = await readSource(liked, (d, tot) => status.progress('reading', d, tot));
      if (!tracks.length) throw new UserError(t('errEmpty'), 'errEmpty');
      const id = (await S.api.createPlaylist(t('likedCopyName'), t('barajaDesc'))).id;
      await S.api.addItems(id, tracks.map((x) => x.uri), (d, tot) => status.progress('saving', d, tot));
      await loadPlaylists();
      status.clear();
      finish(t('copiedDone', { n: fmt(tracks.length) }), tracks, id, skipped);
    });
  }

  return h('section', { class: 'panel', id: 'panel-sort', hidden: true }, backBar(), h('h2', { class: 'tool-title' }, t('tabSort')), form, result, status.el);
}

// ---------- Duplicados ----------

function dupsPanel() {
  const status = createStatus();
  const result = h('div', { class: 'result', hidden: true });
  const modeExact = h('input', { type: 'radio', name: 'dup-mode', value: 'exact' });
  const modeSmart = h('input', { type: 'radio', name: 'dup-mode', value: 'smart', checked: true });
  const analyze = h('button', { class: 'btn primary big', type: 'button', disabled: true, onclick: () => scan() }, t('analyze'));
  const picker = createPicker({
    multi: false,
    disabledReason: (pl) => (pl.isLiked ? t('likedNoDup') : pl.readable ? '' : t('notReadable')),
    onChange: (sel) => { analyze.disabled = sel.length === 0; },
  });
  const form = h('div', {},
    h('p', { class: 'lead' }, t('dupsLead')),
    h('h2', { class: 'q-title' }, t('source')), picker.el,
    h('h2', { class: 'q-title' }, t('dupMode')),
    h('div', { class: 'choices' },
      h('label', { class: 'choice' }, modeExact, h('span', {}, h('strong', {}, t('modeExact')), h('small', {}, t('modeExactHint')))),
      h('label', { class: 'choice' }, modeSmart, h('span', {}, h('strong', {}, t('modeSmart')), h('small', {}, t('modeSmartHint'))))),
    analyze);

  const back = () => { result.hidden = true; form.hidden = false; status.clear(); };

  function scan() {
    task(status, async () => {
      const pl = picker.getSelected()[0];
      const { tracks, skipped } = await readSources([pl], status);
      const groups = findDuplicates(tracks, modeSmart.checked ? 'smart' : 'exact');
      status.clear();
      form.hidden = true;
      if (!groups.length) {
        setKids(result,h('h2', { class: 'result-title' }, t('noDups')), ...skipNotes(skipped).map((n) => h('p', { class: 'note' }, n)),
          h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: back }, t('back'))));
        result.hidden = false;
        return;
      }
      showGroups(pl, tracks, groups, skipped);
    });
  }

  function showGroups(pl, tracks, groups, skipped) {
    const boxes = [];
    const count = h('p', { class: 'note', 'aria-live': 'polite' });
    const items = groups.map((g) => h('li', { class: 'dup-group' },
      h('div', { class: 'dup-head track' }, coverSlot(g.keep.track.thumb),
        h('span', { class: 'track-text' }, h('strong', { class: 'track-name' }, g.keep.track.name), h('span', { class: 'track-artist' }, artistsOf(g.keep.track)))),
      h('p', { class: 'dup-keep' }, t('keeps', { pos: g.keep.index + 1 })),
      g.dupes.map((d) => {
        const box = h('input', { type: 'checkbox', 'data-index': String(d.index) });
        box.checked = true;
        box.addEventListener('change', update);
        boxes.push(box);
        return h('label', { class: 'check' }, box, h('span', {}, t('dupAt', { pos: d.index + 1 }), d.track.name !== g.keep.track.name ? ` · ${d.track.name}` : ''));
      })));
    const chosen = () => boxes.filter((b) => b.checked).map((b) => Number(b.dataset.index));
    function update() {
      const n = chosen().length;
      count.textContent = t('dupSelected', { n: fmt(n), g: fmt(groups.length) });
      removeBtn.disabled = copyBtn.disabled = n === 0;
    }
    const removeBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => remove() }, t('removeFromOriginal'));
    const copyBtn = h('button', { class: 'btn', type: 'button', onclick: () => clean() }, t('makeCleanCopy'));

    const finishWith = (title, remaining, playlistId) => renderResult(result, status, {
      title, notes: skipNotes(skipped), tracks: remaining, playlistId, onBack: back,
    });

    function remove() {
      if (!confirmOverwrite(pl.name, skippedCount(skipped))) return;
      task(status, async () => {
        await assertUnchanged(pl.id, tracks.length + skippedCount(skipped), tracks);
        const remaining = removeIndexes(tracks, chosen());
        saveUndo(pl.id, pl.name, tracks.map((x) => x.uri));
        await overwritePlaylist(pl.id, remaining.map((x) => x.uri), status);
        await loadPlaylists();
        status.clear();
        finishWith(t('dupsRemoved', { n: fmt(tracks.length - remaining.length) }), remaining, pl.id);
      });
    }

    function clean() {
      task(status, async () => {
        const remaining = removeIndexes(tracks, chosen());
        const id = (await S.api.createPlaylist(`${pl.name} (${t('cleanSuffix')})`, t('barajaDesc'))).id;
        await S.api.addItems(id, remaining.map((x) => x.uri), (d, tot) => status.progress('saving', d, tot));
        await loadPlaylists();
        status.clear();
        finishWith(t('cleanDone', { n: fmt(remaining.length) }), remaining, id);
      });
    }

    setKids(result,
      h('h2', { class: 'result-title' }, t('dupsFound', { n: fmt(groups.length) })),
      h('ul', { class: 'dup-list' }, items), spotifyAttribution(spotifyUrl(pl.id)), count,
      h('div', { class: 'actions' }, removeBtn, copyBtn, h('button', { class: 'btn', type: 'button', onclick: back }, t('back'))));
    result.hidden = false;
    update();
  }

  return h('section', { class: 'panel', id: 'panel-dups', hidden: true }, backBar(), h('h2', { class: 'tool-title' }, t('tabDups')), form, result, status.el);
}

// ---------- Más herramientas: instantáneas, Me gusta sin playlist y dividir ----------

const SNAPS = [
  ['top_short', 'snapTop4w', 'short_term'], ['top_medium', 'snapTop6m', 'medium_term'],
  ['top_long', 'snapTopAll', 'long_term'], ['recent', 'snapRecent', null],
];


function toolPanel(id, title, lead, status, ...body) {
  return h('section', { class: 'panel', id, hidden: true },
    backBar(), h('h2', { class: 'tool-title' }, title), h('p', { class: 'lead' }, lead), ...body, status.el);
}

/**
 * Atrás: un botón de icono redondo (‹), como el de un reproductor; el lector oye «Volver a Más», «Volver a Descubrir»…
 * Vuelve a la pantalla de la que se vino (o a su pestaña).
 */
function backBar(id) {
  const label = h('span', { class: 'visually-hidden' });
  const btn = h('button', { class: 'back-link back-icon', type: 'button', id, onclick: () => S.back() }, icon(...ICONS.back), label);
  btn.sync = () => { btn.title = label.textContent = t('backTo', { name: t(TAB_LABEL[S.backTarget()] ?? 'tabHome') }); };
  BACK_BARS.add(btn);
  return btn;
}
const BACK_BARS = new Set();

function snapPanel() {
  const status = createStatus({ loader: true });
  const result = h('div', { class: 'result', hidden: true });
  const radios = SNAPS.map(([key, label]) => ({ key, input: h('input', { type: 'radio', name: 'snap-kind', value: key, id: `snap-${key}` }), label }));
  radios[0].input.checked = true;
  const shuffleBox = h('input', { type: 'checkbox', id: 'snap-shuffle' });
  const form = h('div', {},
    h('div', { class: 'choices' }, radios.map(({ input, label }) => h('label', { class: 'choice' }, input, h('span', {}, h('strong', {}, t(label)))))),
    h('label', { class: 'check' }, shuffleBox, h('span', {}, t('snapShuffle'))),
    h('button', { class: 'btn primary big', type: 'button', id: 'snap-go', onclick: () => run() }, t('snapBtn')));

  /** Como cualquier playlist de Shuffl: se borran las anteriores y se crea la instantánea nueva. */
  function run() {
    task(status, async () => {
      const [kind, labelKey, range] = SNAPS.find(([k]) => radios.find((r) => r.key === k).input.checked);
      status.phase('reading');
      const entries = range ? (await S.api.getTopTracks(range)).map((track) => ({ track })) : await S.api.getRecentlyPlayed();
      const tracks = uniqueByUri(normalizeEntries(entries).tracks);
      if (!tracks.length) throw new UserError(t('errEmpty'), 'errEmpty');
      const order = shuffleBox.checked ? shuffle(tracks) : tracks;
      const name = snapshotName(t(labelKey));
      await commitApp({ key: `snap:${kind}`, category: 'snap', name, description: t('snapDesc'), uris: order.map((x) => x.uri) }, status, async (w) => {
        status.clear();
        form.hidden = true;
        renderResult(result, status, {
          name, notes: w.notes, tracks: order, playlistId: w.id, editable: true,
          onBack: () => { result.hidden = true; form.hidden = false; status.clear(); },
          backLabel: t('backToOptions'),
        });
      });
    });
  }
  return toolPanel('panel-snap', t('snapTitle'), t('snapLead'), status, form, result);
}

function orphansPanel() {
  const status = createStatus();
  const result = h('div', { class: 'result', hidden: true });
  const shuffleBox = h('input', { type: 'checkbox', id: 'orphans-shuffle' });
  const found = h('div', { id: 'orphans-found', hidden: true });
  let orphans = [];
  const form = h('div', {},
    h('p', { class: 'muted' }, t('orphansNote')),
    h('button', { class: 'btn primary big', type: 'button', id: 'orphans-scan', onclick: () => scan() }, t('orphansScan')),
    found);

  function scan() {
    task(status, async () => {
      await ensureFreshLibrary();
      const liked = S.playlists.find((p) => p.isLiked);
      const mine = S.playlists.filter((p) => !p.isLiked && p.readable);
      const likedRead = await readSource(liked, (d, tot) => status.progress('reading', d, tot), { useCache: true });
      const inPlaylists = new Set();
      let done = 0;
      for (const pl of mine) {
        status.say(t('orphansReading', { i: fmt(++done), n: fmt(mine.length) }));
        for (const tr of (await readSource(pl, null, { useCache: true })).tracks) inPlaylists.add(tr.uri);
      }
      orphans = uniqueByUri(likedRead.tracks.filter((tr) => !inPlaylists.has(tr.uri)));
      status.clear();
      if (!orphans.length) { setKids(found, h('div', { class: 'empty' }, emptyArt(), h('p', { class: 'note', id: 'orphans-none' }, t('orphansNone')))); found.hidden = false; return; }
      setKids(found,
        h('h2', { class: 'result-title', id: 'orphans-count' }, t('orphansFound', { n: fmt(orphans.length), p: fmt(mine.length) })),
        h('label', { class: 'check' }, shuffleBox, h('span', {}, t('snapShuffle'))),
        h('button', { class: 'btn primary big', type: 'button', id: 'orphans-create', onclick: () => create() }, t('orphansCreate')));
      found.hidden = false;
    });
  }

  function create() {
    task(status, async () => {
      const order = shuffleBox.checked ? shuffle(orphans) : orphans;
      const { tracks, truncated } = capPlaylist(order);
      const id = (await S.api.createPlaylist(`${t('orphansName')} · ${nowLabel()}`, t('barajaDesc'))).id;
      await S.api.addItems(id, tracks.map((x) => x.uri), (d, tot) => status.progress('saving', d, tot));
      await loadPlaylists();
      status.clear();
      form.hidden = true;
      renderResult(result, status, {
        title: t('orphansDone', { n: fmt(tracks.length) }), notes: truncated ? [t('truncated', { n: fmt(truncated) })] : [], tracks, playlistId: id,
        onBack: () => { result.hidden = true; form.hidden = false; status.clear(); },
        backLabel: t('backToOptions'),
      });
    });
  }
  return toolPanel('panel-orphans', t('orphansTitle'), t('orphansLead'), status, form, result);
}

function splitPanel() {
  const status = createStatus();
  const result = h('div', { class: 'result', hidden: true });
  const modeSel = h('select', { id: 'split-mode', 'aria-label': t('splitBy') }, SPLIT_MODES.map((k) => h('option', { value: k }, t(`split_${k}`))));
  const partsIn = h('input', { type: 'number', class: 'text', id: 'split-parts', min: '2', max: String(MAX_SPLIT_PARTS), value: '3', 'aria-label': t('splitParts') });
  const minIn = h('input', { type: 'number', class: 'text', id: 'split-min', min: '1', max: '1000', value: '5', 'aria-label': t('splitMinArtist') });
  const partsLabel = h('label', { class: 'field-wide' }, t('splitParts'), partsIn);
  const minLabel = h('label', { class: 'field-wide', hidden: true }, t('splitMinArtist'), minIn);
  const preview = h('div', { id: 'split-preview', hidden: true });
  const syncMode = () => { partsLabel.hidden = modeSel.value !== 'parts'; minLabel.hidden = modeSel.value !== 'artist'; preview.hidden = true; };
  modeSel.addEventListener('change', syncMode);
  const go = h('button', { class: 'btn primary big', type: 'button', id: 'split-preview-btn', disabled: true, onclick: () => scan() }, t('splitPreview'));
  const picker = createPicker({
    multi: false,
    disabledReason: (pl) => (pl.isLiked ? t('likedNoDup') : pl.readable ? '' : t('notReadable')),
    onChange: (sel) => { go.disabled = sel.length === 0; preview.hidden = true; },
  });
  const form = h('div', {}, h('h2', { class: 'q-title' }, t('source')), picker.el, h('h2', { class: 'q-title' }, t('splitBy')), modeSel, partsLabel, minLabel, go, preview);

  const nameOf = (base, mode, g) => {
    const part = mode === 'parts' ? t('splitPartName', { n: g.label })
      : g.key === 'none' ? t('splitNoDate') : g.key === 'others' ? t('splitOthers') : g.label;
    return `${base} · ${part}`.slice(0, 100);
  };

  function scan() {
    task(status, async () => {
      const pl = picker.getSelected()[0];
      const { tracks, skipped } = await readSources([pl], status);
      const mode = modeSel.value;
      let groups;
      try {
        groups = splitTracks(tracks, mode, { parts: partsIn.value, minArtist: minIn.value });
      } catch (e) {
        if (e.code === 'tooMany') throw new UserError(t('splitTooMany', { n: fmt(e.count), max: fmt(MAX_SPLIT_PARTS) }), 'splitTooMany');
        throw e;
      }
      if (groups.length < 2) throw new UserError(t('splitOneGroup'), 'splitOneGroup');
      status.clear();
      const rows = groups.map((g) => ({ g, input: h('input', { type: 'text', class: 'text', maxlength: '100', value: nameOf(pl.name, mode, g), 'aria-label': t('newName') }), done: false }));
      const createBtn = h('button', { class: 'btn primary big', type: 'button', id: 'split-create', onclick: () => create() }, t('splitCreate', { n: fmt(groups.length) }));
      setKids(preview,
        h('h2', { class: 'result-title', id: 'split-summary' }, t('splitSummary', { n: fmt(groups.length), m: fmt(tracks.length) })),
        skippedCount(skipped) ? h('p', { class: 'note' }, t('skipped', { n: fmt(skippedCount(skipped)) })) : null,
        h('ul', { class: 'restore-list split-list' }, rows.map(({ g, input }) => h('li', { class: 'split-row' }, coverSlot(g.tracks.find((x) => x.thumb)?.thumb),
          h('span', { class: 'split-fields' }, input, h('span', { class: 'muted small' }, t('songs', { n: fmt(g.tracks.length) })))))),
        createBtn);
      preview.hidden = false;

      function create() {
        task(status, async () => {
          let made = 0;
          for (const row of rows) {
            if (row.done) continue;
            const name = row.input.value.trim() || row.input.getAttribute('value');
            const id = (await S.api.createPlaylist(name.slice(0, 100), t('barajaDesc'))).id;
            await S.api.addItems(id, row.g.tracks.map((x) => x.uri), (d, tot) => status.progress('saving', d, tot));
            row.done = true;
            row.input.disabled = true;
            made++;
          }
          await loadPlaylists();
          status.clear();
          status.say(t('splitDone', { n: fmt(made) }));
          createBtn.hidden = true;
        });
      }
    });
  }
  return toolPanel('panel-split', t('splitTitle'), t('splitLead'), status, form, result);
}

// ---------- Copia de seguridad ----------

function download(blob, filename) {
  const a = h('a', { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

async function saveFile(blob, filename, status) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
      console.warn('share falló, se descarga', e.name);
    }
  }
  download(blob, filename);
  status.say(t('downloaded', { name: filename }));
}

function backupPanel() {
  const status = createStatus();
  const out = h('div', { class: 'result', hidden: true });
  const exportBtn = h('button', { class: 'btn primary big', type: 'button', disabled: true, onclick: () => prepare() }, t('exportBtn'));
  const incAlbums = h('input', { type: 'checkbox', id: 'inc-albums', checked: true });
  const incArtists = h('input', { type: 'checkbox', id: 'inc-artists', checked: true });
  const refreshExport = () => { exportBtn.disabled = picker.getSelected().length === 0 && !incAlbums.checked && !incArtists.checked; };
  const picker = createPicker({ multi: true, disabledReason: baseReason, onChange: refreshExport });
  [incAlbums, incArtists].forEach((el) => el.addEventListener('change', refreshExport));
  const restoreBox = h('div', { class: 'restore', hidden: true });
  const fileIn = h('input', { type: 'file', id: 'restore-file', accept: '.json,application/json', 'aria-label': t('restoreChoose'), onchange: () => loadRestore() });

  function prepare() {
    task(status, async () => {
      const sel = picker.getSelected();
      if (sel.length > MAX_BACKUP_PLAYLISTS) throw new UserError(t('errBackupLimit'), 'errBackupLimit');
      const lists = [];
      let skippedTotal = 0;
      for (const pl of sel) {
        const { tracks, skipped } = await readSources([pl], status);
        skippedTotal += skippedCount(skipped);
        lists.push({ id: pl.id, name: pl.name, isLiked: pl.isLiked, tracks });
      }
      let albums = [];
      let artists = [];
      if (incAlbums.checked) {
        status.say(t('backupReadingAlbums'));
        albums = (await S.api.getSavedAlbums()).map(normalizeAlbum).filter(Boolean);
      }
      if (incArtists.checked) {
        status.say(t('backupReadingArtists'));
        artists = (await S.api.getFollowedArtists()).map(normalizeFollowedArtist).filter(Boolean);
      }
      const stamp = new Date().toISOString().slice(0, 10);
      const mixes = getMixes();
      const extra = { ...(mixes.length ? { mixes } : {}), ...(incAlbums.checked ? { albums } : {}), ...(incArtists.checked ? { artists } : {}) };
      const jsonBlob = new Blob([JSON.stringify(buildBackup(lists, new Date(), extra))], { type: 'application/json' });
      if (jsonBlob.size > MAX_BACKUP_BYTES) throw new UserError(t('errBackupLimit'), 'errBackupLimit');
      const csvBlob = new Blob(['﻿', toCsv(lists)], { type: 'text/csv' });
      const libraryBlob = new Blob(['﻿', toLibraryCsv(albums, artists)], { type: 'text/csv' });
      const total = lists.reduce((n, p) => n + p.tracks.length, 0);
      status.clear();
      setKids(out,
        h('h2', { class: 'result-title' }, t('backupReady', { n: fmt(total), p: fmt(lists.length) })),
        albums.length || artists.length ? h('p', { class: 'note', id: 'backup-extra' }, t('backupExtra', { a: fmt(albums.length), b: fmt(artists.length) })) : null,
        skippedTotal ? h('p', { class: 'note' }, t('skipped', { n: fmt(skippedTotal) })) : null,
        h('div', { class: 'actions' },
          h('button', { class: 'btn primary', type: 'button', id: 'save-json', onclick: () => saveFile(jsonBlob, `shuffl-${stamp}.json`, status) }, t('saveJson')),
          lists.length ? h('button', { class: 'btn', type: 'button', id: 'save-csv', onclick: () => saveFile(csvBlob, `shuffl-${stamp}.csv`, status) }, t('saveCsv')) : null,
          albums.length || artists.length ? h('button', { class: 'btn', type: 'button', id: 'save-library-csv', onclick: () => saveFile(libraryBlob, `shuffl-biblioteca-${stamp}.csv`, status) }, t('saveLibraryCsv')) : null));
      out.hidden = false;
    });
  }

  async function loadRestore() {
    status.clear();
    restoreBox.hidden = true;
    const file = fileIn.files[0];
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new UserError(t('errBackupSize'), 'errBackupSize');
      const parsed = JSON.parse(await file.text());
      showRestore(validateBackup(parsed), sanitizeMixes(parsed.mixes), [parsed.albums, parsed.artists].map((x) => (Array.isArray(x) ? x.length : 0)));
    } catch (e) {
      status.fail(e instanceof UserError ? e : e instanceof SyntaxError ? new UserError(t('restoreBad_notBackup'), 'restoreBad_notBackup') : new UserError(t(`restoreBad_${typeof e.code === 'string' ? e.code : 'notBackup'}`)));
    }
  }

  function showRestore(playlists, mixes = [], [albumCount, artistCount] = [0, 0]) {
    const boxes = playlists.map((p) => {
      const box = h('input', { type: 'checkbox' });
      box.checked = true;
      return { p, box };
    });
    const mixBox = h('input', { type: 'checkbox', id: 'restore-mixes' });
    mixBox.checked = true;
    const go = h('button', { class: 'btn primary', type: 'button', onclick: () => restore() }, t('restoreBtn'));
    const upd = () => { go.disabled = !boxes.some((b) => b.box.checked) && !(mixes.length && mixBox.checked); };
    [...boxes.map((b) => b.box), mixBox].forEach((box) => box.addEventListener('change', upd));
    upd();
    setKids(restoreBox,
      h('ul', { class: 'restore-list' },
        boxes.map(({ p, box }) => h('li', {}, h('label', { class: 'check' }, box, h('span', {}, `${p.name} · ${t('songs', { n: fmt(p.tracks.length) })}`)))),
        mixes.length ? h('li', {}, h('label', { class: 'check' }, mixBox, h('span', {}, t('restoreMixes', { n: fmt(mixes.length) })))) : null),
      albumCount || artistCount ? h('p', { class: 'note', id: 'restore-library-note' }, t('restoreLibraryNote', { a: fmt(albumCount), b: fmt(artistCount) })) : null,
      go);
    restoreBox.hidden = false;

    function restore() {
      task(status, async () => {
        let n = 0;
        let mixCount = 0;
        let mixSkipped = 0;
        if (mixes.length && mixBox.checked) {
          let list = getMixes();
          for (const m of mixes) {
            if (list.some((x) => x.id === m.id)) { mixSkipped++; continue; }
            const r = upsertMix(list, m);
            if (r.ok) { list = r.list; mixCount++; }
          }
          setMixes(list);
          mixBox.checked = false;
          mixBox.disabled = true;
        }
        for (const { p, box } of boxes) {
          if (!box.checked) continue;
          const id = (await S.api.createPlaylist(`${p.name} (${t('restoredSuffix')})`, t('barajaDesc'))).id;
          await S.api.addItems(id, p.tracks.map((x) => x.uri), (d, tot) => status.progress('saving', d, tot));
          n++;
          box.checked = false;
          box.disabled = true;
        }
        await loadPlaylists();
        status.clear();
        status.say(t('restoredDone', { n: fmt(n) }) + (mixCount || mixSkipped ? ` ${t('restoredMixes2', { n: fmt(mixCount) })}` : '') + (mixSkipped ? ` ${t('mixesSkipped', { n: fmt(mixSkipped) })}` : ''));
        restoreBox.hidden = true;
        fileIn.value = '';
      });
    }
  }

  return h('section', { class: 'panel', id: 'panel-backup', hidden: true },
    backBar(), h('h2', { class: 'tool-title' }, t('tabBackup')),
    h('p', { class: 'lead' }, t('backupLead')),
    h('h2', { class: 'q-title' }, t('source')), picker.el,
    h('label', { class: 'check' }, incAlbums, h('span', {}, t('incAlbums'))),
    h('label', { class: 'check' }, incArtists, h('span', {}, t('incArtists'))),
    exportBtn, out,
    h('h2', {}, t('restoreTitle')), h('p', { class: 'muted' }, t('restoreLead')), fileIn, restoreBox,
    status.el);
}

// ---------- Ajustes ----------

/**
 * Valor para copiar (Redirect URI, enlaces): un bloque de solo lectura que parte líneas, así se lee entero en el móvil,
 * y «Copiar» al lado o, si no cabe, debajo a todo el ancho. El aviso de «Copiada» va en una región aparte (`role=status`).
 */
/** Puntos donde una dirección se puede partir de línea: tras «://», «.» y «/». */
const urlBreaks = (value) => value.split(/(?<=:\/\/|[./])/).flatMap((part, i) => (i ? [h('wbr'), part] : [part]));

/**
 * Valor para copiar (una dirección) con su botón. Es texto, no un campo: se parte solo tras «://», «.» o «/» (<wbr>, que
 * no añade nada al copiarlo a mano), nunca a mitad de palabra, y un toque lo selecciona entero.
 */
function copyBox(value, label = t('redirectUri'), id = null, { field = false } = {}) {
  const input = h('code', { class: 'copy-value', id, translate: 'no' }, urlBreaks(value));
  // En el formulario del asistente, «Copiar» es el de los demás campos: el mismo tamaño y a la derecha del valor.
  const [btn, note] = copyButton(value, input, { class: field ? 'btn small field-copy' : 'btn', id: id && `${id}-copy`, ...(field ? { 'aria-label': t('copyField', { name: label }) } : {}) });
  return h('div', { class: field ? 'copybox field-box' : 'copybox', role: 'group', 'aria-label': label }, input, btn, note);
}

/**
 * Botón «Copiar» de un valor y su confirmación («Copiado»): el texto del botón cambia y una región viva aparte lo anuncia
 * (el texto de un botón que cambia no siempre se lee). Si el portapapeles no deja, selecciona el valor para copiarlo a mano.
 */
function copyButton(value, target, attrs = {}) {
  const note = h('span', { class: 'visually-hidden', role: 'status' });
  let timer = null;
  const btn = h('button', { type: 'button', ...attrs, onclick: async () => {
    try { await navigator.clipboard.writeText(value); btn.textContent = t('copied'); } catch { getSelection().selectAllChildren(target); btn.textContent = t('selected'); }
    btn.dataset.copied = '';
    note.textContent = btn.textContent;
    clearTimeout(timer);
    timer = setTimeout(() => { btn.textContent = t('copy'); delete btn.dataset.copied; note.textContent = ''; }, 1800);
  } }, t('copy'));
  return [btn, note];
}

function settingsPanel() {
  const status = createStatus();
  const idIn = h('input', { type: 'text', id: 'settings-client-id', class: 'text mono', value: auth.getClientId(), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': t('clientId') });
  const langSel = h('select', { id: 'lang-select', 'aria-label': t('language'), onchange: () => { setLang(langSel.value); mountApp(); } },
    LANGS.map(([code, label]) => { const o = h('option', { value: code }, label); if (code === getLang()) o.selected = true; return o; }));
  const themeSel = h('select', { id: 'theme-select', 'aria-label': t('themeTitle'), onchange: () => { setItem(KEYS.theme, themeSel.value); applyTheme(); } },
    THEMES.map((k) => { const o = h('option', { value: k }, t(`theme_${k}`)); if (k === currentTheme()) o.selected = true; return o; }));
  const coverToggle = h('input', { type: 'checkbox', id: 'cover-toggle', onchange: () => setItem(KEYS.cover, coverToggle.checked) });
  coverToggle.checked = coverEnabled();
  const shakeToggle = h('input', { type: 'checkbox', id: 'shake-toggle', onchange: async () => {
    setItem(KEYS.shake, shakeToggle.checked);
    if (shakeToggle.checked && motionNeedsPermission() && !SHAKE.granted) await requestMotion();
    syncShake();
  } });
  shakeToggle.checked = shakeEnabled();
  const purgeToggle = h('input', { type: 'checkbox', id: 'purge-toggle', onchange: () => setItem(KEYS.purge, purgeToggle.checked) });
  purgeToggle.checked = purgeEnabled();
  const undoInfo = h('p', { class: 'muted' });
  const undoBtn = h('button', { class: 'btn', type: 'button', onclick: () => task(status, async () => {
    if (await applyUndo(status)) status.say(t('undone'));
    syncUndo();
  }) }, t('undo'));
  function syncUndo() {
    const u = getItem(KEYS.undo);
    undoBtn.disabled = !u;
    undoInfo.textContent = u ? t('undoInfo', { name: u.name || u.playlistId, n: fmt(u.uris.length), date: new Date(u.date).toLocaleString(getLang()) }) : t('undoNone');
  }
  syncUndo();
  const panel = h('section', { class: 'panel', id: 'panel-settings', hidden: true },
    backBar(), h('h2', { class: 'tool-title' }, t('settings')),
    S.demo ? null : [h('h2', {}, t('clientId')), idIn,
      h('button', { class: 'btn', type: 'button', onclick: () => { auth.setClientId(idIn.value); status.say(t('saved')); } }, t('save')),
      h('h2', {}, t('redirectUri')), copyBox(auth.redirectUri())],
    h('h2', {}, t('language')), langSel,
    h('h2', {}, t('themeTitle')), themeSel,
    h('h2', { class: 'q-title' }, t('coverTitle')),
    h('label', { class: 'check' }, coverToggle, h('span', {}, t('coverToggle'))),
    h('h2', {}, t('shakeTitle')),
    h('label', { class: 'check' }, shakeToggle, h('span', {}, t('shakeToggle'))),
    h('h2', {}, t('purgeSettingTitle')),
    h('label', { class: 'check' }, purgeToggle, h('span', {}, t('purgeToggle'))),
    h('p', { class: 'muted small' }, t('purgeRecover')),

    h('h2', { id: 'settings-undo', tabindex: '-1' }, t('undoTitle')), undoInfo, undoBtn,
    h('h2', {}, t('account')), h('p', { class: 'muted' }, S.me?.display_name || S.me?.id || ''),
    S.demo
      ? h('button', { class: 'btn primary', type: 'button', id: 'logout', onclick: exitDemo }, t('demoConnect'))
      : h('button', { class: 'btn danger', type: 'button', id: 'logout', onclick: () => { auth.logout(); idbClear(); renderSetup(); } }, t('logout')),
    h('h2', {}, t('privacyTitle')), h('p', { class: 'muted' }, t('privacy')),
    h('h2', {}, t('aboutTitle')),
    h('p', { id: 'about-story' }, t('aboutStory')),
    h('p', { class: 'muted', id: 'about-notice' }, t('notAffiliated')),
    h('p', {}, h('a', { href: REPO_URL, target: '_blank', rel: 'noopener noreferrer' }, t('repoLink'))),
    status.el);
  panel.refresh = () => { syncUndo(); purgeToggle.checked = purgeEnabled(); };
  return panel;
}

// ---------- Diagnóstico: peticiones, comprobaciones, prueba completa y registro de errores ----------

/** Una canción para la playlist de prueba: la más reciente de Tus me gusta o, si no hay, la primera de una playlist tuya. */
async function probeTrackUri() {
  const liked = await S.api.request('GET', '/me/tracks?limit=1');
  const fromLiked = normalizeEntries(liked?.items ?? []).tracks[0];
  if (fromLiked) return fromLiked.uri;
  const own = S.playlists.find((p) => !p.isLiked && p.readable && p.total);
  if (!own) return null;
  const page = await S.api.request('GET', `/playlists/${encodeURIComponent(own.id)}/items?limit=1&additional_types=track`);
  return normalizeEntries(page?.items ?? []).tracks[0]?.uri ?? null;
}

function diagPanel() {
  const status = createStatus();
  const counts = h('p', { class: 'diag-counts', id: 'req-counts', role: 'status' });
  const actions = h('ul', { class: 'diag-actions', id: 'req-actions' });
  const syncCounts = () => {
    const s = requestStats();
    counts.textContent = t('reqCounts', { session: fmt(s.session), today: fmt(s.today) });
    setKids(actions, s.actions.map((a) => h('li', {}, t('reqAction', { name: t(`act_${a.name}`) === `act_${a.name}` ? a.name : t(`act_${a.name}`), n: fmt(a.n) }))));
  };

  // «Comprobar conexión» (rápida): cuenta, playlists, permisos y borrado de verdad con una playlist vacía.
  const diagList = h('ul', { class: 'diag', id: 'diag-results' });
  async function diagnose() {
    const rows = [];
    const check = async (label, fn) => {
      try { rows.push({ label, ok: true, detail: await fn() }); } catch (e) { recordError(e); rows.push({ label, ok: false, detail: errorMessage(e) }); }
    };
    await check(t('diagAccount'), async () => { const me = await S.api.getMe(); return me.display_name || me.id; });
    await check(t('diagPlaylists'), async () => { await S.api.request('GET', '/me/playlists?limit=1'); return ''; });
    const missing = grantedMissing();
    rows.push({ label: t('diagScopes'), ok: missing.length === 0, detail: missing.join(', ') });
    // Prueba real de borrado: crea una playlist vacía y la quita con DELETE /me/library. Si falla, se ve el error de Spotify.
    // También comprueba que Spotify devuelve la etiqueta en la descripción (sin ella no se reconocerían las de Shuffl)
    // y que la playlist ya no está en la biblioteca. Lleva la etiqueta: si no se pudo quitar, la quitará el próximo shuffle.
    await check(t('diagDelete'), async () => {
      const name = t('diagProbeName');
      const probe = await S.api.createPlaylist(name, withTag(t('diagProbeDesc'), await tagFor('diag'), name, 'diag'));
      try {
        const seen = await S.api.getPlaylistInfo(probe.id);
        if (!isAppPlaylist(seen, S.me.id)) throw new UserError(t('diagNoTag'), 'diagNoTag');
        await removePlaylists([probe.id]);
      } catch (e) {
        throw new UserError(`${errorMessage(e)} ${t('diagProbeLeft', { name })}`, 'diagProbeLeft', e);
      }
      return t('diagDeleteOk');
    });
    setKids(diagList, rows.map((r) => h('li', { class: r.ok ? 'ok' : 'bad' }, `${r.ok ? '✓' : '✗'} ${r.label}${r.detail ? ` — ${r.detail}` : ''}`)));
  }
  const diagBtn = h('button', { class: 'btn', type: 'button', id: 'run-diag', onclick: () => task(status, diagnose, 'diag').then(syncCounts) }, t('diagRun'));

  // «Prueba completa»: todo lo que hace la app con tu cuenta, paso a paso, con una playlist de prueba que se borra al final.
  const playBox = h('input', { type: 'checkbox', id: 'full-test-play', checked: true });
  const fullList = h('ol', { class: 'diag', id: 'full-results' });
  let lastSteps = null;
  async function fullTest() {
    const steps = [];
    lastSteps = steps;
    const render = () => setKids(fullList, steps.map((r) => h('li', { class: r.ok === null ? 'skip' : r.ok ? 'ok' : 'bad' },
      `${r.ok === null ? '–' : r.ok ? '✓' : '✗'} ${t(`full_${r.key}`)}${r.text ? ` — ${r.text}` : ''}`)));
    /** `detail`: dato sin nombres para el informe; `text`: lo que se ve en pantalla. */
    const step = async (key, fn) => {
      status.say(t(`full_${key}`));
      try {
        const out = (await fn()) ?? {};
        steps.push({ key, ok: out.skip ? null : true, text: out.text ?? '', detail: out.detail ?? '' });
        render();
        return true;
      } catch (e) {
        recordError(e);
        const { kind } = errorInfo(e);
        steps.push({ key, ok: false, text: errorMessage(e), detail: kind === 'user' ? `user:${e.code}` : `${kind}${e.status ? ` ${e.status}` : ''}${e.reason ? ` ${e.reason}` : ''}` });
        render();
        return false;
      }
    };
    setKids(fullList);
    if (!await step('login', async () => { const me = await S.api.getMe(); return { text: me.display_name || me.id }; })) return;
    await step('read', async () => {
      const page = await S.api.request('GET', '/me/playlists?limit=1');
      return { text: t('fullPlaylistsN', { n: fmt(page?.total ?? 0) }), detail: `total ${page?.total ?? 0}` };
    });
    await step('scopes', async () => {
      const missing = grantedMissing();
      if (missing.length) throw new UserError(t('fullScopesMissing', { list: missing.join(', ') }), 'scopes');
    });
    let uri = null;
    await step('track', async () => {
      uri = await probeTrackUri();
      if (!uri) throw new UserError(t('fullNoTrack'), 'noTrack');
    });
    const name = t('diagProbeName');
    let probeId = null;
    const created = await step('create', async () => {
      probeId = (await S.api.createPlaylist(name, withTag(t('diagProbeDesc'), await tagFor('diag'), name, 'diag'))).id;
      if (uri) await S.api.addItems(probeId, [uri]);
    });
    if (created && probeId) {
      await step('overwrite', async () => {
        if (!uri) return { skip: true };
        await S.api.replaceItems(probeId, [uri, uri]);
        const page = await S.api.request('GET', `/playlists/${encodeURIComponent(probeId)}/items?limit=1`);
        if (page?.total !== 2) throw new UserError(t('fullOverwriteBad'), 'overwriteBad');
      });
      await step('recognize', async () => {
        if (!isAppPlaylist(await S.api.getPlaylistInfo(probeId), S.me.id)) throw new UserError(t('diagNoTag'), 'diagNoTag');
      });
    }
    let device = null;
    let cancelled = false;
    const willPlay = () => playBox.checked && probeId && uri;
    await step('devices', async () => {
      const devices = await S.api.getDevices();
      const pick = pickDevice(devices);
      device = pick.device ?? (pick.choose && willPlay() ? await chooseDevice(pick.choose) : null);
      cancelled = !!pick.choose && willPlay() && !device;
      const n = devices.length;
      if (pick.problem === 'restricted') throw new UserError(t('playRestricted'), 'restricted');
      return { text: n ? t('fullDevices', { n: fmt(n), name: device?.name ?? '' }) : t('fullNoDevice'), detail: `${n} ${device?.type ?? '-'}${device?.is_active ? ' activo' : ''}` };
    });
    await step('play', async () => {
      if (!willPlay() || cancelled) return { skip: true, text: t('fullSkipped') };
      if (!device) return { skip: true, text: t('playNoDevice') };
      let outcome = await startAndVerify(probeId, device);
      if (PLAY_RETRY.has(outcome)) outcome = await startAndVerify(probeId, device);
      if (outcome !== 'ok' && outcome !== 'sent') throw new UserError(t(`fullPlay_${['premium', 'restricted', 'forbidden', 'shuffle'].includes(outcome) ? outcome : 'other'}`), `play:${outcome}`);
      return { text: t('playOk', { device: device.name }), detail: outcome };
    });
    if (probeId) {
      await step('delete', async () => {
        try {
          await removePlaylists([probeId]);
        } catch (e) {
          throw new UserError(`${errorMessage(e)} ${t('diagProbeLeft', { name })}`, 'diagProbeLeft', e);
        }
      });
    }
    status.say(steps.every((s) => s.ok !== false) ? t('fullAllOk') : t('fullSomeBad'));
  }
  const fullBtn = h('button', { class: 'btn primary', type: 'button', id: 'full-test', onclick: () => task(status, fullTest, 'fulltest').then(() => { syncCounts(); syncErrors(); }) }, t('fullRun'));

  // Registro de errores e informe para copiar
  const errList = h('ul', { class: 'diag errors', id: 'error-log' });
  const report = () => buildReport({
    version: APP_VERSION, lang: getLang(), standalone: isStandalone(),
    steps: lastSteps?.map((s) => ({ ok: s.ok !== false, key: s.key, detail: s.detail })) ?? null,
  });
  const copyMsg = h('p', { class: 'muted small', id: 'copy-msg', role: 'status' });
  const copyArea = h('div', { id: 'report-box' });
  async function copyReport() {
    const text = report();
    try {
      await navigator.clipboard.writeText(text);
      copyMsg.textContent = t('reportCopied');
      setKids(copyArea);
    } catch {
      // Sin portapapeles (o sin permiso): el informe sale en un cuadro para seleccionarlo y copiarlo a mano.
      copyMsg.textContent = t('reportManual');
      const area = h('textarea', { class: 'text mono report', id: 'report-text', readonly: true, rows: '10' });
      area.value = text;
      setKids(copyArea, area);
      area.focus();
      area.select();
    }
  }
  function syncErrors() {
    const list = getErrors();
    setKids(errList, list.length ? list.slice(0, 10).map((e) => h('li', {},
      `${new Date(e.at).toLocaleString(getLang(), { dateStyle: 'short', timeStyle: 'short' })} · ${e.where || '—'} · ${e.kind}${e.status !== undefined ? ` ${e.status}` : ''}`))
      : h('li', { class: 'muted' }, t('noErrors')));
  }

  const panel = h('section', { class: 'panel', id: 'panel-diag', hidden: true },
    backBar(), h('h2', { class: 'tool-title' }, t('diagTitle2')),
    h('p', { class: 'lead' }, t('diagPanelLead')),
    h('h2', {}, t('reqTitle')), counts, actions, h('p', { class: 'muted small' }, t('reqNote')),
    h('h2', {}, t('fullTitle')), h('p', { class: 'muted' }, t('fullLead')),
    h('label', { class: 'check' }, playBox, h('span', {}, t('fullPlayOpt'))),
    fullBtn, fullList, status.el,
    h('h2', {}, t('diagRun')), h('p', { class: 'muted' }, t('diagLead')), diagBtn, diagList,
    h('h2', {}, t('errorsTitle')), errList,
    h('div', { class: 'actions' },
      h('button', { class: 'btn', type: 'button', id: 'copy-report', onclick: () => copyReport() }, t('copyReport')),
      h('button', { class: 'btn', type: 'button', id: 'clear-errors', onclick: () => { clearErrors(); syncErrors(); } }, t('clearErrors'))),
    copyMsg, copyArea);
  panel.refresh = () => { syncCounts(); syncErrors(); };
  return panel;
}

// ---------- Tenerla siempre a mano ----------

function pinPanel() {
  const slot = h('div', { class: 'actions' });
  const panel = h('section', { class: 'panel', id: 'panel-pin', hidden: true },
    backBar(), h('h2', { class: 'tool-title' }, t('pinTitle')),
    h('p', { class: 'lead' }, t('pinLead')),
    h('h2', {}, t('pinHow')), h('p', {}, t('pinHowText')),
    h('h2', {}, t('pinWhy')), h('p', {}, t('pinWhyText')),
    h('h2', {}, t('pinHome')), h('p', {}, t('pinHomeText')),
    h('h2', { id: 'car-title' }, t('carTitle')), h('p', {}, t('carText')), h('p', {}, t('carSiri')),
    slot,
    h('button', { class: 'btn', type: 'button', id: 'pin-back', onclick: () => S.back() }, t('back')));
  panel.refresh = () => {
    const id = getItem(KEYS.lastTarget);
    setKids(slot, id ? h('a', { class: 'btn primary', href: spotifyUrl(id), target: '_blank', rel: 'noopener noreferrer', id: 'pin-open' }, t('openInSpotify')) : null);
  };
  return panel;
}

// ---------- Elige por mí ----------

function roulettePanel() {
  const status = createStatus();
  const reel = h('div', { class: 'reel', id: 'reel', role: 'status', 'aria-live': 'polite' }, '?');
  const go = h('button', { class: 'btn primary big', type: 'button', id: 'roulette-go', onclick: () => spin() }, t('rouletteSpin'));
  const candidates = () => S.playlists.filter((p) => !baseReason(p) && p.total !== 0);

  /** La elegida sale de pickIndex (uniforme) antes de animar; la ruleta solo lo enseña. */
  async function spin() {
    if (S.busy) return;
    const list = candidates();
    if (!list.length) { status.fail(new UserError(t('rouletteEmpty'), 'rouletteEmpty')); return; }
    status.clear();
    const chosen = pickIndex(list.length);
    go.disabled = true;
    reel.classList.remove('landed');
    if (!prefersReducedMotion()) {
      reel.classList.add('spinning');
      const seq = spinSequence(list.length, chosen);
      const delays = spinDelays(seq.length);
      for (let i = 0; i < seq.length; i++) {
        reel.textContent = list[seq[i]].name;
        await wait(delays[i]);
      }
      reel.classList.remove('spinning');
    }
    reel.textContent = list[chosen].name;
    reel.classList.add('landed');
    reel.dataset.chosen = list[chosen].id;
    await wait(prefersReducedMotion() ? 0 : 600);
    go.disabled = false;
    if (S.busy) { status.say(t('rouletteBusy')); return; }
    S.runMix({ library: false, ids: [list[chosen].id], filters: emptyFilters(), dedupe: true, mode: 'reuse' }, null, { modeOverride: 'reuse' });
  }

  return h('section', { class: 'panel', id: 'panel-roulette', hidden: true },
    backBar(), h('h2', { class: 'tool-title' }, t('rouletteTitle')),
    h('p', { class: 'lead' }, t('rouletteLead')),
    h('div', { class: 'reel-frame' }, reel),
    spotifyAttribution(),
    go, status.el);
}

// ---------- ¿Es aleatorio de verdad? ----------

const PROOF_SONGS = 10;
const PROOF_RUNS = 10000;

/**
 * Simula miles de barajas y enseña cuántas veces suena primero cada canción: con Shuffl todas igual (10 %),
 * con el error clásico de barajar unas mucho más que otras. Dos gráficos con la misma escala y una tabla.
 */
function proofPanel() {
  const charts = h('div', { class: 'proof-charts' });
  const summary = h('p', { class: 'proof-summary', id: 'proof-summary', role: 'status' });
  const deviation = h('p', { class: 'proof-deviation', id: 'proof-deviation' });
  const tableBox = h('details', { class: 'more', id: 'proof-table' });
  const pct = (c) => `${((c / PROOF_RUNS) * 100).toLocaleString(getLang(), { maximumFractionDigits: 1 })} %`;

  /**
   * Un gráfico con escala común en porcentaje (`axisMax`, múltiplo de 5): marcas cada 5 %, rejilla tenue y la línea de lo
   * justo justo en el 10 %. Los rótulos van en su columna, nunca encima de las barras.
   */
  /**
   * Las barras son dibujo (aria-hidden, sin foco: no son 20 paradas de tabulación); los datos, en la tabla de «Ver
   * como tabla» y la conclusión en texto. Con ratón, cada barra dice su valor al pasar (title).
   */
  function chart(id, title, note, counts, axisMax, dev) {
    const at = (p) => `${(p / axisMax) * 100}%`;
    const ticks = Array.from({ length: axisMax / 5 + 1 }, (_, i) => i * 5);
    const bars = counts.map((c, i) => h('div', {
      class: 'bar', title: t('proofBarTip', { n: i + 1, p: pct(c) }),
      style: `--h:${at((c / PROOF_RUNS) * 100)};--i:${i}`,
    }, h('span', { class: 'bar-fill' })));
    return h('figure', { class: 'proof-chart', id, 'aria-describedby': 'proof-summary' },
      h('figcaption', {}, h('strong', {}, title), h('span', { class: 'muted small' }, note),
        h('span', { class: 'proof-dev', id: `${id}-dev` }, t('proofMaxDev', { pp: dev }))),
      h('div', { class: 'plot', 'aria-hidden': 'true' },
        h('span', { class: 'axis-title' }, t('proofAxisY')),
        h('div', { class: 'axis' }, ticks.map((v) => h('span', { style: `--at:${at(v)}` }, `${v} %`))),
        h('div', { class: 'bars' },
          ticks.slice(1).map((v) => h('span', { class: 'gridline', style: `--at:${at(v)}` })),
          bars,
          h('span', { class: 'ref', style: `--at:${at(100 / PROOF_SONGS)}` })),
        h('div', { class: 'bar-labels' }, counts.map((_, i) => h('span', {}, String(i + 1)))),
        h('span', { class: 'axis-title x' }, t('proofAxisX'))));
  }

  function simulate() {
    const fair = firstSongHistogram(fairShuffle, PROOF_SONGS, PROOF_RUNS);
    const biased = firstSongHistogram(naiveShuffle, PROOF_SONGS, PROOF_RUNS);
    const maxPct = (Math.max(...fair, ...biased) / PROOF_RUNS) * 100;
    const axisMax = Math.max(15, Math.ceil(maxPct / 5) * 5);
    // La desviación: la canción que más se aleja del 10 % y cuántos puntos porcentuales, en cada gráfico y en palabras.
    const expected = PROOF_RUNS / PROOF_SONGS;
    const worst = (c) => c.reduce((w, x) => (Math.abs(x - expected) > Math.abs(w - expected) ? x : w), c[0]);
    const points = (c) => (Math.abs(c - expected) / PROOF_RUNS * 100).toLocaleString(getLang(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    setKids(charts,
      chart('proof-fair', APP_NAME, t('proofFairNote'), fair, axisMax, points(worst(fair))),
      chart('proof-biased', t('proofBiased'), t('proofBiasedNote'), biased, axisMax, points(worst(biased))));
    // La conclusión, primero y con datos: el rango real de Shuffl en esta simulación.
    summary.textContent = t('proofConclusion', { min: pct(Math.min(...fair)), max: pct(Math.max(...fair)) });
    deviation.textContent = t('proofDeviation', { fpp: points(worst(fair)), bpp: points(worst(biased)), n: fmt(PROOF_RUNS) });
    setKids(tableBox, h('summary', {}, h('span', { class: 'sum-text' }, t('proofTable'))),
      h('table', {},
        h('caption', { class: 'visually-hidden' }, t('proofTableCaption', { n: fmt(PROOF_RUNS) })),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, t('proofSong')), h('th', { scope: 'col' }, APP_NAME), h('th', { scope: 'col' }, t('proofBiased')))),
        h('tbody', {}, fair.map((c, i) => h('tr', {}, h('th', { scope: 'row' }, String(i + 1)), h('td', {}, pct(c)), h('td', {}, pct(biased[i])))))));
    if (!prefersReducedMotion()) {
      charts.classList.remove('grow');
      requestAnimationFrame(() => requestAnimationFrame(() => charts.classList.add('grow')));
    } else {
      charts.classList.add('grow');
    }
  }

  // Ronda 5: primero el resultado en una frase («Con Shuffl, todas salen primeras casi igual») y los datos que lo dicen;
  // justo antes de los gráficos, qué se compara; los dos gráficos (con la leyenda común y su desviación máxima; el gris,
  // un ejemplo simulado con sesgo, no datos de nadie) y, junto a ellos, las acciones; luego el porqué y la explicación
  // técnica, plegada.
  const panel = h('section', { class: 'panel', id: 'panel-proof', hidden: true },
    backBar(), h('h2', { class: 'tool-title' }, t('proofTitle')),
    h('p', { class: 'proof-headline', id: 'proof-headline' }, t('proofHeadline')),
    summary,
    // Lo que mide el gráfico: no promete más de lo que se ve en él.
    h('p', { class: 'proof-compare', id: 'proof-compare' }, t('proofCompare', { n: fmt(PROOF_RUNS), songs: PROOF_SONGS })),
    h('p', { class: 'ref-key', 'aria-hidden': 'true' }, t('proofFairLine')),
    charts,
    h('div', { class: 'proof-actions' },
      h('button', { class: 'btn', type: 'button', id: 'proof-again', onclick: () => simulate() }, t('proofAgain')),
      tableBox),
    deviation,
    h('p', { id: 'proof-why' }, t('proofWhy'), ' ', h('a', { href: SPOTIFY_SHUFFLE_NEWS, target: '_blank', rel: 'noopener noreferrer', id: 'proof-source' }, t('proofSource'))),
    h('details', { class: 'more', id: 'proof-tech' }, h('summary', {}, h('span', { class: 'sum-text' }, t('proofTechTitle'))), h('p', { class: 'muted small' }, t('proofExplain'))));
  panel.refresh = () => { if (!charts.firstChild) simulate(); };
  return panel;
}

// ---------- Estructura de la app ----------

const mixOrigin = (mix) => ({ mixId: mix.id, mixName: mix.name });
const appBase = () => `${location.origin}${location.pathname}`;

/** Clave aleatoria de este navegador: los atajos creados aquí la llevan y se ejecutan sin preguntar. */
function linkKey() {
  const stored = getItem(KEYS.linkKey);
  if (typeof stored === 'string' && /^[A-Za-z0-9_-]{22}$/.test(stored)) return stored;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const key = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  setItem(KEYS.linkKey, key);
  return key;
}

/** Pasos para crear en la app Atajos de iOS un atajo que abre el enlace profundo de una mezcla. */
/** Permisos de Spotify que faltan en la sesión. En la demo no hay sesión ni permisos que pedir. */
const grantedMissing = () => (S.demo ? [] : auth.missingScopes(getItem(KEYS.tokens)));

function showShortcutSheet(mix) {
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const close = () => { document.removeEventListener('keydown', onKey); sheet.remove(); };
  const link = buildDeepLink(appBase(), { mixId: mix.id, key: linkKey() });
  const phrase = `${APP_NAME} ${mix.name.toLowerCase()}`;
  const sheet = h('div', { class: 'sheet-backdrop', onclick: (e) => { if (e.target === sheet) close(); } },
    h('div', { class: 'sheet', id: 'shortcut-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('shortcutTitle', { name: mix.name }) },
      h('h2', {}, t('shortcutTitle', { name: mix.name })),
      h('p', {}, t('shortcutLead', { phrase })),
      copyBox(link, t('shortcutLink'), 'shortcut-link'),
      h('ol', { class: 'howto' },
        h('li', {}, t('shortcutStep1')),
        h('li', {}, t('shortcutStep2')),
        h('li', {}, t('shortcutStep3')),
        h('li', {}, t('shortcutStep4', { phrase })),
        h('li', {}, t('shortcutStep5', { phrase }))),
      h('p', { class: 'muted small' }, t('shortcutSafari')),
      h('button', { class: 'btn', type: 'button', id: 'shortcut-close', onclick: close }, t('close'))));
  document.addEventListener('keydown', onKey);
  document.body.append(sheet);
  sheet.querySelector('#shortcut-close').focus();
}

/** «Rock + Chill · filtros · sin repetidas» para las tarjetas de mezcla. */
function mixSummary(mix) {
  const parts = [mixLabel(mix)];
  if (hasFilters(mix.filters)) parts.push(t('withFilters'));
  return parts.join(' · ');
}

// ---------- Descubrir ----------

const RECENT_MAX = 3;
/** «Lo último» de Inicio: las últimas funciones usadas (solo el panel y su título, nada de Spotify). */
function rememberRecent(panel) {
  const list = (getItem(KEYS.recent, []) ?? []).filter((x) => typeof x === 'string' && PANEL_LABEL[x] && x !== panel);
  setItem(KEYS.recent, [panel, ...list].slice(0, RECENT_MAX));
}
const recentPanels = () => (Array.isArray(getItem(KEYS.recent)) ? getItem(KEYS.recent) : []).filter((x) => PANEL_LABEL[x]).slice(0, RECENT_MAX);

/** Canciones de Tus me gusta que bastan para sacar sus artistas en Descubre y Novedades (v1.5.0). */
const LIKED_SEED_MAX = 200;
/**
 * Tus me gusta como base de «Como mi playlist…»: si ya está entera en la caché del dispositivo, esa; si no, solo las
 * LIKED_SEED_MAX más recientes (4 peticiones), para no gastar la cuota leyendo miles de canciones.
 */
async function likedSeed() {
  const hit = await cacheRead('liked', LONG_TTL_MS);
  if (hit?.tracks?.length) return hit.tracks;
  return normalizeEntries(await S.api.getLikedRecent(LIKED_SEED_MAX)).tracks;
}

/** Tus me gusta para Olvidadas: si no han cambiado desde la última lectura, de la copia del dispositivo (una petición). */
async function likedTracks(status) {
  const liked = S.playlists.find((p) => p.isLiked);
  if (liked?.error) throw new UserError(t('likedUnavailable'), 'likedUnavailable');
  return (await readSource(liked ?? likedEntry(), (d, tot) => status.progress('reading', d, tot), { useCache: true })).tracks;
}

/** Peticiones como mucho para poner al día el índice de tus playlists en cada búsqueda de Descubrir. */
const INDEX_BUDGET = 8;

/**
 * Ids de las canciones de tus playlists (propias y colaborativas, sin las de Shuffl), para no proponerte lo que ya
 * tienes. Usa la copia guardada de cada playlist (vale mientras no cambie su snapshot_id); las que cambiaron se leen
 * con un tope de INDEX_BUDGET peticiones por búsqueda, y si no caben se usa su copia anterior (o se leen la próxima vez).
 * Tus me gusta no se lee entera: se pregunta a Spotify solo por las candidatas (`dropSaved`).
 */
async function playlistIndex(status) {
  await ensureFreshLibrary();
  const ids = new Set();
  const mine = S.raw.filter((p) => p?.id && (p.owner?.id === S.me.id || p.collaborative) && !isAppPlaylist(p, S.me.id));
  let spent = 0;
  for (const [i, p] of mine.entries()) {
    const hit = await cacheRead(`pl:${p.id}`, LONG_TTL_MS);
    let tracks = hit?.snap && hit.snap === p.snapshot_id ? hit.tracks : null;
    const pages = Math.max(1, Math.ceil((p.items?.total ?? p.tracks?.total ?? 0) / 50));
    if (!tracks && spent + pages <= INDEX_BUDGET) {
      status.progress('readingLibrary', i, mine.length);
      tracks = (await readSource({ id: p.id }, null, { useCache: true })).tracks;
      spent += pages;
    }
    for (const tr of tracks ?? hit?.tracks ?? []) ids.add(tr.id);
  }
  return ids;
}

const genDescription = (key, params) => generatedDescription(t(key, params), []);

/** Artistas simplificados (id, nombre y géneros si Spotify los da) para guardar en la caché. */
const slimArtists = (list) => list.filter((a) => a?.id).map((a) => ({ id: a.id, name: a.name ?? '', genres: Array.isArray(a.genres) ? a.genres.slice(0, 5) : [] }));
const topArtistLists = async () => [
  await cached('topArtists:short_term', async () => slimArtists(await S.api.getTopArtists('short_term'))),
  await cached('topArtists:medium_term', async () => slimArtists(await S.api.getTopArtists('medium_term'))),
];
/** Lanzamientos de un artista (los 10 últimos entre álbumes y singles, en una petición). 24 h en el dispositivo. */
const artistReleases = (id) => cached(`releases:${id}`, async () => (await S.api.getArtistAlbums(id)).map(albumInfo));

const MAX_GENRE_PAGES = 3;
/** Álbumes de lo que escuchas últimamente con los que empieza Descubre. */
const LISTENING_ALBUMS = 8;

/**
 * Novedades y Descubre: cuántas canciones (o cuánto tiempo), de quién («tus artistas», «como mi playlist…» o un
 * género) y sin lo que ya tienes en tus playlists o en Tus me gusta. «Buscar más» añade otra tanda a la misma playlist
 * y sigue con los artistas donde se quedó (lo ya leído está en la caché del dispositivo).
 * Cada búsqueda gasta como mucho READ_BUDGET peticiones de lectura; si Spotify agota la cuota a mitad, se guarda lo
 * conseguido si llega a MIN_TRACKS_ON_QUOTA canciones.
 */
function discoverGenPanel(kind) {
  const isNew = kind === 'new';
  const status = createStatus({ loader: true });
  const result = h('div', { class: 'result', hidden: true });
  const empty = h('div', { class: 'empty', id: `${kind}-empty`, hidden: true, role: 'status' });

  const byTime = h('input', { type: 'checkbox', id: `${kind}-bytime`, onchange: () => sync() });
  const countSel = segmented(`${kind}-count`, t('amountLabel'), DISCOVER_COUNTS.map((n) => [String(n), String(n)]), () => sync());
  countSel.set(String(DEFAULT_DISCOVER_COUNT));
  const minSel = segmented(`${kind}-minutes`, t('timeLabel'), DISCOVER_MINUTES.map((m) => [String(m), t('minutesShort', { n: m })]), () => sync());
  minSel.set('60');
  const amountBox = h('div', {}, h('p', { class: 'field-label' }, t('amountLabel')), countSel.el);
  const timeBox = h('div', { hidden: true }, h('p', { class: 'field-label' }, t('timeLabel')), minSel.el);
  const perSearch = segmented(`${kind}-artists`, t('artistsPerSearch'), ARTISTS_PER_SEARCH.map((n) => [String(n), String(n)]),
    (v) => setItem(KEYS.artistsPerSearch, Number(v)));
  perSearch.set(String(sanitizeArtistsPerSearch(getItem(KEYS.artistsPerSearch))));
  const perArtist = segmented(`${kind}-per-artist`, t('perArtistLabel'), PER_ARTIST.map((n) => [String(n), String(n)]),
    (v) => setItem(KEYS.perArtist, Number(v)));
  perArtist.set(String(sanitizePerArtist(getItem(KEYS.perArtist))));

  const styleSel = segmented(`${kind}-style`, t('styleLabel'), [['mine', t('style_mine')], ['playlist', t('style_playlist')], ['genre', t('style_genre')]], () => sync());
  const genreOption = styleSel.el.querySelector(`label[for="${kind}-style-genre"]`);
  const seedSel = h('select', { id: `${kind}-seed`, 'aria-label': t('seedLabel'), onchange: () => sync() });
  const seedBox = h('label', { class: 'field-wide', hidden: true }, t('seedLabel'), seedSel);
  let genres = [];
  const genreSel = h('select', { id: `${kind}-genre`, 'aria-label': t('genreLabel'), onchange: () => sync() });
  const genreBox = h('label', { class: 'field-wide', hidden: true }, t('genreLabel'), genreSel);
  const days = isNew ? segmented('new-days', t('newDaysLabel'), RELEASE_DAYS.map((d) => [String(d), t('lastDays', { n: d })]), (v) => setItem(KEYS.discoverDays, Number(v))) : null;
  days?.set(String(RELEASE_DAYS.includes(getItem(KEYS.discoverDays)) ? getItem(KEYS.discoverDays) : 30));
  // Las opciones, como chips de filtro (a su ancho, en fila).
  for (const sel of [countSel, minSel, perSearch, perArtist, styleSel, days]) sel?.el.classList.add('filters');

  const srcLine = h('p', { class: 'source-line', id: `${kind}-source` });
  const go = h('button', { class: 'btn primary big', type: 'button', id: `${kind}-go`, onclick: () => run() }, t(isNew ? 'newBtn' : 'exploreBtn'));

  const style = () => styleSel.value;
  const amount = () => (byTime.checked ? { minutes: Number(minSel.value) } : { count: Number(countSel.value) });
  const seed = () => S.playlists.find((p) => p.id === seedSel.value);
  function sync() {
    amountBox.hidden = byTime.checked;
    timeBox.hidden = !byTime.checked;
    seedBox.hidden = style() !== 'playlist';
    genreBox.hidden = style() !== 'genre';
    const why = style() === 'playlist' ? (seed()?.isLiked ? t('srcLiked', { n: LIKED_SEED_MAX }) : t('srcPlaylist', { name: seed()?.name ?? '…' }))
      : style() === 'genre' ? t('srcGenre', { genre: genreSel.value || '…' })
        : t(isNew ? 'srcMineNew' : 'srcMineExplore');
    srcLine.textContent = `${why} ${t('srcNotOwned')}`;
    go.disabled = (style() === 'playlist' && !seed()) || (style() === 'genre' && !genreSel.value);
  }

  let moreBox = null;
  const form = h('div', {},
    h('p', { class: 'lead' }, t(isNew ? 'newLead' : 'exploreLead')),
    styleSel.el, seedBox, genreBox,
    go, srcLine, empty,
    moreBox = h('details', { class: 'more', id: `${kind}-more` }, h('summary', {}, h('span', { class: 'sum-text' }, t('moreOptions'))),
      h('label', { class: 'check' }, byTime, h('span', {}, t('byTimeToggle'))), amountBox, timeBox,
      isNew ? h('p', { class: 'field-label' }, t('newDaysLabel')) : null, days?.el,
      h('p', { class: 'field-label' }, t('perArtistLabel')), perArtist.el,
      h('p', { class: 'muted small' }, t('perArtistHint')),
      h('p', { class: 'field-label' }, t('artistsPerSearch')), perSearch.el,
      h('p', { class: 'muted small' }, t('quotaNote'))));

  /** Se rellenan al abrir la pantalla: tus playlists para «Como mi playlist…» y los géneros de tus artistas. */
  async function refresh() {
    const current = seedSel.value;
    setKids(seedSel, h('option', { value: '' }, t('seedPick')),
      S.playlists.filter((p) => (p.isLiked ? !p.error : p.readable && p.total)).map((p) => h('option', { value: p.id }, p.name)));
    seedSel.value = current && seed() ? current : '';
    if (!genres.length) {
      try {
        genres = topGenres((await topArtistLists()).flat());
      } catch (e) {
        console.warn('Géneros no leídos:', e?.status ?? e?.message);
      }
      // Spotify marca `genres` como obsoleto y en muchas cuentas llega vacío: sin géneros no se ofrece la opción.
      genreOption.hidden = !genres.length;
      setKids(genreSel, h('option', { value: '' }, t('genrePick')), genres.map((g) => h('option', { value: g }, g)));
      if (!genres.length && style() === 'genre') styleSel.set('mine');
    }
    sync();
  }

  // Estado de la tanda en curso: artistas por recorrer, canciones por proponer y en qué playlist se escribe.
  let st = null;
  const overBudget = () => actionSpent() >= READ_BUDGET;

  async function artistsFor(s) {
    if (s === 'playlist') {
      const tracks = seed().isLiked ? await likedSeed() : (await readSources([seed()], status, { useCache: true })).tracks;
      return artistsFromTracks(tracks).slice(0, MAX_DISCOVER_ARTISTS);
    }
    const tops = await topArtistLists();
    if (s === 'genre') {
      const g = genreSel.value;
      const out = tops.flat().filter((a) => a.genres?.includes(g));
      for (let page = 0; page < MAX_GENRE_PAGES; page++) {
        status.phase('searchingGenre');
        const found = await cached(`genre:${g}:${page}`, async () => slimArtists(await S.api.searchArtistsByGenre(g, page * 10)));
        out.push(...found);
        if (found.length < 10) break;
      }
      return pickArtists([out], MAX_DISCOVER_ARTISTS);
    }
    status.phase('readingArtists');
    // Las dos primeras páginas de seguidos (100 artistas) bastan: nunca se recorren más.
    const followed = await cached('followed', async () => slimArtists(await S.api.getFollowedArtists(2)));
    return pickArtists([...tops, followed], MAX_DISCOVER_ARTISTS);
  }

  /** Canciones nuevas de un artista: lanzamientos recientes (Novedades) o sus dos últimos álbumes (Descubre). */
  async function artistTracks(a) {
    const rel = await artistReleases(a.id);
    const albums = isNew ? recentAlbums(rel, st.days) : rel.filter((al) => al.album_type === 'album').slice(0, 2);
    const out = [];
    for (const al of albums) {
      if (overBudget()) break;
      out.push(...await albumTracks(al));
    }
    return out;
  }

  /** Las del pool que caben con el máximo por artista, en orden por turnos; las demás se apartan (y se cuentan). */
  const spread = () => {
    const { ordered, overflow } = spreadByArtist(st.pool, st.perArtist, st.used);
    st.pool = ordered;
    // Lo que sobra se aparta, no se tira: si su artista no llega al máximo en esta tanda, sirve para la siguiente.
    st.held = overflow;
  };

  /**
   * Añade al pool (barajado) canciones nuevas hasta tener `need` que quepan con el máximo por artista, recorrer los
   * artistas de esta búsqueda o gastar el tope.
   */
  async function fill(need) {
    const stop = Math.min(st.artists.length, st.next + st.perSearch);
    while (spreadByArtist(st.pool, st.perArtist, st.used).ordered.length < need && st.next < stop && !overBudget()) {
      status.progress('discoverReading', st.next, st.artists.length);
      const a = st.artists[st.next++];
      const fresh = notInLibrary(await artistTracks(a), st.libIds).filter((x) => !st.seen.has(x.uri));
      fresh.forEach((x) => st.seen.add(x.uri));
      st.pool.push(...shuffle(fresh));
    }
  }

  /** Quita del pool las que están en Tus me gusta, preguntando solo por las primeras `n` (lotes de 40, una petición cada uno). */
  async function dropSaved(n) {
    const toCheck = st.pool.slice(0, n).filter((x) => !st.checked.has(x.uri));
    if (!toCheck.length) return;
    status.phase('checkingLiked');
    const saved = await S.api.libraryContains(toCheck.map((x) => x.uri));
    toCheck.forEach((x) => st.checked.add(x.uri));
    const drop = new Set(toCheck.filter((_, i) => saved[i]).map((x) => x.uri));
    if (drop.size) st.pool = st.pool.filter((x) => !drop.has(x.uri));
  }

  /**
   * Busca hasta tener lo pedido. Si la cuota se agota a mitad, no reintenta: devuelve lo conseguido y lo marca.
   * Devuelve { taken, quota }.
   */
  async function gather({ fetch = true } = {}) {
    const want = need(st.amount);
    let quota = false;
    try {
      if (fetch) await fill(want + 10);
      spread();
      if (fetch) await dropSaved(want + 10);
    } catch (e) {
      if (!isQuota(e)) throw e;
      quota = true;
      spread();
    }
    const { taken, rest } = takeAmount(st.pool, st.amount);
    countArtists(taken, st.used);
    st.pool = [...rest, ...st.held];
    // Solo cuenta como «por el máximo» lo que se queda fuera porque su artista ya lo ha llenado.
    st.capped = st.pool.some((x) => (st.used.get(mainArtist(x)) ?? 0) >= st.perArtist);
    // El orden por turnos solo sirve para elegir: la playlist sale barajada de forma uniforme.
    return { taken: shuffle(taken), quota };
  }

  /** Si salen menos de las pedidas y el máximo por artista ha dejado canciones fuera, se dice en vez de rellenar. */
  const shortNote = (n) => (st.capped
    ? h('div', { class: 'note note-action', id: `${kind}-short-note` }, h('p', {}, t('perArtistShort', { n: fmt(n), max: st.perArtist })), perArtistLink())
    : t('fewerFound', { n: fmt(n) }));
  /** El aviso remite a un ajuste: el acceso, al lado. Vuelve a las opciones (guardando lo quitado) con el ajuste a la vista. */
  const perArtistLink = () => h('button', { class: 'btn small ghost', type: 'button', id: `${kind}-per-artist-open`, onclick: () => {
    result.querySelector('#result-back')?.click();
    if (form.hidden) return;
    moreBox.open = true;
    perArtist.el.querySelector('input:checked')?.focus();
  } }, t('perArtistChange'));

  const need = (a) => (a.minutes ? Math.ceil(a.minutes / 3) + 5 : a.count);
  const name = () => generatedName({ mixName: t(isNew ? 'newName' : 'exploreName') }, nameLabels());

  function show(notes) {
    form.hidden = true;
    renderResult(result, status, {
      name: st.name, notes, tracks: st.tracks, playlistId: st.playlistId,
      headAction: h('button', { class: 'btn small find-more', type: 'button', id: `${kind}-more-songs`, onclick: () => more() }, icon(...ICONS.plus), h('span', {}, t('findMore'))),
      editable: true,
      onTracks: (list) => { st.tracks = list; },
      onBack: () => { result.hidden = true; form.hidden = false; status.clear(); },
      backLabel: t('backToOptions'),
    });
  }

  /**
   * Salidas con nombre cuando la búsqueda no da más: ampliar los días (Novedades, si se puede) o volver al formulario a
   * elegir otros artistas de partida. Ampliar hace lo mismo que el botón principal con más días; sin artistas de los
   * que tirar no sirve, así que no sale.
   */
  function nextSteps({ canWiden = true } = {}) {
    const wider = isNew && canWiden ? RELEASE_DAYS.find((d) => d > Number(days.value)) : null;
    return h('div', { class: 'notice-actions empty-actions' },
      wider ? h('button', { class: 'btn', type: 'button', id: `${kind}-wider`, onclick: () => {
        days.set(String(wider));
        setItem(KEYS.discoverDays, wider);
        run();
      } }, t('newWiderBtn', { n: wider })) : null,
      h('button', { class: 'btn', type: 'button', id: `${kind}-change-seed`, onclick: () => {
        result.hidden = true;
        empty.hidden = true;
        form.hidden = false;
        status.clear();
        styleSel.el.querySelector('input:checked')?.focus();
      } }, t('changeSeedBtn')));
  }

  function showEmpty(title, text, opts) {
    status.clear();
    setKids(empty, emptyArt(), h('p', { class: 'empty-title' }, title), h('p', { class: 'muted' }, text), nextSteps(opts));
    empty.hidden = false;
  }

  function run() {
    task(status, async () => {
      empty.hidden = true;
      status.phase('readingLibrary');
      const s = style();
      st = {
        pool: [], next: 0, seen: new Set(), checked: new Set(), artists: [], tracks: [], days: days ? Number(days.value) : 0,
        name: name(), amount: amount(), perSearch: sanitizeArtistsPerSearch(Number(perSearch.value)),
        perArtist: sanitizePerArtist(Number(perArtist.value)), used: new Map(), held: [], capped: false,
      };
      let quota = false;
      try {
        st.libIds = await playlistIndex(status);
        st.artists = await artistsFor(s);
        if (!isNew && s === 'mine') {
          // Descubre empieza por los álbumes que escuchas últimamente.
          status.phase('readingListening');
          const recent = normalizeEntries(await S.api.getRecentlyPlayed()).tracks;
          const top = normalizeEntries((await S.api.getTopTracks('short_term')).map((track) => ({ track }))).tracks;
          const listened = [...recent, ...top];
          const byId = new Map(listened.map((tr) => [tr.albumId, tr]));
          const tracks = [];
          for (const id of albumsFromListening(listened, LISTENING_ALBUMS)) {
            if (overBudget()) break;
            const tr = byId.get(id);
            tracks.push(...await albumTracks({ id, name: tr?.album ?? '', images: tr?.thumb ? [{ url: tr.thumb }] : [] }));
          }
          const fresh = notInLibrary(withoutUris(tracks, listened.map((x) => x.uri)), st.libIds);
          fresh.forEach((x) => st.seen.add(x.uri));
          st.pool.push(...shuffle(fresh));
        }
      } catch (e) {
        if (!isQuota(e)) throw e;
        quota = true;
        st.libIds ??= new Set();
      }
      if (!quota && !st.artists.length && !st.pool.length) {
        const key = s === 'playlist' ? 'seedNoArtists' : s === 'genre' ? 'genreNoArtists' : 'newNoArtists';
        showEmpty(t('noArtistsTitle'), t(key), { canWiden: false });
        return;
      }
      const got = await gather({ fetch: !quota });
      got.quota ||= quota;
      const { taken } = got;
      if (got.quota && taken.length < MIN_TRACKS_ON_QUOTA) throw new ApiError(429, 'QUOTA_EXCEEDED', { error: { reason: 'QUOTA_EXCEEDED' } });
      if (!taken.length) {
        showEmpty(isNew ? t('newEmptyTitle', { n: st.days }) : t('exploreNoneTitle'), t(isNew ? 'newEmpty' : 'exploreNone'));
        return;
      }
      status.phase('shuffling');
      const description = genDescription(isNew ? 'newDesc' : 'exploreDesc', { n: st.days });
      await commitApp({ key: kind, category: kind, name: st.name, description, uris: taken.map((x) => x.uri) }, status, async (w) => {
        st.playlistId = w.id;
        st.tracks = taken;
        const notes = [...w.notes, ...await uploadCover(w.id, t(isNew ? 'newName' : 'exploreName'))];
        if (got.quota) notes.push(t('quotaPartial', { n: fmt(taken.length) }));
        else if (!st.amount.minutes && taken.length < st.amount.count) notes.push(shortNote(taken.length));
        rememberRecent(kind);
        status.clear();
        show(notes);
      });
    }, kind);
  }

  /** «Buscar más»: otra tanda a la misma playlist (no se crea otra, así que no hay nada que borrar). */
  function more() {
    task(status, async () => {
      const { taken, quota } = await gather();
      if (!taken.length) {
        if (quota) throw new ApiError(429, 'QUOTA_EXCEEDED', { error: { reason: 'QUOTA_EXCEEDED' } });
        if (st.next < st.artists.length) { status.say(t('noMoreYet')); return; }
        status.say(t('noMoreFound'));
        // Debajo del aviso, qué se puede hacer ahora, con nombre.
        result.querySelector('.empty-actions')?.remove();
        result.querySelector('.result-head')?.append(nextSteps());
        return;
      }
      await result.flushPending?.();
      status.phase('saving');
      await withWriteLock(async () => {
        await assertStillAppPlaylist(st.playlistId);
        await S.api.addItems(st.playlistId, taken.map((x) => x.uri), (d, tot) => status.progress('saving', d, tot));
      });
      st.tracks = [...st.tracks, ...taken];
      status.clear();
      show([t(quota ? 'quotaPartial' : 'addedMore', { n: fmt(taken.length) })]);
    }, `${kind}-more`);
  }

  const panel = h('section', { class: 'panel', id: `panel-${kind}`, hidden: true },
    backBar(), h('h2', { class: 'tool-title' }, t(isNew ? 'newTitle' : 'exploreTitle')), status.el, form, result);
  panel.refresh = () => { refresh(); };
  sync();
  return panel;
}

/** Olvidadas: Tus me gusta de hace años; como mucho 100, elegidas al azar entre todas las olvidadas (crear una de miles gastaría mucha cuota). */
const FORGOTTEN_MAX = 100;

function forgottenPanel() {
  const status = createStatus({ loader: true });
  const result = h('div', { class: 'result', hidden: true });
  const empty = h('div', { class: 'empty', id: 'forgotten-empty', hidden: true, role: 'status' });
  const years = segmented('forgotten-years', t('forgottenYearsLabel'), FORGOTTEN_YEARS.map((n) => [String(n), t('moreThanYears', { n: String(n) })]));
  years.set('2');
  years.el.classList.add('filters');
  const go = h('button', { class: 'btn primary big', type: 'button', id: 'forgotten-go', onclick: () => run() }, t('forgottenBtn'));
  const form = h('div', {}, h('p', { class: 'lead' }, t('forgottenLead')), go, empty,
    h('details', { class: 'more', id: 'forgotten-more' }, h('summary', {}, h('span', { class: 'sum-text' }, t('moreOptions'))), h('p', { class: 'field-label' }, t('forgottenYearsLabel')), years.el));
  function run() {
    task(status, async () => {
      empty.hidden = true;
      const n = Number(years.value);
      status.phase('reading');
      const list = forgottenTracks(await likedTracks(status), n);
      if (!list.length) {
        status.clear();
        setKids(empty, emptyArt(), h('p', { class: 'empty-title' }, t('forgottenEmptyTitle')), h('p', { class: 'muted' }, t('forgottenEmpty', { n })));
        empty.hidden = false;
        return;
      }
      const tracks = shuffle(list).slice(0, FORGOTTEN_MAX);
      const name = generatedName({ mixName: t('forgottenName') }, nameLabels());
      await commitApp({ key: 'forgotten', category: 'forgotten', name, description: genDescription('forgottenDesc', { n }), uris: tracks.map((x) => x.uri) }, status, async (w) => {
        const notes = [...w.notes, ...await uploadCover(w.id, t('forgottenName'))];
        if (list.length > tracks.length) notes.push(t('forgottenSample', { n: fmt(tracks.length), m: fmt(list.length) }));
        rememberRecent('forgotten');
        status.clear();
        form.hidden = true;
        const removed = new Set();
        renderResult(result, status, {
          name, notes, tracks, playlistId: w.id,
          headExtra: h('button', { class: 'btn reshuffle', type: 'button', id: 'forgotten-again', onclick: () => again() }, icon(...ICONS.shuffle), h('span', {}, t('reshuffle'))),
          editable: true,
          onTracks: (_left, tr, restored) => { if (restored) removed.delete(tr.uri); else removed.add(tr.uri); },
          reshuffle: () => again(),
          onBack: () => { result.hidden = true; form.hidden = false; status.clear(); },
          backLabel: t('backToOptions'),
        });
        /** Otras 100 al azar entre todas las olvidadas (nunca las que quitaste), en la misma playlist. */
        function again() {
          if (S.busy) return;
          result.cancelPending?.();
          task(status, async () => {
            const order = shuffle(list.filter((x) => !removed.has(x.uri))).slice(0, FORGOTTEN_MAX);
            await withWriteLock(async () => {
              await assertStillAppPlaylist(w.id);
              await S.api.replaceItems(w.id, order.map((x) => x.uri), (d, tot) => status.progress('saving', d, tot));
            });
            status.clear();
            renderResult(result, status, { ...result.lastOptions, tracks: order, notes: [] });
          }, 'reshuffle');
        }
      });
    });
  }
  return h('section', { class: 'panel', id: 'panel-forgotten', hidden: true },
    backBar(), h('h2', { class: 'tool-title' }, t('forgottenTitle')), status.el, form, result);
}


// ---------- Tu resumen ----------

const SUMMARY_RANGES = [['short_term', 'range_short'], ['medium_term', 'range_medium'], ['long_term', 'range_long']];

/**
 * Tu top en una imagen (v1.6): un solo bloque de controles (periodo y formato), la vista previa y «Compartir imagen»
 * justo debajo (en el móvil, fijo encima de las pestañas). La tarjeta y lo que se comparte son siempre
 * del periodo elegido: al cambiarlo, si ese periodo ya se dibujó en esta visita se enseña sin pedir nada; si no,
 * Compartir y Crear playlist se desactivan y sale «Actualizar resumen» (leerlo son peticiones: nunca automático).
 */
function summaryPanel() {
  const status = createStatus();
  // Chips cortos en una línea («4 semanas · 6 meses · Siempre»); el lector oye el nombre completo.
  const range = segmented('summary-range', t('summaryRange'), SUMMARY_RANGES.map(([k, label]) => [k, t(label.replace('range_', 'rangeChip_')), t(label)]), () => syncRange());
  const out = h('div', { class: 'summary-out', id: 'summary-out', hidden: true });
  const empty = h('div', { class: 'empty', id: 'summary-empty', hidden: true, role: 'status' });
  const go = h('button', { class: 'btn primary big', type: 'button', id: 'summary-go', onclick: () => run() }, t('summaryBtn'));
  const stale = h('p', { class: 'summary-stale', id: 'summary-stale', role: 'status', hidden: true });
  const result = h('div', { class: 'result', hidden: true });
  // El formato entra en el bloque de controles en cuanto hay una tarjeta dibujada.
  const formatBox = h('div', { class: 'summary-format', id: 'summary-format-box', hidden: true });
  /** Lo dibujado en esta visita, por periodo (imágenes en memoria; nada se guarda). */
  const drawn = new Map();
  let shownRange = null;
  let format = 'story';
  const rangeLabel = (r) => t(SUMMARY_RANGES.find(([k]) => k === r)[1]);

  /** El periodo elegido manda: se enseña el suyo, o se avisa de que la tarjeta es de otro y se ofrece actualizar. */
  function syncRange() {
    const r = range.value;
    if (drawn.has(r)) { show(r); return; }
    if (!shownRange) return;
    stale.textContent = t('summaryStale', { old: rangeLabel(shownRange), now: rangeLabel(r) });
    stale.hidden = false;
    out.classList.add('is-stale');
    out.querySelectorAll('#summary-share, #summary-playlist').forEach((b) => { b.disabled = true; });
    go.textContent = t('summaryUpdate');
    go.className = 'btn primary big';
    go.hidden = false;
  }

  function run() {
    task(status, async () => {
      empty.hidden = true;
      const r = range.value;
      status.say(t('summaryReading'));
      const artists = (await S.api.getTopArtists(r, 5)).slice(0, 5);
      const rawTop = await S.api.getTopTracks(r);
      const topTracks = normalizeEntries(rawTop.map((track) => ({ track }))).tracks;
      if (!artists.length && !topTracks.length) {
        status.clear();
        out.hidden = true;
        setKids(empty, emptyArt(), h('p', { class: 'empty-title' }, t('summaryEmptyTitle')), h('p', { class: 'muted' }, t('summaryEmpty')));
        empty.hidden = false;
        return;
      }
      const data = {
        title: t('summaryCardTitle'), range: rangeLabel(r),
        artistsLabel: t('summaryArtists'), tracksLabel: t('summaryTracks'),
        artists: artists.map((a) => ({ name: a.name ?? '', image: pickImage(a.images) })),
        tracks: rawTop.filter((x) => x?.uri).slice(0, 5).map((x) => ({ name: x.name ?? '', sub: (x.artists ?? []).map((a) => a.name).join(', '), image: pickImage(x.album?.images) })),
        footer: `${APP_NAME} · ${new Date().toLocaleDateString(getLang(), { dateStyle: 'medium' })}`,
      };
      status.say(t('summaryDrawing'));
      const [story, square] = await Promise.all([renderSummary(data, 'story'), renderSummary(data, 'square')])
        .catch((e) => { throw e?.message === 'spotifyLogo' ? new UserError(t('summaryNoLogo'), 'summaryNoLogo') : e; });
      status.clear();
      const old = drawn.get(r);
      if (old) Object.values(old.urls).forEach((u) => URL.revokeObjectURL(u));
      drawn.set(r, {
        artists, topTracks, missingImages: story.missingImages, stamp: new Date().toISOString().slice(0, 10),
        blobs: { story: story.blob, square: square.blob },
        urls: { story: URL.createObjectURL(story.blob), square: URL.createObjectURL(square.blob) },
      });
      rememberRecent('summary');
      // Solo si sigue elegido el mismo periodo (se puede cambiar mientras se lee): si no, queda guardado para luego.
      if (range.value === r) {
        show(r);
        focusHeading(out.querySelector('#summary-heading'), { scroll: true });
        announce(t('summaryAnnounce', { range: rangeLabel(r) }));
      } else {
        syncRange();
      }
    });
  }

  /** Pinta la tarjeta de `r` (ya dibujada) con Compartir al lado y las listas plegadas. */
  function show(r) {
    const d = drawn.get(r);
    shownRange = r;
    stale.hidden = true;
    out.classList.remove('is-stale');
    go.hidden = true;
    const preview = h('img', { class: 'summary-preview', id: 'summary-preview', src: d.urls[format], alt: t('summaryAlt', { range: rangeLabel(r) }),
      width: format === 'square' ? '340' : '270', height: format === 'square' ? '340' : '480' });
    const files = {
      story: () => saveFile(d.blobs.story, `shuffl-resumen-${d.stamp}.png`, status),
      square: () => saveFile(d.blobs.square, `shuffl-resumen-cuadrado-${d.stamp}.png`, status),
    };
    const formatSel = segmented('summary-format', t('summaryFormat'), [['story', t('summaryStory'), t('summaryStoryFull')], ['square', t('summarySquare'), t('summarySquareFull')]], (v) => {
      format = v;
      preview.src = d.urls[v];
      preview.setAttribute('width', v === 'square' ? '340' : '270');
      preview.setAttribute('height', v === 'square' ? '340' : '480');
    });
    formatSel.set(format);
    setKids(formatBox, h('p', { class: 'field-label' }, t('summaryFormat')), formatSel.el);
    formatBox.hidden = false;
    result.hidden = true;
    // Vista previa y, justo debajo, «Compartir imagen» (en el móvil va fijo encima de las pestañas: se ve sin recorrer
    // la imagen). El título de la tarjeta (para el lector y el foco) no se repite a la vista: el periodo ya está en el
    // chip y en la imagen.
    const shareBar = h('div', { class: 'summary-share', id: 'summary-share-box' },
      h('button', { class: 'btn primary big', type: 'button', id: 'summary-share', onclick: () => files[format]() }, icon(...ICONS.share), h('span', {}, t('summaryShare'))));
    // En el móvil la vista previa se limita a unos 360 px de alto (entera, más pequeña); «Ampliar» la abre a pantalla
    // completa. La otra salida, «Crear playlist con mi top», va justo después de Compartir y con su mismo ancho.
    const zoom = h('button', { class: 'btn small summary-zoom', type: 'button', id: 'summary-zoom', 'aria-haspopup': 'dialog', onclick: () => openZoom(preview, zoom) },
      icon(...ICONS.expand), h('span', {}, t('summaryZoom')));
    setKids(out,
      h('div', { class: 'summary-card' },
        h('h3', { class: 'visually-hidden summary-heading', id: 'summary-heading', tabindex: '-1' }, t('summaryReady', { range: rangeLabel(r) })),
        d.missingImages ? h('p', { class: 'note' }, t('summaryNoImages')) : null,
        h('div', { class: 'summary-frame' }, preview, zoom)),
      shareBar,
      h('div', { class: 'summary-actions' },
        d.topTracks.length ? h('button', { class: 'btn summary-make', type: 'button', id: 'summary-playlist', onclick: () => makeTopPlaylist(r) }, icon(...ICONS.plus), h('span', {}, t('summaryMakePlaylist'))) : null,
        // Lo mismo que la tarjeta, en texto: plegado.
        h('details', { class: 'more', id: 'summary-lists' }, h('summary', {}, h('span', { class: 'sum-text' }, t('summaryLists'))),
          h('h2', {}, t('summaryArtists')), h('ol', { class: 'tracks summary-list', id: 'summary-artists' }, d.artists.map((a, i) => trackRow({ name: a.name ?? '', sub: '', thumb: pickThumb(a.images) }, i))),
          h('h2', {}, t('summaryTracks')), h('ol', { class: 'tracks summary-list', id: 'summary-tracks' }, d.topTracks.slice(0, 5).map((tr, i) => trackRow(tr, i)))),
        spotifyAttribution(),
        result));
    dockCta(shareBar);
    out.hidden = false;
  }

  /** La tarjeta a pantalla completa, en un <dialog> modal: Esc, «Cerrar» o tocar fuera la cierran y el foco vuelve a «Ampliar». */
  function openZoom(preview, opener) {
    document.getElementById('summary-zoom-dialog')?.remove();
    const close = () => dialog.close();
    const dialog = h('dialog', { class: 'zoom-dialog', id: 'summary-zoom-dialog', 'aria-label': preview.alt },
      h('button', { class: 'btn small zoom-close', type: 'button', id: 'summary-zoom-close', onclick: close }, t('close')),
      h('img', { class: 'zoom-img', src: preview.src, alt: preview.alt }));
    dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
    dialog.addEventListener('close', () => { dialog.remove(); if (opener.isConnected) opener.focus(); });
    document.body.append(dialog);
    dialog.showModal();
  }

  function makeTopPlaylist(r) {
    const d = drawn.get(r);
    if (!d || r !== range.value) return;
    task(status, async () => {
      const order = shuffle(uniqueByUri(d.topTracks));
      const name = generatedName({ mixName: t('topName') }, nameLabels());
      const description = genDescription('topDesc', { range: rangeLabel(r) });
      await commitApp({ key: 'top', category: 'snap', name, description, uris: order.map((x) => x.uri) }, status, async (w) => {
        const notes = [...w.notes, ...await uploadCover(w.id, t('topName'))];
        status.clear();
        renderResult(result, status, { name, notes, tracks: order, playlistId: w.id, editable: true, scrollTop: false });
      });
    });
  }

  return h('section', { class: 'panel', id: 'panel-summary', hidden: true },
    backBar(), h('h2', { class: 'tool-title' }, t('summaryTitle')), h('p', { class: 'lead' }, t('summaryLead')),
    h('div', { class: 'summary-controls', role: 'group', 'aria-label': t('summaryControls') },
      h('p', { class: 'field-label' }, t('summaryRange')), range.el, formatBox, stale, go, status.el, empty),
    out);
}

const pickImage = (images) => {
  const list = Array.isArray(images) ? images.filter((i) => isImageUrl(i?.url)) : [];
  return (list.find((i) => (i.width ?? 0) >= 160 && (i.width ?? 0) <= 640) ?? list[0])?.url ?? '';
};

// ---------- Pestañas: Inicio · Shuffle · Descubrir · Más ----------

const TABS = [['home', 'tabHome'], ['shuffle', 'tabShuffle'], ['discover', 'tabDiscover'], ['more', 'tabMore']];
const TAB_ORDER = TABS.map(([key]) => key);
const TAB_LABEL = Object.fromEntries(TABS);
/** De qué pestaña cuelga cada pantalla (para marcarla y para «‹ Volver»). */
const PARENT = {
  roulette: 'shuffle',
  new: 'discover', explore: 'discover', forgotten: 'discover', summary: 'discover',
  sort: 'more', dups: 'more', backup: 'more', snap: 'more', orphans: 'more', split: 'more', proof: 'more', pin: 'more', settings: 'more', diag: 'more',
};
const PANEL_LABEL = {
  new: 'newTitle', explore: 'exploreTitle', forgotten: 'forgottenTitle', summary: 'summaryTitle',
  sort: 'tabSort', dups: 'tabDups', backup: 'tabBackup', snap: 'snapTitle', orphans: 'orphansTitle', split: 'splitTitle',
  roulette: 'rouletteTitle', proof: 'proofTitle', diag: 'diagTitle2',
};
const PANEL_ICON = {
  // Un concepto, un icono (ronda 6): el compás es solo la pestaña Descubrir; el reloj, solo «por tiempo»; el trofeo, tu
  // top en playlist; la imagen, tu top en una imagen; el calendario, lo de hace años.
  new: 'spark', explore: 'album', forgotten: 'calendar', summary: 'image',
  sort: 'sort', dups: 'dups', backup: 'backup', snap: 'trophy', orphans: 'orphans', split: 'split',
  roulette: 'roulette', proof: 'proof', pin: 'pin', settings: 'settings', diag: 'diag',
};
const tabOf = (key) => PARENT[key] ?? key;

/**
 * Entrada a una pantalla. `extra`: «feature» (la destacada, una por pantalla), «tile» (baldosa de una rejilla), «tile
 * wide» (baldosa a lo ancho), «promo» (fila destacada) o «list-row» (fila de lista sin tarjeta). Solo las filas llevan
 * flecha: en una baldosa entera sobra (toda ella se pulsa).
 */
const navCard = (key, title, sub, extra = '', { id = `card-${key}`, iconKey = PANEL_ICON[key] ?? key, onclick = () => S.show(key) } = {}) => h('button', { class: `card ${extra}`.trim(), type: 'button', id, onclick },
  h('span', { class: 'card-icon' }, icon(...ICONS[iconKey])),
  h('span', { class: 'card-text' }, h('span', { class: 'card-title' }, title), sub ? h('span', { class: 'card-sub' }, sub) : null),
  /list-row|promo/.test(extra) ? h('span', { class: 'card-chevron', 'aria-hidden': 'true' }, icon(...ICONS.chevron)) : null);

function discoverPanel() {
  return h('section', { class: 'panel', id: 'panel-discover', hidden: true },
    h('h2', { class: 'tool-title' }, t('tabDiscover')),
    h('p', { class: 'lead' }, t('discoverLead')),
    // En escritorio, los dos grupos lado a lado: llenan el ancho de la página como Inicio y Más.
    h('div', { class: 'card-groups' },
      // Novedades, la entrada destacada; «Más de tus álbumes», una baldosa a lo ancho; «Tu música», dos baldosas.
      h('div', { class: 'card-group' },
        h('h2', {}, t('discoverNew')),
        h('div', { class: 'cards tiles' },
          navCard('new', t('newTitle'), t('cardNewSub'), 'feature'),
          navCard('explore', t('exploreTitle'), t('cardExploreSub'), 'tile wide'))),
      h('div', { class: 'card-group' },
        h('h2', {}, t('discoverYours')),
        h('div', { class: 'cards tiles' },
          navCard('forgotten', t('forgottenTitle'), t('cardForgottenSub'), 'tile'),
          navCard('summary', t('summaryTitle'), t('cardSummarySub'), 'tile')))),
    h('p', { class: 'muted small discover-note' }, t('discoverNote')));
}

/** Miniatura decorativa de la prueba: diez barras casi iguales, como las de Shuffl en «¿Es aleatorio de verdad?». */
function proofMini() {
  const heights = [92, 100, 96, 88, 98, 94, 100, 90, 97, 95];
  return h('span', { class: 'proof-mini', 'aria-hidden': 'true' }, heights.map((v) => h('span', { style: `--v:${v}%` })));
}

/**
 * Más (ronda 5): quien entra suele buscar una herramienta. Primero las herramientas para tus playlists (baldosas en
 * rejilla); después «Sobre Shuffl», con la prueba de que es aleatorio de verdad en una fila destacada y compacta (su
 * minigráfico hace de icono), y al final la cuenta y la app, como lista.
 */
function morePanel() {
  const proof = navCard('proof', t('proofTitle'), t('cardProofSub'), 'promo');
  proof.firstElementChild.replaceWith(proofMini());
  return h('section', { class: 'panel', id: 'panel-more', hidden: true },
    h('h2', { class: 'tool-title' }, t('tabMore')),
    h('h2', {}, t('moreTools')),
    h('div', { class: 'cards tiles' },
      navCard('sort', t('tabSort'), t('cardSortSub'), 'tile'),
      navCard('dups', t('tabDups'), t('cardDupsSub'), 'tile'),
      navCard('split', t('splitTitle'), t('cardSplitSub'), 'tile'),
      navCard('snap', t('snapTitle'), t('cardSnapSub'), 'tile'),
      navCard('orphans', t('orphansTitle'), t('cardOrphansSub'), 'tile'),
      navCard('backup', t('tabBackup'), t('cardBackupSub'), 'tile')),
    h('h2', {}, t('moreWhy')),
    h('div', { class: 'cards' }, proof),
    h('h2', {}, t('moreAccount')),
    h('div', { class: 'cards rows' },
      navCard('pin', t('pinTitle'), t('cardPinSub'), 'list-row'),
      // Deshacer, a la vista (ronda 6): abre Ajustes en su apartado, con el foco en él.
      navCard('undo', t('undo'), t('cardUndoSub'), 'list-row', { iconKey: 'undo', onclick: () => {
        S.show('settings');
        const title = document.getElementById('settings-undo');
        title?.focus({ preventScroll: true });
        title?.scrollIntoView({ block: 'start' });
      } }),
      navCard('settings', t('settings'), t('cardSettingsSub'), 'list-row'),
      navCard('diag', t('diagTitle2'), t('cardDiagSub'), 'list-row')));
}

/** «hoy, 18:30», «ayer, 09:10» o «12 nov, 18:30». */
function whenLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString(getLang(), { hour: '2-digit', minute: '2-digit' });
  const day = new Date(); day.setHours(0, 0, 0, 0);
  const diff = Math.round((day - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (diff === 0) return t('whenToday', { time });
  if (diff === 1) return t('whenYesterday', { time });
  return `${d.toLocaleDateString(getLang(), { day: 'numeric', month: 'short' })}, ${time}`;
}

/** Carátula del último origen: la de su primera playlist (♥ para Tus me gusta). Siempre entera, sin nada encima. */
function lastCover(mix) {
  const first = mix.library ? null : S.playlists.find((p) => p.id === mix.ids[0]);
  if (first?.isLiked) return h('span', { class: 'again-cover liked', 'aria-hidden': 'true' }, '♥');
  if (isImageUrl(first?.image)) return h('img', { class: 'again-cover', src: first.image, alt: '', width: '72', height: '72' });
  return h('span', { class: 'again-cover', 'aria-hidden': 'true' }, icon(...ICONS.layers));
}

function homePanel() {
  const slot = h('div', { class: 'home' });
  // Saludo según la hora, como título de la pantalla (en caja de frase).
  const hello = h('h2', { class: 'tool-title home-hello' });
  const panel = h('section', { class: 'panel', id: 'panel-home', hidden: true }, hello, slot);
  /**
   * Mezcla guardada (v1.6): toda la fila baraja (con el botón redondo de barajar a la vista) y lo demás (atajo de Siri,
   * editar, borrar) va en «⋯», un popover con sus botones que se cierra con Esc o tocando fuera.
   */
  const mixRow = (mix) => {
    const menuId = `mix-menu-${mix.id}`;
    const menu = h('div', { class: 'mix-menu', id: menuId, popover: 'auto' });
    const item = (cls, key, iconKey, label, run, extra = {}) => h('button', { class: `mix-menu-item ${cls}`.trim(), type: 'button', 'aria-label': t(key, { name: mix.name }), ...extra,
      onclick: () => { menu.hidePopover?.(); run(); } }, icon(...ICONS[iconKey]), h('span', {}, label));
    setKids(menu,
      // En la demo el atajo apuntaría a una mezcla que solo existe en esta pestaña.
      S.demo ? null : item('', 'shortcutBtn', 'mic', t('menuShortcut'), () => showShortcutSheet(mix), { 'data-shortcut': mix.id }),
      item('mix-edit', 'editMix', 'edit', t('menuEdit'), () => S.editMix(mix)),
      h('hr'),
      item('mix-delete', 'deleteMix', 'trash', t('menuDelete'), () => {
        if (!confirm(t('confirmDeleteMix', { name: mix.name }))) return;
        setMixes(removeMix(getMixes(), mix.id));
        panel.refresh();
      }));
    // El icono dice el tipo de mezcla (por tiempo: el del ejemplo o el reloj; varias playlists: capas); el botón redondo,
    // la acción (barajar).
    const kind = mix.kind === 'time' ? (presetByKey(mix.preset)?.key ?? 'clock') : 'layers';
    return h('div', { class: 'mix-row' },
      h('button', { class: 'card mix-main', type: 'button', 'data-mix': mix.id, onclick: () => S.runMix(mix, mixOrigin(mix)) },
        h('span', { class: 'card-icon' }, icon(...ICONS[kind])),
        h('span', { class: 'mix-text' }, h('span', { class: 'visually-hidden' }, `${t('mixPlay')}: `),
          h('span', { class: 'card-title' }, mix.name), h('span', { class: 'card-sub' }, mixSummary(mix))),
        h('span', { class: 'mix-play', 'aria-hidden': 'true' }, icon(...ICONS.shuffle))),
      h('button', { class: 'icon-btn mix-more', type: 'button', popovertarget: menuId, 'aria-label': t('mixMore', { name: mix.name }) }, icon(...ICONS.dots)),
      menu);
  };
  panel.refresh = () => {
    const hour = new Date().getHours();
    hello.textContent = t(hour >= 6 && hour < 13 ? 'helloMorning' : hour >= 6 && hour < 21 ? 'helloAfternoon' : 'helloEvening');
    const raw = getItem(KEYS.lastMix);
    const mix = raw && sanitizeMix({ ...raw, id: 'last', name: 'last' });
    const mixes = getMixes();
    const saved = raw?.mixId && mixes.find((m) => m.id === raw.mixId);
    const origin = saved ? mixOrigin(saved) : null;
    /** Agitar: siempre pide confirmación, porque crea una playlist nueva y quita la anterior de Shuffl. */
    S.shakeShuffle = mix ? () => {
      if (!confirm(t('shakeConfirm', { name: saved?.name ?? mixLabel(mix) }))) return;
      navigator.vibrate?.(40);
      S.runMix(mix, origin, { modeOverride: 'reuse' });
    } : null;
    const touch = matchMedia('(pointer: coarse)').matches && typeof DeviceMotionEvent !== 'undefined';
    const shakeHint = !mix || !touch || !shakeEnabled() ? null
      : motionNeedsPermission() && !SHAKE.granted
        ? h('button', { class: 'btn small', type: 'button', id: 'shake-enable', onclick: async () => { if (await requestMotion()) panel.refresh(); } }, icon(...ICONS.shake), h('span', {}, t('shakeEnable')))
        : h('p', { class: 'muted small shake-hint', id: 'shake-hint' }, icon(...ICONS.shake), h('span', {}, t('shakeHint')));
    const recent = recentPanels();
    const when = raw?.at ? whenLabel(raw.at) : '';
    const cover = mix ? lastCover(mix) : null;
    const top = mix
      ? h('article', { class: 'again', id: 'again-card' },
        h('div', { class: 'again-head' }, cover,
          h('div', { class: 'again-text' },
            h('p', { class: 'again-kicker' }, t('againKicker')),
            h('h2', { class: 'again-name', id: 'again-name' }, saved?.name ?? mixLabel(mix)),
            when ? h('p', { class: 'again-when' }, t('againWhen', { when })) : null)),
        h('div', { class: 'again-actions' },
          h('button', { class: 'btn primary again-go', type: 'button', id: 'card-last-mix', onclick: () => S.runMix(mix, origin) }, icon(...ICONS.shuffle), h('span', {}, t('againBtn'))),
          h('button', { class: 'btn ghost', type: 'button', id: 'hero-other', onclick: () => S.show('shuffle') }, t('heroOther'))),
        // La carátula es de Spotify: su atribución, enlazada a la playlist (en la demo se oculta).
        cover.tagName === 'IMG' ? spotifyAttribution(spotifyUrl(mix.ids[0])) : null)
      : h('article', { class: 'again welcome', id: 'welcome-card' },
        h('h2', { class: 'again-name' }, t('welcomeTitle')),
        h('p', { class: 'muted' }, t('welcomeText')),
        h('button', { class: 'btn primary again-go', type: 'button', id: 'hero-start', onclick: () => S.show('shuffle') }, t('startBtn')));
    setKids(slot,
      h('div', { class: 'home-main' },
        top,
        shakeHint,
        quickMini,
        recent.length ? h('h2', {}, t('recentTitle')) : null,
        recent.length ? h('div', { class: 'chips' }, recent.map((key) => h('button', { class: 'chip', type: 'button', 'data-recent': key, onclick: () => S.show(key) },
          icon(...ICONS[PANEL_ICON[key]]), h('span', {}, t(PANEL_LABEL[key]))))) : null),
      h('div', { class: 'home-side' },
        h('h2', {}, t('savedMixes')),
        mixes.length ? mixes.map(mixRow) : h('p', { class: 'muted', id: 'mixes-empty' }, t('mixesEmpty'))),
      quick);
  };
  /**
   * Atajos (solo en escritorio, donde Inicio dejaba media pantalla vacía): las mismas baldosas de Descubrir y Más para
   * barajar por tiempo y llegar a lo que no está en la pestaña. No hay funciones nuevas: abren las pantallas de siempre.
   */
  const timeMode = () => {
    S.show('shuffle');
    const radio = document.getElementById('sh-kind-time');
    if (radio && !radio.checked) radio.click();
  };
  const quick = h('section', { class: 'home-quick', 'aria-labelledby': 'home-quick-title' },
    h('h2', { id: 'home-quick-title' }, t('homeQuick')),
    h('div', { class: 'cards tiles' },
      navCard('time', t('quickTime'), t('quickTimeSub'), 'tile', { id: 'quick-time', iconKey: 'clock', onclick: timeMode }),
      navCard('new', t('newTitle'), t('cardNewSub'), 'tile', { id: 'quick-new' }),
      navCard('summary', t('summaryTitle'), t('cardSummarySub'), 'tile', { id: 'quick-summary' }),
      navCard('proof', t('proofTitle'), t('cardProofSub'), 'tile', { id: 'quick-proof' })));
  /**
   * En el móvil, dos de esos atajos en una fila compacta, bajo la última baraja y antes de las mezclas (las mismas
   * baldosas, sin la explicación). En escritorio se ven los cuatro de arriba y esta fila no sale.
   */
  const quickMini = h('div', { class: 'cards tiles home-quick-mini', role: 'group', 'aria-label': t('homeQuick') },
    navCard('time', t('quickTimeShort'), '', 'tile mini', { id: 'quick-time-mini', iconKey: 'clock', onclick: timeMode }),
    navCard('proof', t('quickProofShort'), '', 'tile mini', { id: 'quick-proof-mini' }));
  return panel;
}

const mixLabel = (mix) => {
  const src = mixSources(mix, t('libraryName'));
  if (mix.kind !== 'time') return src;
  const p = presetByKey(mix.preset);
  return `${p ? `${t(`preset_${p.key}`)} ` : ''}${t('minutesShort', { n: mix.minutes })} · ${src}`;
};

function mountApp() {
  S.pickers = [];
  BACK_BARS.clear();
  DOCK_BARS.clear();
  const panels = {
    home: homePanel(), shuffle: shufflePanel(), discover: discoverPanel(), more: morePanel(),
    new: discoverGenPanel('new'), explore: discoverGenPanel('explore'), forgotten: forgottenPanel(), summary: summaryPanel(),
    sort: sortPanel(), dups: dupsPanel(), backup: backupPanel(),
    snap: snapPanel(), orphans: orphansPanel(), split: splitPanel(), pin: pinPanel(), settings: settingsPanel(),
    roulette: roulettePanel(), proof: proofPanel(), diag: diagPanel(),
  };
  const tabBtns = {};
  let prev = null;
  S.backTarget = () => (prev && prev !== S.tab ? prev : tabOf(S.tab));
  S.back = () => show(S.backTarget());
  /**
   * Cambio de pantalla inmediato: sin View Transitions (en iOS, y más en la app instalada, hacían que la pantalla
   * «vibrara» casi un segundo) ni desplazamientos; solo un fundido de 120 ms. Cada pantalla recuerda su scroll.
   */
  const show = (key) => {
    const changed = S.tab !== key;
    if (changed) {
      closeFlash();
      S.scroll[S.tab] = window.scrollY;
      // «Volver» lleva a la pantalla anterior si es de la misma pestaña (Inicio → Ordenar → Volver vuelve a Inicio).
      prev = PARENT[key] ? S.tab : null;
    }
    S.tab = key;
    for (const [k, p] of Object.entries(panels)) {
      const on = k === key;
      if (p.hidden === on) p.hidden = !on;
    }
    for (const [k, b] of Object.entries(tabBtns)) b.setAttribute('aria-current', k === tabOf(key) ? 'page' : 'false');
    for (const b of BACK_BARS) b.sync();
    panels[key].refresh?.();
    if (changed) panels[key].querySelector('.result:not([hidden])')?.tint?.();
    if (changed) {
      window.scrollTo(0, S.scroll[key] ?? 0);
      if (!prefersReducedMotion()) {
        panels[key].classList.remove('fade');
        void panels[key].offsetWidth;
        panels[key].classList.add('fade');
      }
    }
  };
  S.show = show;
  const nav = h('nav', { class: 'tabs', 'aria-label': t('sections') }, TABS.map(([label_key, label]) => {
    const b = h('button', { type: 'button', id: `tab-${label_key}`, onclick: () => show(label_key) }, icon(...ICONS[label_key]), h('span', {}, t(label)));
    tabBtns[label_key] = b;
    return b;
  }));
  setKids(root,
    // La navegación va en la cabecera: en el móvil se fija abajo y en escritorio queda en línea con la marca.
    h('header', { class: S.demo ? 'top has-demo' : 'top' }, h('h1', {}, h('img', { src: 'icons/icon.svg', alt: '', width: '32', height: '32' }), APP_NAME),
      S.demo ? h('span', { class: 'demo-tag', id: 'demo-tag' }, t('demoTag')) : null,
      nav,
      S.demo ? [
        h('button', { class: 'btn small', type: 'button', id: 'demo-connect', onclick: exitDemo }, t('demoConnect')),
        h('p', { class: 'demo-strip', id: 'demo-bar', role: 'status' }, t('demoBar')),
      ] : null),
    h('main', {}, Object.values(panels)));
  if (S.demo) bindDemoStrip(root.querySelector('.top'));
  S.tab = S.tab in panels ? S.tab : 'home';
  const first = S.tab;
  S.tab = null;
  show(first);
  // Aviso de un solo uso, solo en Inicio: al pulsar «Entendido» no vuelve a salir.
  showNotice('logo-notice', t('logoNotice'), KEYS.logoNotice);
  syncShake();
  // Chrome también expone requestPermission y lo concede sin preguntar; iOS lo rechaza sin un toque y entonces sale el botón.
  if (shakeEnabled() && motionNeedsPermission() && !SHAKE.granted && !SHAKE.tried) {
    SHAKE.tried = true;
    requestMotion().then((ok) => { if (ok && S.tab === 'home') panels.home.refresh(); });
  }
  S.playlists = S.playlists.length ? S.playlists : [likedEntry()];
  S.pickers.forEach((p) => p.update());
}


/**
 * Modo demo en el móvil: la franja «Modo demo · …» va bajo la cabecera y se recoge al bajar (vuelve al subir o arriba
 * del todo); mientras está recogida, la cabecera lleva la etiqueta «Demo». El aviso nunca desaparece del todo. Solo se
 * mueve con transform (nada salta) y su altura real se reserva arriba con --strip-h.
 */
let stripScroll = null;
function bindDemoStrip(top) {
  const strip = top?.querySelector('.demo-strip');
  const tag = top?.querySelector('.demo-tag');
  const brand = top?.querySelector('h1');
  const connect = top?.querySelector('#demo-connect');
  if (!strip || !tag || !brand) return;
  if (stripScroll) removeEventListener('scroll', stripScroll);
  // La etiqueta va junto a la marca, fuera del flujo: solo se recoge la franja si cabe sin tocar el botón.
  let fits = false;
  const measure = () => {
    document.documentElement.style.setProperty('--strip-h', `${Math.ceil(strip.getBoundingClientRect().height)}px`);
    const b = brand.getBoundingClientRect();
    const x = b.right - top.getBoundingClientRect().left + 8;
    top.style.setProperty('--tag-x', `${Math.round(x)}px`);
    top.style.setProperty('--tag-y', `${Math.round(b.top - top.getBoundingClientRect().top + b.height / 2)}px`);
    const end = connect && Math.abs(connect.getBoundingClientRect().top - b.top) < b.height ? connect.getBoundingClientRect().left : top.getBoundingClientRect().right;
    fits = b.right + 8 + tag.getBoundingClientRect().width + 8 <= end;
    if (!fits) top.classList.remove('strip-off');
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(measure).observe(top);
  measure();
  let lastY = scrollY;
  stripScroll = () => {
    const y = scrollY;
    if (y < 48 || !fits) { top.classList.remove('strip-off'); lastY = y; return; }
    if (Math.abs(y - lastY) < 8) return;
    top.classList.toggle('strip-off', y > lastY);
    lastY = y;
  };
  addEventListener('scroll', stripScroll, { passive: true });
}

// ---------- Pantalla inicial ----------

const REDIRECT_PROBLEMS = new Set(['redirectUri', 'redirectStalled']);
const isRedirectProblem = (e) => e instanceof auth.AuthError && REDIRECT_PROBLEMS.has(e.code);

/** Spotify no aceptó la Redirect URI (v1.4.1, mudanza a /shuffl/): la URI de esta dirección y cómo añadirla. */
function redirectHelp(problem) {
  if (!isRedirectProblem(problem)) return null;
  return h('section', { class: 'card redirect-help', id: 'redirect-help', role: 'alert' },
    h('p', {}, h('strong', {}, t(`authErr_${problem.code}`))),
    h('p', {}, t('redirectHelpLead')),
    copyBox(auth.redirectUri(), t('redirectUri'), 'redirect-help-uri'),
    h('ol', { class: 'redirect-steps' }, ['redirectHelp1', 'redirectHelp2', 'redirectHelp3', 'redirectHelp4'].map((k) => h('li', {}, t(k)))),
    h('a', { class: 'btn', href: 'https://developer.spotify.com/dashboard', target: '_blank', rel: 'noopener noreferrer' }, t('openDashboard')));
}

/** Abierta desde la pantalla de inicio (app instalada) y no en una pestaña del navegador. */
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** El dispositivo, para poner primero sus instrucciones de instalación. */
const deviceKind = () => (/iPhone|iPad|iPod/.test(navigator.userAgent) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'desktop');

const SETUP_STEPS = ['setupInstall', 'setupCreate', 'setupConnect'];

/**
 * Pantalla sin sesión (v1.6): arriba la elección entre probar la demo y configurar con tu Spotify, con el requisito de
 * Premium y el límite de personas en una línea. Configurar abre un asistente de un paso a la vista con su progreso,
 * Atrás/Siguiente y el Client ID con «Conectar» al lado. Los pasos son los de la guía (guia/, guide/) y el README, en el
 * mismo orden: primero instalar, porque en iPhone Safari y la app instalada guardan los datos por separado.
 * El paso en curso se recuerda (al volver de Spotify for Developers la app puede recargarse).
 */
function renderSetup(problem) {
  S.playlists = [];
  S.loaded = false;
  const installed = isStandalone();
  const saved = getItem(KEYS.setupStep);
  // Con un Client ID guardado (cerraste sesión, o volviste de Spotify con un error) se va directo a conectar.
  const known = !!auth.getClientId() || !!problem;
  let step = known ? 2 : Number.isInteger(saved) && saved >= 0 && saved < SETUP_STEPS.length ? saved : null;
  // Pasos pasados con Siguiente. Si saltas a uno posterior («Ya tengo mi Client ID»), los de antes quedan como
  // opcionales, no como hechos. Al volver a un paso guardado, se dan por pasados los anteriores. Instalar solo está
  // hecho en la app instalada: pasarlo desde el navegador es omitirlo (ronda 6).
  const done = new Set(known || step === null ? [] : Array.from({ length: step }, (_, i) => i));

  const idIn = h('input', { type: 'text', id: 'client-id', class: 'text mono', value: auth.getClientId(), placeholder: t('clientIdPlaceholder'), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-describedby': 'client-id-hint' });
  const shown = problem && !isRedirectProblem(problem);
  const err = h('p', { class: 'error', role: 'alert', id: 'setup-error', hidden: !shown }, shown ? errorMessage(problem) : '');
  const connect = h('button', { class: 'btn primary', type: 'button', id: 'connect', onclick: async () => {
    const id = idIn.value.trim();
    if (!/^[a-f0-9]{32}$/i.test(id)) { err.textContent = t('badClientId'); err.hidden = false; idIn.focus(); return; }
    auth.setClientId(id);
    try { await auth.startLogin(); } catch (e) { err.textContent = errorMessage(e); err.hidden = false; }
  } }, t('connect'));
  const langSel = h('select', { class: 'lang-pill', id: 'setup-lang', 'aria-label': t('language'), onchange: () => { setLang(langSel.value); renderSetup(problem); } },
    LANGS.map(([code, label]) => { const o = h('option', { value: code }, label); if (code === getLang()) o.selected = true; return o; }));

  // Paso 1: instalar. Las instrucciones de este dispositivo, primero. En el ordenador no hace falta: lo dice primero y
  // deja las del móvil plegadas. El aviso de no iniciar sesión en el navegador solo tiene sentido en iPhone (Safari y la
  // app instalada guardan los datos por separado).
  const device = deviceKind();
  const desktop = device === 'desktop';
  const howTo = [['ios', 'setupInstallIos'], ['android', 'setupInstallAndroid']]
    .sort(([a], [b]) => (b === device) - (a === device))
    .map(([kind, key]) => {
      // «iPhone: abre…» → «iPhone» en negrita y el resto normal; la píldora «Este dispositivo», encima, en su línea.
      const text = t(key);
      const cut = text.indexOf(': ');
      return h('li', { class: kind === device ? 'this-device' : null },
        kind === device ? h('span', { class: 'device-tag' }, t('setupThisDevice')) : null,
        cut > 0 ? [h('strong', {}, text.slice(0, cut)), text.slice(cut)] : text);
    });
  /**
   * Un campo del formulario de Spotify: su nombre tal cual sale en su web (en inglés) con una explicación breve al lado y,
   * debajo, lo que hay que poner; si es un texto, con su botón «Copiar».
   */
  const field = (name, gloss, value, { copy = false, note = null, extra = null } = {}) => {
    const val = h('span', { class: 'field-text', translate: copy ? 'no' : null }, value);
    const [btn, live] = copy ? copyButton(value, val, { class: 'btn small field-copy', 'aria-label': t('copyField', { name }) }) : [null, null];
    return h('div', { class: 'field' },
      h('dt', {}, h('span', { class: 'field-name', lang: 'en', translate: 'no' }, name), gloss ? h('span', { class: 'field-gloss' }, gloss) : null),
      h('dd', {}, extra ?? h('span', { class: 'field-value' }, val, btn, live), note ? h('span', { class: 'field-note' }, note) : null));
  };
  /** Bloque numerado dentro de un paso: un título corto («1 · Abre Spotify for Developers») y lo que hay que hacer. */
  const block = (n, title, ...kids) => h('li', { class: 'substep' }, h('h3', { class: 'substep-title' }, h('span', { class: 'substep-num', 'aria-hidden': 'true' }, String(n)), title), kids);
  const body = {
    setupInstall: [
      installed ? h('p', { class: 'setup-ok', id: 'setup-installed' }, t('setupInstallDone')) : null,
      desktop
        ? [h('p', { class: 'setup-device', id: 'setup-desktop' }, t('setupInstallDesktop')),
          // En el ordenador este paso no tiene nada que hacer: enseña lo que viene, para que no parezca vacío.
          h('div', { class: 'setup-plan', id: 'setup-plan' },
            h('h3', { class: 'setup-plan-title' }, t('setupDesktopPlan')),
            h('ol', { class: 'setup-plan-list', start: '2' }, h('li', {}, t('setupDesktopPlan2')), h('li', {}, t('setupDesktopPlan3'))),
            h('p', { class: 'muted small setup-plan-time' }, t('setupDesktopTime'))),
          h('details', { class: 'more', id: 'setup-other-devices' }, h('summary', {}, h('span', { class: 'sum-text' }, t('setupOtherDevices'))),
            h('ul', { class: 'setup-list' }, howTo))]
        : h('ul', { class: 'setup-list' }, howTo),
      device === 'ios' && !installed ? h('p', { class: 'setup-warn', id: 'setup-warn' }, t('setupInstallWarn')) : null,
    ],
    setupCreate: [
      // Los requisitos, donde se crea la app: la cuenta que la crea tiene que ser Premium y sirve para 5 personas.
      h('p', { class: 'setup-req', id: 'setup-req' }, h('strong', {}, t('setupReqLabel')), ' ', t('premiumNote')),
      // Tres bloques breves: abrir Spotify for Developers, rellenar el formulario (campo → valor) y copiar el Client ID.
      h('ol', { class: 'substeps' },
        block(1, t('setupBlockOpen'),
          h('p', {}, t('setupCreate1')),
          h('a', { class: 'btn', href: 'https://developer.spotify.com/dashboard', target: '_blank', rel: 'noopener noreferrer', id: 'open-dashboard' }, t('openDashboard'))),
        // Lo que más se equivoca (la Redirect URI y «Web API»), a la vista; los valores libres (nombre, descripción y
        // web), plegados en «Ver todos los campos». Los nombres de campo, tal cual salen en Spotify.
        block(2, t('setupBlockForm'),
          h('p', {}, t('setupFormLeadKey')),
          h('div', { class: 'fields-wrap', id: 'setup-fields' },
            h('dl', { class: 'fields', 'aria-label': t('setupFieldsLabel') },
              field('Redirect URIs', t('fieldRedirectGloss'), null, { extra: copyBox(auth.redirectUri(), 'Redirect URIs', null, { field: true }), note: t('fieldRedirectNote') }),
              field('Which API/SDKs are you planning to use?', t('fieldApiGloss'), t('fieldApiValue')),
              field(t('fieldTermsName'), t('fieldTermsGloss'), t('fieldTermsValue'))),
            h('details', { class: 'more fields-more', id: 'setup-all-fields' },
              h('summary', {}, h('span', { class: 'sum-text' }, t('setupAllFields'))),
              h('dl', { class: 'fields' },
                field('App name', t('fieldNameGloss'), t('fieldNameValue'), { copy: true, note: t('fieldNameNote') }),
                field('App description', t('fieldDescGloss'), t('fieldDescValue'), { copy: true, note: t('fieldDescNote') }),
                field('Website', t('fieldWebsiteGloss'), t('fieldWebsiteValue')))))),
        block(3, t('setupBlockId'), h('p', {}, t('setupCreate3')))),
    ],
    setupConnect: [
      h('label', { class: 'field-label', for: 'client-id' }, t('clientId')),
      h('div', { class: 'connect-row' }, idIn, connect),
      h('p', { class: 'muted small', id: 'client-id-hint' }, t('clientIdHint')),
      err,
      h('p', { class: 'muted small', id: 'setup-others' }, t('setupOthers')),
    ],
  };

  const count = h('p', { class: 'wizard-count', id: 'setup-count', 'aria-live': 'polite' });
  const stepBtns = SETUP_STEPS.map((s, i) => h('button', { type: 'button', class: 'wizard-step', onclick: () => go(i) },
    h('span', { class: 'ws-num', 'aria-hidden': 'true' }, String(i + 1)),
    h('span', { class: 'ws-text' }, h('span', { class: 'ws-name' }, t(`${s}Short`)), h('span', { class: 'ws-state' }))));
  const stepItems = SETUP_STEPS.map((s, i) => h('li', { id: `setup-${s}` }, stepBtns[i]));
  const stepTitle = (s) => t(desktop ? { setupInstall: 'setupInstallDesktopTitle', setupCreate: 'setupCreateHere' }[s] ?? s : s);
  const titles = SETUP_STEPS.map((s) => h('h2', { class: 'step-title', tabindex: '-1' }, stepTitle(s)));
  const panels = SETUP_STEPS.map((s, i) => h('section', { class: 'step-panel', id: `setup-panel-${s}`, 'aria-labelledby': `setup-title-${i}` }, titles[i], body[s].filter(Boolean)));
  titles.forEach((el, i) => { el.id = `setup-title-${i}`; });
  const back = h('button', { class: 'btn', type: 'button', id: 'setup-back', onclick: () => (step === 0 ? choose() : go(step - 1)) }, t('setupBack'));
  const next = h('button', { class: 'btn primary', type: 'button', id: 'setup-next', onclick: () => { done.add(step); go(step + 1); } }, t('setupNext'));
  // En el móvil, Atrás y el avance van en una barra fija abajo (el sistema de --cta-h): «Ya tengo mi Client ID» queda
  // siempre a mano, aunque el paso 2 sea largo y vuelvas de Spotify a media página.
  const wizardNav = h('div', { class: 'wizard-nav', id: 'setup-nav', role: 'group', 'aria-label': t('setupNavLabel') }, back, next);
  dockCta(wizardNav);
  const wizard = h('section', { class: 'wizard', id: 'setup-wizard', 'aria-labelledby': 'setup-count' },
    count,
    h('ol', { class: 'wizard-steps', 'aria-label': t('setupProgress') }, stepItems),
    panels,
    wizardNav);

  // La primera vez (sin Client ID ni un paso empezado), la demo es la acción principal: se ve qué hace en segundos.
  // Si ya empezaste a configurar, Configurar pasa a principal.
  const demoFirst = !known && !Number.isInteger(saved);
  const start = h('button', { class: `btn big ${demoFirst ? 'strong' : 'primary'}`, type: 'button', id: 'setup-start', onclick: () => go(installed ? 1 : 0) }, t('setupStart'));
  const demoPath = h('div', { class: 'setup-path' }, h('a', { class: `btn big ${demoFirst ? 'primary' : 'strong'}`, href: '?demo=1', id: 'try-demo' }, t('tryDemo')), h('p', {}, t('tryDemoNote')));
  const startPath = h('div', { class: 'setup-path' }, start, h('p', {}, t('setupStartNote')));
  const chooser = h('section', { class: 'setup-choose', id: 'setup-choose', 'aria-label': t('setupChooseLabel') },
    h('div', { class: 'setup-paths' }, demoFirst ? [demoPath, startPath] : [startPath, demoPath]));
  const haveId = h('button', { class: 'btn ghost setup-link', type: 'button', id: 'setup-have-id', onclick: () => go(2) }, t('setupHaveId'));
  const preview = setupPreview();

  /** Paso 1 hecho solo en la app instalada (pasarlo desde el navegador es omitirlo); los demás, al pasarlos con Siguiente. */
  const isDone = (i) => (i === 0 ? installed : done.has(i));
  /** Estado de cada paso en el indicador. En el ordenador instalar es opcional: lo dice mientras no lo pases. */
  const stateOf = (i) => {
    if (isDone(i)) return 'setupStateDone';
    if (i === 0 && done.has(0)) return 'setupStateSkipped';
    if (i === step) return i === 0 && desktop ? 'setupStateSkip' : 'setupStateNow';
    if (i < step || (i === 0 && desktop)) return 'setupStateSkip';
    return 'setupStateTodo';
  };
  const headline = h('h2', { class: 'setup-headline' });
  const lead = h('p', { class: 'lead', id: 'setup-lead' }, t('setupLead'));
  function sync() {
    // En el asistente solo cuenta el paso: fuera el titular, la entrada y la muestra.
    for (const el of [chooser, haveId, preview, headline, lead]) el.hidden = step !== null;
    wizard.hidden = step === null;
    root.firstElementChild?.classList.toggle('in-wizard', step !== null);
    if (step === null) { syncDock(); return; }
    count.textContent = t('setupCount', { n: step + 1, m: SETUP_STEPS.length });
    SETUP_STEPS.forEach((s, i) => {
      const state = stateOf(i);
      stepItems[i].classList.toggle('done', isDone(i));
      stepItems[i].classList.toggle('skipped', state === 'setupStateSkip' || state === 'setupStateSkipped');
      stepItems[i].classList.toggle('current', i === step);
      if (i === step) stepBtns[i].setAttribute('aria-current', 'step'); else stepBtns[i].removeAttribute('aria-current');
      stepBtns[i].querySelector('.ws-state').textContent = t(state);
      panels[i].hidden = i !== step;
    });
    next.hidden = step === SETUP_STEPS.length - 1;
    // Al volver de Spotify con el Client ID copiado, el botón dice exactamente eso.
    next.textContent = t(SETUP_STEPS[step] === 'setupCreate' ? 'setupNextHaveId' : 'setupNext');
    back.textContent = t(step === 0 ? 'setupBackChoose' : 'setupBack');
    syncDock();
  }
  function go(i) {
    const first = step === null;
    step = Math.max(0, Math.min(SETUP_STEPS.length - 1, i));
    setItem(KEYS.setupStep, step);
    sync();
    // El foco va al título del paso: el lector de pantalla lo anuncia y el siguiente Tab sigue desde ahí.
    titles[step].focus({ preventScroll: true });
    // Arriba del todo: la marca y el progreso siempre a la vista (sin la cabecera cortada al entrar desde abajo). Sin
    // animar: el paso ya es otro, no hay nada que seguir con la vista.
    if (!first || window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function choose() {
    step = null;
    setItem(KEYS.setupStep, null);
    sync();
    start.focus();
  }

  const [headA, headB = ''] = t('setupHeadline', { mark: '{mark}' }).split('{mark}');
  headline.append(headA, h('mark', {}, t('setupHeadlineMark')), headB);
  // En el móvil, las dos opciones caben en la primera pantalla: titular, una frase y la elección; la muestra, después.
  setKids(root, h('main', { class: 'setup setup-home' },
    h('div', { class: 'brand' }, h('img', { src: 'icons/icon.svg', alt: '', width: '44', height: '44' }), h('h1', {}, APP_NAME)),
    redirectHelp(problem),
    headline,
    lead,
    chooser,
    preview,
    wizard,
    // Un solo bloque de ayuda: Client ID, guía y errores típicos, alineados y con el mismo peso.
    h('div', { class: 'setup-links', role: 'group', 'aria-label': t('setupHelpLabel') },
      haveId,
      h('a', { class: 'setup-link', href: t('guideUrl'), target: '_blank', rel: 'noopener noreferrer', id: 'setup-guide' }, t('guideLink')),
      h('details', { class: 'more', id: 'setup-diagnosis' }, h('summary', { class: 'setup-link' }, h('span', { class: 'sum-text' }, t('diagTitle'))),
        h('ul', { class: 'diag' }, ['diagRedirect', 'diagUserMgmt', 'diagPremium', 'diagQuota', 'diagClientId'].map((k) => h('li', {}, t(k)))))),
    // El idioma, una píldora compacta junto al texto legal (el <select> nativo, con su etiqueta accesible).
    h('div', { class: 'setup-foot' }, h('p', { class: 'setup-legal' }, t('notAffiliated')), langSel)));
  sync();
}

/** Artistas de la muestra del alta: los inventados de la demo (js/demo.js), los mismos en los dos idiomas. */
const SAMPLE_ARTISTS = ['Coral Eléctrico', 'Olivia Faro', 'Sara Lumen', 'Delta Sonora'];

/**
 * Muestra de lo que hace la app en la pantalla de alta (decorativa: aria-hidden): naipes con carátulas inventadas en
 * abanico y, delante, una playlist barajada con canciones y artistas inventados. Carátulas SVG generadas (js/demo.js),
 * nada de Spotify.
 */
function setupPreview() {
  const seeds = ['alta-1', 'alta-2', 'alta-3', 'alta-4', 'alta-5'];
  const cover = (seed, cls) => h('img', { class: cls, src: coverSvg(seed), alt: '', width: '48', height: '48' });
  const order = ['07', '02', '11', '04'];
  // Separadas por «;» («|» es el plural de t()).
  const songs = t('setupSampleSongs').split(';');
  return h('div', { class: 'setup-preview', id: 'setup-preview', 'aria-hidden': 'true' },
    h('div', { class: 'sp-deck' }, seeds.slice(0, 3).map((seed, i) => cover(seed, `sp-card sp-card-${i + 1}`))),
    h('div', { class: 'sp-result' },
      h('div', { class: 'sp-head' }, cover('alta-0', 'sp-cover'),
        h('span', { class: 'sp-lines' }, h('span', { class: 'sp-title' }, t('setupSampleTitle')), h('span', { class: 'sp-meta' }, t('setupSampleMeta'))),
        h('span', { class: 'sp-go' }, icon(...ICONS.shuffle))),
      h('ol', { class: 'sp-tracks' }, order.map((n, i) => h('li', {},
        h('span', { class: 'sp-num' }, n), cover(seeds[(i + 1) % seeds.length], 'sp-thumb'),
        h('span', { class: 'sp-lines' }, h('span', { class: 'sp-song' }, songs[i] ?? ''), h('span', { class: 'sp-meta' }, SAMPLE_ARTISTS[i])))))));
}

function renderReconnect(problem) {
  S.playlists = [];
  const err = h('p', { class: 'error', role: 'alert', hidden: true });
  setKids(root, h('main', { class: 'setup' },
    h('div', { class: 'brand' }, h('img', { src: 'icons/icon.svg', alt: '', width: '72', height: '72' }), h('h1', {}, APP_NAME)),
    redirectHelp(problem),
    h('p', { class: 'lead', id: 'reconnect-msg' }, t('reconnectMsg')),
    err,
    h('button', { class: 'btn primary big', type: 'button', id: 'reconnect', onclick: async () => {
      try { await auth.startLogin(); } catch (e) { err.textContent = errorMessage(e); err.hidden = false; }
    } }, t('connect'))));
}

// ---------- Tema y gestos ----------

const THEMES = ['dark', 'light', 'auto'];
const currentTheme = () => (THEMES.includes(getItem(KEYS.theme)) ? getItem(KEYS.theme) : 'dark');
const applyTheme = () => { document.documentElement.dataset.theme = currentTheme(); };

function ptrIndicator() {
  let ind = document.getElementById('ptr');
  if (!ind) {
    ind = h('div', { id: 'ptr', class: 'ptr', role: 'status' });
    document.body.append(ind);
  }
  return ind;
}

/** Aviso breve arriba al tirar hacia abajo. */
function pullHint(text) {
  const ind = ptrIndicator();
  ind.textContent = text;
  ind.classList.add('show');
  setTimeout(() => ind.classList.remove('show'), 1200);
}

/** Vuelve a pedir permiso a Spotify (sesión caducada o falta un permiso). */
async function reconnect() {
  if (S.demo) return exitDemo();
  try {
    await auth.startLogin();
  } catch (e) {
    recordError(e);
    showToast(errorMessage(e));
  }
}

let toastTimer = null;
/** Mensaje flotante abajo, para errores que no son de ninguna pantalla. Con «Diagnóstico» para copiar el informe. */
function showToast(text) {
  document.getElementById('toast')?.remove();
  const box = h('div', { class: 'toast', id: 'toast', role: 'alert' },
    h('p', {}, text),
    S.show ? h('button', { class: 'btn', type: 'button', onclick: () => { box.remove(); S.show('diag'); } }, t('diagTitle2')) : null,
    h('button', { class: 'btn', type: 'button', 'aria-label': t('close'), onclick: () => box.remove() }, '×'));
  document.body.append(box);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 8000);
}

let lastCrash = 0;
/**
 * Red de seguridad: un error que no ha recogido ninguna pantalla se registra y se explica en un aviso, nunca una
 * pantalla en blanco ni un botón que se queda sin hacer nada. Como mucho un aviso cada 3 s.
 */
function onCrash(err) {
  if (!err || err?.name === 'AbortError') return;
  recordError(err);
  console.error(err);
  if (Date.now() - lastCrash < 3000) return;
  lastCrash = Date.now();
  showToast(errorMessage(err));
}
window.addEventListener('error', (e) => { if (e.error) onCrash(e.error); });
window.addEventListener('unhandledrejection', (e) => onCrash(e.reason));

async function refreshPlaylists() {
  if (S.busy || !S.api) return;
  const ind = ptrIndicator();
  ind.textContent = t('refreshing');
  ind.classList.add('show');
  S.busy = true;
  try {
    await loadPlaylists();
    await probeLiked();
    ind.textContent = t('refreshed');
  } catch (e) {
    console.error(e);
    ind.textContent = errorMessage(e);
  } finally {
    S.busy = false;
    setTimeout(() => ind.classList.remove('show'), 1200);
  }
}

/** Deslizar a los lados cambia de pestaña; tirar hacia abajo desde arriba refresca las playlists. */
function bindGestures() {
  let start = null;
  document.addEventListener('touchstart', (e) => {
    const p = e.touches[0];
    start = { x: p.clientX, y: p.clientY, ignore: !!e.target.closest?.('.picker, input, select, textarea, .sheet-backdrop, .removable') };
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    const s = start;
    start = null;
    if (!s || s.ignore || !S.api || document.querySelector('.sheet-backdrop')) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - s.x;
    const dy = p.clientY - s.y;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 45 && Math.abs(dx) > Math.abs(dy) * 2) {
      const next = TAB_ORDER[TAB_ORDER.indexOf(S.tab) + (dx < 0 ? 1 : -1)];
      if (TAB_ORDER.includes(S.tab) && next) S.show(next, dx < 0 ? 1 : -1);
    } else if (dy > 90 && Math.abs(dx) < 40 && window.scrollY <= 0) {
      // En un resultado que se puede rebarajar, tirar hacia abajo rebaraja; en el resto, refresca tus playlists.
      const result = document.querySelector(`#panel-${S.tab} .result:not([hidden])`);
      if (result?.pullAction && !S.busy) { pullHint(t('pullReshuffle')); result.pullAction(); } else refreshPlaylists();
    }
  }, { passive: true });
}

// ---------- Arranque ----------

async function boot() {
  // La demo no escribe en el almacenamiento de verdad; el idioma y el tema los lee igual con el respaldo de `getItem`.
  if (!wantsDemo(location.search)) {
    migrateLegacyKeys();
    OBSOLETE_KEYS.forEach(removeItem);
  }
  setLang();
  applyTheme();
  bindGestures();
  // El enlace profundo se quita de la barra en cuanto se lee: recargar nunca vuelve a barajar ni a reproducir.
  const link = parseDeepLink(location.search);
  if (LINK_PARAMS.some((p) => new URLSearchParams(location.search).has(p))) history.replaceState(null, '', withoutDeepLink(location.href));
  if (wantsDemo(location.search)) return startDemo(link);
  let problem = null;
  try {
    await auth.handleCallback();
  } catch (e) {
    problem = e;
  }
  if (!auth.getClientId() || !auth.isLoggedIn()) return renderSetup(problem);
  if (auth.needsReconnect()) return renderReconnect(problem);
  S.api = new SpotifyApi({ auth, onRequest: countRequest });
  try {
    S.me = await S.api.getMe();
    idbPrune(LONG_TTL_MS);
    mountApp();
    // Con sesión, un intento de reconectar que Spotify rechazó por la Redirect URI se avisa igual.
    if (isRedirectProblem(problem)) showToast(errorMessage(problem));
    await loadPlaylists();
    await probeLiked();
    // Inicio se pintó antes de tener las playlists: ahora ya puede poner la carátula de tu última baraja.
    S.show(S.tab);
    if (link) await S.openDeepLink(link);
  } catch (e) {
    console.error(e);
    if (e instanceof auth.AuthError) return renderSetup(e);
    recordError(e);
    const info = errorInfo(e);
    setKids(root, h('main', { class: 'setup', id: 'boot-error' }, h('p', { class: 'error', role: 'alert' }, info.text),
      h('button', { class: 'btn primary', type: 'button', onclick: () => location.reload() }, t('retry')),
      info.reconnect ? h('button', { class: 'btn', type: 'button', onclick: () => reconnect() }, t('reconnectBtn')) : null));
  }
}

/**
 * Modo demo: la app entera con un Spotify inventado en memoria (js/demo.js). Nada sale a la red y nada se guarda:
 * ni en tu cuenta de Spotify ni en el almacenamiento de la app de verdad (sesión, mezclas, Deshacer, caché).
 * `?demo=1` se queda en la dirección para que recargar siga en la demo.
 */
async function startDemo(link) {
  S.demo = true;
  setVolatile();
  idbVolatile();
  allowDemoImages();
  document.documentElement.classList.add('demo');
  // Sin el aviso del logo ni la pregunta de borrar copias antiguas: en la demo no hay nada tuyo que proteger.
  setItem(KEYS.logoNotice, true);
  setItem(KEYS.purgeOk, { me: DEMO_ME.id });
  const sample = demoMixes(getLang());
  setItem(KEYS.mixes, sample.mixes);
  setItem(KEYS.lastMix, sample.last);
  S.api = new SpotifyApi({ auth: demoAuth, fetchImpl: createDemoFetch(createDemoState(getLang())), onRequest: countRequest });
  S.me = await S.api.getMe();
  mountApp();
  await loadPlaylists();
  await probeLiked();
  S.show(S.tab);
  if (link) await S.openDeepLink(link);
}

function exitDemo() {
  location.assign(location.pathname);
}

// En la demo las playlists no existen en Spotify: «Abrir en Spotify» explica eso en vez de abrir una página rota
// (también con el botón central, que abre en otra pestaña).
const demoLinkGuard = (e) => {
  if (!S.demo) return;
  const a = e.target.closest?.('a[href^="https://open.spotify.com/playlist/"]');
  if (!a) return;
  e.preventDefault();
  showToast(t('demoNoSpotify'));
};
document.addEventListener('click', demoLinkGuard, true);
document.addEventListener('auxclick', demoLinkGuard, true);

function showUpdateBanner(apply) {
  if (document.getElementById('update-banner')) return;
  document.body.append(h('div', { id: 'update-banner', class: 'update-banner', role: 'status' },
    h('span', {}, t('updateAvailable')),
    h('button', { class: 'btn primary', type: 'button', id: 'update-apply', onclick: (e) => {
      if (S.busy) { e.currentTarget.textContent = t('updateBusy'); return; }
      apply();
    } }, t('update'))));
}

registerUpdates({ onUpdate: showUpdateBanner }).catch((e) => console.warn('Service worker no registrado', e.message));
boot();
