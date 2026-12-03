// Paleta de Shuffl: la fuente única de sus colores (v1.4.1). Documentada en docs/BRAND.md.
// Las portadas, «Tu resumen», la demo, los iconos y los medios del README la importan de aquí. CSS no puede importar
// JS, así que css/styles.css repite estos valores en sus variables y tests/unit/palette.test.js comprueba que coinciden
// y que no aparece ningún color fuera de la paleta.

/** Tema oscuro (por defecto). Cada clave es una variable de css/styles.css: `surface2` → `--surface-2`. */
export const DARK = Object.freeze({
  bg: '#0B0B0B',
  surface: '#161616',
  surface2: '#1F1F1F',
  border: '#2E2E2E',
  line: '#4A4A4A',
  control: '#707070',
  text: '#F5F5F5',
  muted: '#A3A3A3',
  label: '#BDBDBD',
  accent: '#C6FF3D',
  accent2: '#8FBF1F',
  onAccent: '#0B0B0B',
  lime: '#C6FF3D',
  onLime: '#0B0B0B',
  edge: '#5A8F0A',
  danger: '#FF8A80',
  focus: '#C6FF3D',
});

/**
 * Tema claro (v1.6): fondo hueso, tarjetas blancas con borde de tinta y la lima como relleno solo del botón principal y
 * de la entrada destacada (con texto negro); lo elegido, un tinte de lima con borde de tinta. La lima nunca es texto
 * sobre claro: el verde oscuro queda para los iconos, los controles pequeños y los enlaces dentro de un texto.
 */
export const LIGHT = Object.freeze({
  bg: '#F3F0E6',
  surface: '#FFFFFF',
  surface2: '#E8E4D6',
  border: '#D9D4C4',
  line: '#0B0B0B',
  control: '#77725F',
  text: '#111111',
  muted: '#57534A',
  label: '#3F3C35',
  accent: '#3D6B00',
  accent2: '#5A8F0A',
  onAccent: '#FFFFFF',
  lime: '#C6FF3D',
  onLime: '#0B0B0B',
  edge: '#0B0B0B',
  danger: '#B42318',
  focus: '#3D6B00',
});

/** Halo lima muy oscuro de los fondos de la cabecera, la social preview y el vídeo. */
export const GLOW = '#1D2A06';

/**
 * Tipografía (v1.6): las mismas familias autoalojadas que css/styles.css, para lo que se dibuja en canvas (portadas y
 * «Tu resumen»). Las de detrás quedan por si la fuente no llega a cargar.
 */
export const FONTS = Object.freeze({
  display: '"Bricolage Grotesque", "Arial Black", "Helvetica Neue", system-ui, sans-serif',
  body: '"Instrument Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace',
});

/** Espera a que estén cargadas las fuentes que va a usar un canvas (no las pide hasta que hay texto que las usa). */
export async function loadFonts(specs) {
  try { await Promise.all(specs.map((s) => globalThis.document?.fonts?.load(s))); } catch { /* se dibuja con las de reserva */ }
}

/** Todos los colores de la paleta, en mayúsculas. */
export const PALETTE = Object.freeze([...new Set([...Object.values(DARK), ...Object.values(LIGHT), GLOW])]);

/** `#C6FF3D` → `rgba(198, 255, 61, a)`, para transparencias sin salir de la paleta. */
export function withAlpha(hex, alpha) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
