import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../css/styles.css', import.meta.url), 'utf8');

/** Variables --nombre: #hex del primer bloque cuyo selector contiene `selector`. */
function tokens(selector) {
  const start = css.indexOf(selector);
  const block = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
}

const lin = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const themes = { oscuro: tokens(':root {'), claro: tokens(':root[data-theme="light"]') };
const pairs = [['text', 'bg'], ['text', 'surface'], ['muted', 'bg'], ['muted', 'surface'], ['muted', 'surface-2'], ['accent', 'bg'], ['accent', 'surface'], ['on-accent', 'accent'], ['danger', 'bg'], ['text', 'surface-2'],
  ['on-lime', 'lime'],
  // v1.7: filas y controles al pasar y al pulsar, lo marcado (--selected), los chips elegidos (--bg sobre --text) y el
  // botón principal al pasar y al pulsar.
  ['text', 'hover'], ['muted', 'hover'], ['text', 'pressed'], ['muted', 'pressed'], ['text', 'selected'], ['muted', 'selected'],
  ['bg', 'text'], ['on-lime', 'lime-hover'], ['on-lime', 'lime-press']];

for (const [name, t] of Object.entries(themes)) {
  test(`contraste AA (4,5:1) en el tema ${name}`, () => {
    for (const [fg, bgName] of pairs) {
      assert.ok(t[fg] && t[bgName], `faltan --${fg} o --${bgName}`);
      assert.ok(ratio(t[fg], t[bgName]) >= 4.5, `--${fg} sobre --${bgName}: ${ratio(t[fg], t[bgName]).toFixed(2)}`);
    }
  });
}

// v1.6: bordes de campos y controles (WCAG 1.4.11, contraste no textual de 3:1) sobre cualquier fondo de la app.
for (const [name, t] of Object.entries(themes)) {
  test(`el borde de los controles llega a 3:1 en el tema ${name}`, () => {
    for (const bgName of ['bg', 'surface', 'surface-2', 'hover']) {
      assert.ok(ratio(t.control, t[bgName]) >= 3, `--control sobre --${bgName}: ${ratio(t.control, t[bgName]).toFixed(2)}`);
    }
  });
}

test('las paletas usan los colores de la marca Shuffl', () => {
  const o = themes.oscuro;
  // v1.7: neutros de reproductor de música y la lima de Shuffl como acento.
  assert.deepEqual([o.bg, o.surface, o['surface-2'], o.hover, o.accent, o.text, o.muted].map((c) => c.toLowerCase()),
    ['#121212', '#181818', '#1f1f1f', '#292929', '#c6ff3d', '#ffffff', '#b3b3b3']);
  const c = themes.claro;
  // v1.7: fondo hueso y superficies blancas, sin bordes de tinta; el verde oscuro para controles pequeños y enlaces.
  assert.deepEqual([c.bg, c.surface, c['surface-2'], c.accent, c.lime].map((x) => x.toLowerCase()), ['#f5f5f0', '#ffffff', '#ecede5', '#3d6b00', '#c6ff3d']);
  for (const bgName of ['bg', 'surface', 'surface-2']) assert.ok(ratio(c.accent, c[bgName]) >= 4.5, `verde oscuro AA sobre --${bgName}`);
});

test('el texto sobre la lima (botón principal, tarjeta destacada) cumple AA en los dos temas', () => {
  for (const t of Object.values(themes)) assert.ok(ratio(t['on-lime'], t.lime) >= 4.5);
});

// v1.7: la lima casi no se distingue del lienzo claro (≈1,1:1); el botón principal lleva un contorno --control que sí
// llega a 3:1 contra el lienzo y contra los tres rellenos de la lima (reposo, al pasar y al pulsar).
test('el contorno del botón principal en claro llega a 3:1 contra el fondo y la lima', () => {
  const c = themes.claro;
  for (const name of ['bg', 'surface', 'lime', 'lime-hover', 'lime-press']) {
    assert.ok(ratio(c.control, c[name]) >= 3, `--control sobre --${name}: ${ratio(c.control, c[name]).toFixed(2)}`);
  }
  assert.match(css, /--primary-line: var\(--control\)/);
});

test('ningún color de la paleta es el verde de Spotify ni se le parece', () => {
  const hue = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b); const d = max - Math.min(r, g, b);
    if (d === 0) return null;
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  for (const hex of css.match(/#[0-9a-fA-F]{6}\b/g)) {
    assert.ok(!['#1db954', '#1ed760'].includes(hex.toLowerCase()), hex);
    const h = hue(hex);
    assert.ok(h === null || h < 100 || h > 170, `${hex} tiene matiz ${h?.toFixed(0)}, demasiado cerca del de Spotify`);
  }
});
