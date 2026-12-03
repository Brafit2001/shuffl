// v1.6, ronda 4: usabilidad de Barajar, del resultado, de Tu top y de la prueba en el móvil (390×844). Las medidas van
// en la demo (la franja ocupa sitio: es el caso más justo) y sin ninguna petición a Spotify.
import { test, expect } from '@playwright/test';
import { idle, pick, openPanel, installMock, login, destOptions } from './helpers.mjs';

async function demo(page) {
  const calls = [];
  await page.route(/https:\/\/([a-z0-9-]+\.)*(spotify\.com|scdn\.co|spotifycdn\.com)\//, (route) => { calls.push(route.request().url()); return route.abort(); });
  await page.addInitScript(() => { localStorage.setItem('shuffl.lang', JSON.stringify('es')); });
  await page.goto('/?demo=1');
  await page.locator('#tab-shuffle').click();
  return calls;
}

/**
 * Cuántos elementos se ven enteros entre la cabecera (con la franja de la demo si está a la vista) y lo fijo de abajo
 * (la barra de acción si la hay; si no, las pestañas).
 */
const fullyVisible = (page, selector) => page.evaluate((sel) => {
  const top = document.querySelector('.top');
  const strip = top.querySelector('.demo-strip');
  const stripBottom = strip && getComputedStyle(strip).visibility !== 'hidden' ? strip.getBoundingClientRect().bottom : 0;
  const head = Math.max(top.getBoundingClientRect().bottom, stripBottom);
  const fixed = [...document.querySelectorAll('.shuffle-cta, .edit-dock, .summary-share, nav.tabs')]
    .filter((e) => e.getClientRects().length && getComputedStyle(e).position === 'fixed')
    .map((e) => e.getBoundingClientRect().top);
  const floor = Math.min(...fixed);
  return [...document.querySelectorAll(sel)].filter((e) => {
    const r = e.getBoundingClientRect();
    return r.height > 0 && r.top >= head - 0.5 && r.bottom <= floor + 0.5;
  }).length;
}, selector);

test('Barajar 390×844: con una playlist elegida se ven al menos 4 filas enteras; por tiempo, el buscador', async ({ page }) => {
  const calls = await demo(page);
  await pick(page, 'shuffle', 'Domingo lento');
  // Subtítulo en una línea.
  const lead = page.locator('#panel-shuffle .shuffle-form > .lead');
  const lines = await lead.evaluate((p) => Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)));
  expect(lines).toBe(1);
  expect(await fullyVisible(page, '#panel-shuffle label.row')).toBeGreaterThanOrEqual(4);

  await page.locator('label[for="sh-kind-time"]').click();
  await page.locator('#sh-preset-gym').click();
  await expect(page.locator('#shuffle-go')).toHaveText('Barajar 45 min');
  expect(await fullyVisible(page, '#panel-shuffle input[type=search]')).toBe(1);
  // Ejemplos de unos 64 px y la tolerancia resumida.
  for (const box of await page.locator('#panel-shuffle .preset').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height))) {
    expect(box).toBeGreaterThanOrEqual(60);
    expect(box).toBeLessThanOrEqual(72);
  }
  await expect(page.locator('#panel-shuffle .time-hint')).toHaveText('Duración aproximada, ±2 min.');
  expect(calls).toEqual([]);
});

test('lo elegido se ve siempre junto a «Origen», también con un filtro, y se puede quitar desde ahí', async ({ page }) => {
  await demo(page);
  const pill = page.locator('#picked-toggle');
  await expect(pill).toBeHidden();
  await pick(page, 'shuffle', 'Domingo lento');
  await pick(page, 'shuffle', 'Carretera y manta');
  await expect(page.locator('#selection-info')).toHaveText('2 elegidas');
  // Con una búsqueda que las esconde, el recuento sigue a la vista.
  await page.locator('#panel-shuffle input[type=search]').fill('zzzz');
  await expect(page.locator('#panel-shuffle label.row:visible', { hasText: 'Domingo lento' })).toHaveCount(0);
  await expect(pill).toBeVisible();
  await expect(pill).toHaveAttribute('aria-expanded', 'false');
  expect((await pill.boundingBox()).height).toBeGreaterThanOrEqual(36);
  await pill.click();
  await expect(pill).toHaveAttribute('aria-expanded', 'true');
  const list = page.locator('#picked-list li');
  await expect(list).toHaveCount(2);
  await list.filter({ hasText: 'Domingo lento' }).getByRole('button', { name: 'Quitar «Domingo lento» de lo elegido' }).click();
  await expect(list).toHaveCount(1);
  await expect(page.locator('#selection-info')).toHaveText('1 elegida');
  // El foco no se pierde: pasa al siguiente «×».
  await expect(page.getByRole('button', { name: 'Quitar «Carretera y manta» de lo elegido' })).toBeFocused();
  await page.locator('#panel-shuffle input[type=search]').fill('');
  await expect(page.locator('#panel-shuffle label.row', { hasText: 'Domingo lento' }).locator('input')).not.toBeChecked();
  // «Toda mi biblioteca», acción compacta en la misma fila que «Origen».
  const head = await page.locator('#panel-shuffle .source-head').boundingBox();
  const lib = await page.locator('#select-library').boundingBox();
  expect(lib.y).toBeGreaterThanOrEqual(head.y - 1);
  expect(lib.y + lib.height).toBeLessThanOrEqual(head.y + head.height + 1);
});

test('la barra de Barajar: una línea de resumen, «Cambiar destino» y, con la original, «Reordenar la original»', async ({ page }) => {
  await installMock(page);
  await login(page);
  await pick(page, 'shuffle', 'Rock');
  const summary = page.locator('#dest-summary');
  await expect(summary).toHaveText('Se creará «Rock · Shuffl»');
  const lineH = await summary.evaluate((e) => parseFloat(getComputedStyle(e.parentElement).lineHeight));
  expect((await summary.boundingBox()).height).toBeLessThanOrEqual(lineH + 1);
  expect((await page.locator('#shuffle-cta').boundingBox()).height).toBeLessThanOrEqual(112);
  await destOptions(page);
  await page.locator('label[for="sh-dest-self"]').click();
  await expect(summary).toHaveText('Se reordena «Rock», sin crear otra');
  await expect(page.locator('#shuffle-go')).toHaveText('Reordenar la original');
  await page.locator('label[for="sh-dest-reuse"]').click();
  await expect(page.locator('#shuffle-go')).toHaveText('Barajar');
});

test('la franja de la demo se recoge al bajar y deja la etiqueta «Demo»; la cabecera no cambia de alto', async ({ page }) => {
  await demo(page);
  const top = page.locator('.top');
  const h0 = (await top.boundingBox()).height;
  await page.mouse.wheel(0, 700);
  await expect(page.locator('#demo-tag')).toBeVisible();
  expect((await top.boundingBox()).height).toBe(h0);
  // La etiqueta, en la fila de la marca y sin tocar «Conectar mi Spotify».
  const tag = await page.locator('#demo-tag').boundingBox();
  const connect = await page.locator('#demo-connect').boundingBox();
  expect(tag.x + tag.width).toBeLessThanOrEqual(connect.x);
  await page.mouse.wheel(0, -300);
  await expect(page.locator('#demo-bar')).toBeVisible();
});

test('resultado 390×844: 3 canciones enteras a la vista, acción principal a todo el ancho y el resto en una fila', async ({ page }) => {
  const calls = await demo(page);
  await pick(page, 'shuffle', 'Domingo lento');
  await page.locator('#shuffle-go').click();
  const result = page.locator('#panel-shuffle .result');
  await expect(result.locator('#result-meta')).toBeVisible();
  await idle(page);
  await page.evaluate(() => scrollTo(0, 0));
  expect(await fullyVisible(page, '#panel-shuffle .track')).toBeGreaterThanOrEqual(3);

  const head = await result.locator('.result-head').boundingBox();
  const play = result.locator('#play-now');
  await expect(play).toHaveText('Simular reproducción');
  const pb = await play.boundingBox();
  expect(pb.width).toBeGreaterThanOrEqual(head.width - 8);
  expect(pb.height).toBeLessThanOrEqual(56);
  // Secundarias: misma altura, icono y texto en una línea, y una sola fila.
  const tools = await result.locator('.result-tools > .btn:visible').evaluateAll((l) => l.map((e) => {
    const r = e.getBoundingClientRect();
    return { h: Math.round(r.height), top: Math.round(r.top), lines: Math.round(e.querySelector('span').getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)) };
  }));
  expect(tools.length).toBeGreaterThanOrEqual(2);
  expect(new Set(tools.map((x) => x.h)).size).toBe(1);
  expect(new Set(tools.map((x) => x.top)).size).toBe(1);
  expect(tools.every((x) => x.lines === 1 && x.h >= 44)).toBe(true);
  // «Más acciones»: un menú que se abre, se recorre con flechas y se cierra con Escape.
  const more = result.locator('#result-more');
  await more.focus();
  await page.keyboard.press('Enter');
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#share-link')).toBeFocused();
  await expect(page.locator('#panel-shuffle .result-menu [focusgroup]')).toHaveAttribute('aria-label', 'Más acciones');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#open-pin-result')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.locator('#share-link')).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.locator('#open-pin-result')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#share-link')).toBeHidden();
  // La demo no promete guardar nada en Spotify.
  await expect(result.locator('.list-hint, .result-body')).not.toContainText(/(?<!no )se guarda en Spotify/);
  await expect(result).toContainText('En la demo no se guarda nada.');
  expect(calls).toEqual([]);
});

test('«Simular reproducción» avisa sin empujar la lista y el aviso se cierra con ×', async ({ page }) => {
  await demo(page);
  await pick(page, 'shuffle', 'Domingo lento');
  await page.locator('#shuffle-go').click();
  await idle(page);
  // La posición de la lista en la página (su cabecera no se anima; las filas, sí, al repartirse como naipes).
  const listY = () => page.locator('#panel-shuffle .list-head').evaluate((e) => e.getBoundingClientRect().top + scrollY);
  const y0 = await listY();
  await page.locator('#panel-shuffle #play-now').click();
  const flash = page.locator('#flash');
  await expect(flash).toBeVisible();
  await expect(flash).toHaveAttribute('role', 'region');
  await expect(flash.locator('#play-msg')).toContainText('Reproducción simulada');
  expect(await listY()).toBe(y0);
  // Encima de las pestañas, nunca debajo.
  const tabs = await page.locator('nav.tabs').boundingBox();
  const fb = await flash.boundingBox();
  expect(fb.y + fb.height).toBeLessThanOrEqual(tabs.y);
  await page.locator('#flash-close').click();
  await expect(flash).toHaveCount(0);
  await expect(page.locator('#panel-shuffle #play-now')).toBeFocused();
});

test('editar en el móvil: todas las canciones, «Terminar» fijo encima de las pestañas y sitio al final', async ({ page }) => {
  await demo(page);
  await pick(page, 'shuffle', 'Domingo lento');
  await page.locator('#shuffle-go').click();
  await idle(page);
  const rows = page.locator('#panel-shuffle .track');
  await expect(rows).toHaveCount(12);
  await expect(page.locator('#panel-shuffle #show-all-tracks')).toHaveText('Ver 30 canciones más');
  await page.locator('#panel-shuffle #edit-tracks').click();
  // Al editar se ven todas (ya están en memoria: sin peticiones) y no queda «Ver N más».
  await expect(rows).toHaveCount(42);
  await expect(page.locator('#panel-shuffle #show-all-tracks')).toBeHidden();
  const dock = page.locator('#edit-dock');
  const done = page.locator('#edit-done');
  await expect(dock).toBeVisible();
  await expect(done).toHaveText('Terminar');
  const db = await dock.boundingBox();
  const tabs = await page.locator('nav.tabs').boundingBox();
  expect((await done.boundingBox()).height).toBeGreaterThanOrEqual(48);
  expect(db.y + db.height).toBeLessThanOrEqual(tabs.y + 0.5);
  expect(tabs.y - (db.y + db.height)).toBeLessThanOrEqual(2);
  expect(await page.evaluate(() => document.documentElement.classList.contains('has-dock'))).toBe(true);
  // Al final de la página, la última canción y su «×» quedan por encima de la barra.
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const last = await rows.last().locator('.track-remove').boundingBox();
  expect(last.y + last.height).toBeLessThanOrEqual((await dock.boundingBox()).y);
  await done.click();
  await expect(dock).toBeHidden();
  await expect(page.locator('#panel-shuffle #edit-tracks')).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.classList.contains('has-dock'))).toBe(false);
});

test('Tu top en una imagen: periodo y formato en un bloque, vista previa y «Compartir imagen» a la vista', async ({ page }) => {
  const calls = await demo(page);
  await openPanel(page, 'summary');
  await expect(page.locator('#panel-summary .tool-title')).toHaveText('Tu top en una imagen');
  await page.locator('#summary-go').click();
  await expect(page.locator('#summary-preview')).toBeVisible();
  await idle(page);
  const controls = page.locator('#panel-summary .summary-controls');
  await expect(controls.locator('#summary-range')).toHaveCount(1);
  await expect(controls.locator('#summary-format')).toHaveCount(1);
  // Orden: periodo → formato → vista previa → Compartir.
  const order = await page.evaluate(() => ['#summary-range', '#summary-format', '#summary-preview', '#summary-share']
    .map((s) => document.querySelector(s)).every((e, i, l) => !i || (l[i - 1].compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING)));
  expect(order).toBe(true);
  // En el móvil, «Compartir imagen» va fijo encima de las pestañas: a la vista sin bajar.
  await page.evaluate(() => scrollTo(0, 0));
  const share = page.locator('#summary-share');
  await expect(share).toBeInViewport();
  const sb = await share.boundingBox();
  const tabs = await page.locator('nav.tabs').boundingBox();
  expect(sb.y + sb.height).toBeLessThanOrEqual(tabs.y);
  expect(sb.height).toBeGreaterThanOrEqual(48);
  // Con otro periodo, la acción es actualizar, en el bloque de controles (y no un Compartir desactivado fijo).
  await page.locator('#summary-range label').nth(1).click();
  await expect(controls.locator('#summary-go')).toHaveText('Actualizar tu top');
  await expect(share).toBeHidden();
  // Más: la tarjeta de guardar en una playlist dice lo que produce.
  await openPanel(page, 'snap');
  await expect(page.locator('#panel-snap .tool-title')).toHaveText('Tu top en una playlist');
  expect(calls).toEqual([]);
});

test('¿Es aleatorio de verdad?: la conclusión con datos primero, la desviación en cada gráfico y las acciones al lado', async ({ page }) => {
  await demo(page);
  await openPanel(page, 'proof');
  const summary = page.locator('#proof-summary');
  await expect(summary).toHaveText(/^En esta simulación, cada canción salió primera entre el \d+(,\d)?\s% y el \d+(,\d)?\s% de las veces con Shuffl\.$/);
  // Justo después del título.
  expect(await summary.evaluate((e) => e.previousElementSibling.classList.contains('tool-title'))).toBe(true);
  for (const id of ['proof-fair', 'proof-biased']) {
    await expect(page.locator(`#${id}-dev`)).toHaveText(/^Desviación máxima: \d+,\d puntos porcentuales$/);
  }
  // Los números de la conclusión son los de la tabla.
  await page.locator('#proof-table summary').click();
  const shares = await page.locator('#proof-table tbody tr td:nth-child(2)').allTextContents();
  const nums = shares.map((s) => parseFloat(s.replace(',', '.')));
  const [, lo, hi] = (await summary.textContent()).match(/entre el ([\d,]+)\s% y el ([\d,]+)\s%/);
  expect(parseFloat(lo.replace(',', '.'))).toBe(Math.min(...nums));
  expect(parseFloat(hi.replace(',', '.'))).toBe(Math.max(...nums));
  // Las acciones, pegadas a los gráficos.
  expect(await page.locator('#panel-proof .proof-charts').evaluate((e) => e.nextElementSibling.classList.contains('proof-actions'))).toBe(true);
  await expect(page.locator('#proof-table summary')).toHaveText('Ver datos como tabla');
  await expect(page.locator('#proof-again')).toHaveText('Simular otra vez');
});

test('Barajar 390×844 en inglés: también 4 filas enteras con una playlist elegida', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('shuffl.lang', JSON.stringify('en')); });
  await page.goto('/?demo=1');
  await page.locator('#tab-shuffle').click();
  await pick(page, 'shuffle', 'Slow Sunday');
  await expect(page.locator('#selection-info')).toHaveText('1 selected');
  await expect(page.locator('#dest-change')).toHaveText('Change destination');
  expect(await fullyVisible(page, '#panel-shuffle label.row')).toBeGreaterThanOrEqual(4);
});
