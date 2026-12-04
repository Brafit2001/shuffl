// Paleta de Shuffl: la fuente única de sus colores (v1.4.1). Documentada en docs/BRAND.md.
// Las portadas, «Tu resumen», la demo, los iconos y los medios del README la importan de aquí. CSS no puede importar
// JS, así que css/styles.css repite estos valores en sus variables y tests/unit/palette.test.js comprueba que coinciden
// y que no aparece ningún color fuera de la paleta.

/**
 * Tema oscuro (por defecto). Cada clave es una variable de css/styles.css: `surface2` → `--surface-2`.
 * Neutros al estilo de un reproductor de música (v1.7): lienzo #121212, superficies que suben por relleno (no por borde
 * ni sombra) y el texto secundario gris. La lima sigue siendo el acento de Shuffl.
 */
export const DARK = Object.freeze({
  bg: '#121212',
  surface: '#181818',
  surface2: '#1F1F1F',
  hover: '#292929',
  pressed: '#333333',
  selected: '#242D15',
  border: '#292929',
  control: '#858585',
  text: '#FFFFFF',
  muted: '#B3B3B3',
  accent: '#C6FF3D',
  onAccent: '#0B0B0B',
  lime: '#C6FF3D',
  limeHover: '#D4FF6D',
  limePress: '#AFDF36',
  onLime: '#0B0B0B',
  danger: '#FF8A80',
  focus: '#C6FF3D',
});

/**
 * Tema claro (v1.7): lienzo hueso, superficies blancas y grises cálidos sin bordes de tinta; la lima como relleno del
 * botón principal (con contorno --control para que no se pierda sobre el claro) y el verde oscuro para el texto, los
 * controles pequeños y los enlaces. La lima nunca es texto sobre claro.
 */
export const LIGHT = Object.freeze({
  bg: '#F5F5F0',
  surface: '#FFFFFF',
  surface2: '#ECEDE5',
  hover: '#E7E9DE',
  pressed: '#DBDFCF',
  selected: '#E8F4CF',
  border: '#DDDFD5',
  control: '#6B7062',
  text: '#141510',
  muted: '#575B50',
  accent: '#3D6B00',
  onAccent: '#FFFFFF',
  lime: '#C6FF3D',
  limeHover: '#D4FF6D',
  limePress: '#AFDF36',
  onLime: '#0B0B0B',
  danger: '#B42318',
  focus: '#3D6B00',
});

/** Halo lima muy oscuro de los fondos de la cabecera, la social preview y el vídeo. */
export const GLOW = '#1D2A06';

/**
 * Tipografía (v1.7): una sola familia, Figtree, autoalojada como en css/styles.css, para lo que se dibuja en canvas
 * (portadas y «Tu resumen»). Las de detrás quedan por si la fuente no llega a cargar.
 */
export const FONT = '"Figtree", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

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
