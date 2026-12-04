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
  // Ronda 5: con un ejemplo elegido se ven al menos 3 playlists enteras (antes, 1).
  expect(await fullyVisible(page, '#panel-shuffle label.row')).toBeGreaterThanOrEqual(3);
  // Los ejemplos, en una sola fila de 44-48 px que se desliza; la marca ✓ no pisa el texto.
  const presets = await page.locator('#panel-shuffle .preset').evaluateAll((l) => l.map((e) => {
    const r = e.getBoundingClientRect();
    const mark = e.querySelector('.sel-mark');
    const text = e.querySelector('.preset-text').getBoundingClientRect();
    const m = mark.getClientRects().length ? mark.getBoundingClientRect() : null;
    return { h: r.height, top: Math.round(r.top), clear: !m || m.left >= text.right + 4 };
  }));
  expect(presets).toHaveLength(6);
  expect(new Set(presets.map((p) => p.top)).size).toBe(1);
  for (const p of presets) {
    expect(p.h).toBeGreaterThanOrEqual(44);
    expect(p.h).toBeLessThanOrEqual(48);
    expect(p.clear).toBe(true);
  }
  // La fila se desliza dentro de sí misma: la página no tiene scroll horizontal.
  const row = await page.locator('#sh-presets').evaluate((e) => ({ scrolls: e.scrollWidth > e.clientWidth, page: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
  expect(row.scrolls).toBe(true);
  expect(row.page).toBe(0);
  // Un ejemplo que asoma a medias se ve entero al elegirlo.
  await page.locator('#sh-preset-sleep').click();
  await expect(page.locator('#shuffle-go')).toHaveText('Barajar 30 min');
  await expect.poll(() => page.locator('#sh-preset-sleep').evaluate((b) => {
    const r = b.getBoundingClientRect();
    return r.left >= 0 && r.right <= document.documentElement.clientWidth;
  })).toBe(true);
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

test('resultado 390×844: 3 canciones enteras a la vista y una barra de acciones como la de una playlist', async ({ page }) => {
  const calls = await demo(page);
  await pick(page, 'shuffle', 'Domingo lento');
  await page.locator('#shuffle-go').click();
  const result = page.locator('#panel-shuffle .result');
  await expect(result.locator('#result-meta')).toBeVisible();
  await idle(page);
  await page.evaluate(() => scrollTo(0, 0));
  expect(await fullyVisible(page, '#panel-shuffle .track')).toBeGreaterThanOrEqual(3);

  // Reproducir: el círculo lima de 56 px a la derecha, con su nombre (en la demo, «Simular reproducción») para el
  // lector y en el title.
  const head = await result.locator('.result-head').boundingBox();
  const play = result.locator('#play-now');
  await expect(play).toHaveText('Simular reproducción');
  await expect(play).toHaveAttribute('title', 'Simular reproducción');
  const pb = await play.boundingBox();
  expect(Math.round(pb.width)).toBe(56);
  expect(Math.round(pb.height)).toBe(56);
  expect(Math.abs(pb.x + pb.width - (head.x + head.width))).toBeLessThanOrEqual(1);
  // A la izquierda, iconos de 44 px en la misma fila, centrados con el círculo, cada uno con su nombre en el title.
  const tools = await result.locator('.result-tools > .btn:visible').evaluateAll((l) => l.map((e) => {
    const r = e.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), mid: Math.round(r.top + r.height / 2), title: e.title, name: e.textContent.trim() };
  }));
  expect(tools.map((x) => x.name)).toEqual(['Barajar otra vez', 'Editar canciones', 'Más acciones']);
  expect(tools.every((x) => x.w === 44 && x.h === 44 && x.title === x.name)).toBe(true);
  expect(tools.every((x) => Math.abs(x.mid - Math.round(pb.y + pb.height / 2)) <= 1)).toBe(true);
  // «Más acciones»: un menú que se abre, se recorre con flechas y se cierra con Escape.
  const more = result.locator('#result-more');
  await more.focus();
  await page.keyboard.press('Enter');
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#share-link')).toBeFocused();
  await expect(page.locator('#panel-shuffle .result-menu [focusgroup]')).toHaveAttribute('aria-label', 'Más acciones');
  // El «⋯» está a la izquierda: el menú se abre debajo y hacia la derecha, junto a él y sin salirse de la pantalla.
  const mb = await more.boundingBox();
  const menuBox = await page.locator('#panel-shuffle .result-menu').boundingBox();
  expect(Math.abs(menuBox.x - mb.x)).toBeLessThanOrEqual(1);
  expect(menuBox.y).toBeGreaterThan(mb.y + mb.height - 1);
  expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(390);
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
  await expect(result).not.toContainText(/(?<!no )se guarda (solo )?en Spotify/);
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
  // Ronda 5: «Terminar» desde abajo no mueve la página y el foco va a algo que se ve (aquí, una canción a la vista),
  // no a «Editar canciones», que queda muy arriba.
  // Lo que se ve: la primera canción a la vista no salta más de 80 px en pantalla (al final de la página, la barra y
  // la ayuda de edición dejan de ocupar sitio y el navegador recoloca el scroll).
  const firstOnScreen = () => page.evaluate(() => {
    const head = document.querySelector('.top').getBoundingClientRect().bottom;
    const rows = [...document.querySelectorAll('#panel-shuffle .track')];
    const i = rows.findIndex((r) => r.getBoundingClientRect().top >= head);
    return { i, top: rows[i].getBoundingClientRect().top };
  });
  const before = await firstOnScreen();
  await done.click();
  await expect(dock).toBeHidden();
  const after = await page.locator('#panel-shuffle .track').nth(before.i).evaluate((r) => r.getBoundingClientRect().top);
  expect(Math.abs(after - before.top)).toBeLessThanOrEqual(80);
  const focused = await page.evaluate(() => {
    const el = document.activeElement;
    const r = el.getBoundingClientRect();
    const tabs = document.querySelector('nav.tabs').getBoundingClientRect();
    return { track: el.classList.contains('track'), top: r.top, bottom: r.bottom, floor: tabs.top, head: document.querySelector('.top').getBoundingClientRect().bottom };
  });
  expect(focused.track).toBe(true);
  expect(focused.top).toBeGreaterThanOrEqual(focused.head - 1);
  expect(focused.bottom).toBeLessThanOrEqual(focused.floor + 1);
  await expect(page.locator('#panel-shuffle #edit-tracks')).not.toBeFocused();
  expect(await page.evaluate(() => document.documentElement.classList.contains('has-dock'))).toBe(false);
  // Arriba del todo, con «Editar canciones» a la vista, el foco vuelve a él.
  await page.locator('#panel-shuffle #edit-tracks').click();
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('#panel-shuffle #edit-tracks').scrollIntoViewIfNeeded();
  await done.click();
  await expect(page.locator('#panel-shuffle #edit-tracks')).toBeFocused();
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

test('¿Es aleatorio de verdad?: el resultado en un titular, los datos, qué se compara, la desviación en cada gráfico y las acciones al lado', async ({ page }) => {
  await demo(page);
  await openPanel(page, 'proof');
  // Ronda 5: el resultado en una frase, justo después del título, y debajo los datos que lo dicen.
  const headline = page.locator('#proof-headline');
  await expect(headline).toHaveText('Con Shuffl, todas salen primeras casi igual');
  expect(await headline.evaluate((e) => e.previousElementSibling.classList.contains('tool-title'))).toBe(true);
  const summary = page.locator('#proof-summary');
  await expect(summary).toHaveText(/^En esta simulación, cada canción salió primera entre el \d+(,\d)?\s% y el \d+(,\d)?\s% de las veces con Shuffl\.$/);
  expect(await summary.evaluate((e) => e.previousElementSibling.id)).toBe('proof-headline');
  // Qué se compara, antes de los gráficos (solo la leyenda del 10 % entre medias); la serie gris, un ejemplo simulado.
  await expect(page.locator('#proof-compare')).toHaveText('Comparamos cuántas veces sale primera cada una de 10 canciones en 10.000 barajas.');
  expect(await page.locator('#proof-compare').evaluate((e) => e.nextElementSibling.classList.contains('ref-key')
    && e.nextElementSibling.nextElementSibling.classList.contains('proof-charts'))).toBe(true);
  await expect(page.locator('#proof-biased figcaption strong')).toHaveText('Ejemplo simulado con sesgo');
  await expect(page.locator('#panel-proof')).not.toContainText('Barajado sesgado');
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

// ---------- Ronda 5 ----------

/** Botones (y el destino de la barra de Barajar) cuyo texto no cabe: scrollWidth > clientWidth en ellos o en su texto. */
const truncated = (page) => page.evaluate(() => [...document.querySelectorAll('button, .btn, summary, #dest-summary')]
  .filter((b) => b.getClientRects().length && (b.checkVisibility?.({ visibilityProperty: true }) ?? true))
  .flatMap((b) => [b, ...b.querySelectorAll('span, strong')])
  // Sin lo que solo leen los lectores de pantalla (1 px a propósito).
  .filter((e) => e.clientWidth > 2 && e.scrollWidth > e.clientWidth + 1)
  .map((e) => `${e.closest('[id]')?.id ?? ''} «${e.textContent.trim().slice(0, 40)}» ${e.scrollWidth}>${e.clientWidth}`));

/** Recorre las pantallas de esta ronda en la demo y comprueba que ningún botón visible se corta. */
async function noTruncation(page, width) {
  await page.addInitScript(() => { localStorage.setItem('shuffl.lang', JSON.stringify('es')); globalThis.__shufflDemoDelay = 0; });
  await page.goto('/?demo=1');
  const seen = {};
  const check = async (label) => { seen[`${width} ${label}`] = await truncated(page); };
  await check('inicio');
  await page.locator('#tab-shuffle').click();
  await pick(page, 'shuffle', 'Domingo lento');
  await page.locator('label[for="sh-kind-time"]').click();
  await page.locator('#sh-preset-gym').click();
  await check('por tiempo');
  await page.locator('label[for="sh-kind-songs"]').click();
  await page.locator('#shuffle-go').click();
  await expect(page.locator('#panel-shuffle #result-meta')).toBeVisible();
  await idle(page);
  await check('resultado');
  await page.locator('#panel-shuffle #edit-tracks').click();
  // Las filas fuera de pantalla no se maquetan (content-visibility): primero a la vista.
  const firstRow = page.locator('#panel-shuffle #result-tracks .track').first();
  await firstRow.scrollIntoViewIfNeeded();
  await firstRow.locator('.track-remove').click();
  await check('editando');
  await page.locator(width < 1024 ? '#edit-done' : '#panel-shuffle #edit-tracks').click();
  await page.locator('#tab-discover').click();
  await page.locator('#card-new').click();
  await page.locator('#new-go').click();
  await expect(page.locator('#panel-new #result-meta')).toBeVisible();
  await idle(page);
  // La que se cortaba (ronda 4): entera, sin «…».
  await expect(page.locator('#new-more-songs')).toBeVisible();
  await expect(page.locator('#new-more-songs')).toHaveText('Añadir más canciones');
  await check('novedades');
  await page.locator('#tab-more').click();
  await check('más');
  await page.locator('#card-proof').click();
  await check('prueba');
  await page.locator('#tab-discover').click();
  await page.locator('#card-summary').click();
  await page.locator('#summary-go').click();
  await expect(page.locator('#summary-preview')).toBeVisible();
  await check('tu top');
  expect(seen).toEqual(Object.fromEntries(Object.keys(seen).map((k) => [k, []])));
}

for (const size of [{ width: 320, height: 667 }, { width: 390, height: 844 }]) {
  test(`ningún botón se corta a ${size.width} px (Barajar, resultado, edición, Novedades, Más, prueba, Tu top)`, async ({ page }) => {
    await page.setViewportSize(size);
    await noTruncation(page, size.width);
  });
}
test.describe('escritorio', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });
  test('ningún botón se corta a 1440 px y «Terminar» tiene aspecto de botón', async ({ page }) => {
    await noTruncation(page, 1440);
    // «Terminar» (el botón de la lista, pulsado): con borde y sin subrayado de enlace.
    await page.locator('#tab-shuffle').click();
    await page.locator('#panel-shuffle #edit-tracks').click();
    const done = page.locator('#panel-shuffle #edit-tracks');
    await expect(done).toHaveText('Terminar');
    expect(await done.evaluate((b) => getComputedStyle(b.querySelector('span')).textDecorationLine)).toBe('none');
    // El borde entra con una transición corta: se espera a que acabe.
    await page.mouse.move(0, 0);
    await expect.poll(() => done.evaluate((b) => getComputedStyle(b).borderTopColor)).toBe(await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = 'var(--control)';
      const c = getComputedStyle(probe).color; probe.remove(); return c;
    }));
  });
});

test('búsqueda sin resultados: lo que sigue elegido se dice junto a «Borrar búsqueda»', async ({ page }) => {
  const calls = await demo(page);
  await pick(page, 'shuffle', 'Domingo lento');
  const searchBox = page.locator('#panel-shuffle input[type=search]');
  await searchBox.fill('zyzyzy');
  const kept = page.locator('#panel-shuffle .picker-kept');
  await expect(kept).toHaveText('Sigue elegida: Domingo lento');
  // Entre el mensaje y «Borrar búsqueda».
  expect(await kept.evaluate((e) => e.previousElementSibling.classList.contains('picker-empty-msg') && e.nextElementSibling.textContent === 'Borrar búsqueda')).toBe(true);
  await expect(page.locator('#shuffle-go')).toBeEnabled();
  // Con varias: el número y «Ver», que abre la lista de lo elegido.
  await searchBox.fill('');
  await expect(kept).toBeHidden();
  await pick(page, 'shuffle', 'Carretera y manta');
  await searchBox.fill('zyzyzy');
  await expect(kept).toContainText('Siguen elegidas 2');
  const show = kept.getByRole('button', { name: 'Ver las 2 elegidas' });
  expect((await show.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await show.click();
  await expect(page.locator('#picked-box')).toBeVisible();
  await expect(page.locator('#picked-toggle')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#picked-toggle')).toBeFocused();
  await page.getByRole('button', { name: 'Borrar búsqueda' }).click();
  await expect(kept).toBeHidden();
  expect(calls).toEqual([]);
});

test('editar en el móvil: la barra cuenta lo quitado y deshace; las × miden 44 px y no tocan la duración', async ({ page }) => {
  await demo(page);
  await pick(page, 'shuffle', 'Domingo lento');
  await page.locator('#shuffle-go').click();
  await idle(page);
  await page.locator('#panel-shuffle #edit-tracks').click();
  const text = page.locator('#edit-dock-text');
  const undo = page.locator('#edit-dock-undo');
  await expect(text).toHaveText('Editando la lista');
  await expect(undo).toBeHidden();
  const row = page.locator('#panel-shuffle .track').first();
  const x = await row.locator('.track-remove').boundingBox();
  const dur = await row.locator('.track-dur').boundingBox();
  expect(x.width).toBeGreaterThanOrEqual(44);
  expect(x.height).toBeGreaterThanOrEqual(44);
  expect(x.x).toBeGreaterThanOrEqual(dur.x + dur.width + 4);
  const first = await row.locator('.track-name').textContent();
  await row.locator('.track-remove').click();
  await page.locator('#panel-shuffle .track:not(.gone)').first().locator('.track-remove').click();
  await expect(text).toHaveText('Editando · 2 quitadas');
  await expect(undo).toBeVisible();
  // Mientras se edita, el aviso flotante de la lista no repite Deshacer.
  await expect(page.locator('#removed-bar')).toBeHidden();
  const ub = await undo.boundingBox();
  expect(ub.height).toBeGreaterThanOrEqual(44);
  await undo.click();
  await expect(text).toHaveText('Editando · 1 quitada');
  await undo.click();
  await expect(text).toHaveText('Editando la lista');
  // Sin nada más que deshacer, el foco pasa a «Terminar», al lado.
  await expect(page.locator('#edit-done')).toBeFocused();
  await expect(page.locator('#panel-shuffle .track').first().locator('.track-name')).toHaveText(first);
});

test('Inicio en el móvil: «Por tiempo» y «¿Es aleatorio?» bajo la última baraja y antes de las mezclas', async ({ page }) => {
  const calls = await demo(page);
  // Con una última baraja (la tarjeta de «Tu última baraja» en Inicio).
  await pick(page, 'shuffle', 'Carretera y manta');
  await page.locator('#shuffle-go').click();
  await idle(page);
  await page.locator('#tab-home').click();
  await expect(page.locator('#again-card')).toBeVisible();
  const time = page.locator('#quick-time-mini');
  const proof = page.locator('#quick-proof-mini');
  await expect(time).toBeVisible();
  await expect(proof).toBeVisible();
  await expect(page.locator('#quick-time')).toBeHidden();
  const card = await page.locator('#again-card').boundingBox();
  const tb = await time.boundingBox();
  const pb = await proof.boundingBox();
  const mixes = await page.locator('#panel-home .home-side > h2').boundingBox();
  expect(tb.y).toBeGreaterThan(card.y + card.height);
  expect(tb.y + tb.height).toBeLessThan(mixes.y);
  // Una fila compacta: los dos a la misma altura, de 44 a 64 px.
  expect(Math.round(tb.y)).toBe(Math.round(pb.y));
  for (const b of [tb, pb]) { expect(b.height).toBeGreaterThanOrEqual(44); expect(b.height).toBeLessThanOrEqual(64); }
  // El nombre de la última baraja no llega al borde de la tarjeta.
  const name = await page.locator('#again-name').evaluate((e) => {
    const r = document.createRange(); r.selectNodeContents(e);
    return Math.max(...[...r.getClientRects()].map((x) => x.right));
  });
  expect(name).toBeLessThanOrEqual(card.x + card.width - 16);
  await time.click();
  await expect(page.locator('#panel-shuffle')).toBeVisible();
  await expect(page.locator('#sh-kind-time')).toBeChecked();
  expect(calls).toEqual([]);
});

test('Tu top en el móvil: vista previa de ≤ 360 px con «Ampliar» y «Crear playlist con mi top» junto a Compartir', async ({ page }) => {
  const calls = await demo(page);
  await openPanel(page, 'summary');
  await page.locator('#summary-go').click();
  const preview = page.locator('#summary-preview');
  await expect(preview).toBeVisible();
  await idle(page);
  const pb = await preview.boundingBox();
  expect(pb.height).toBeLessThanOrEqual(361);
  expect(pb.height).toBeGreaterThanOrEqual(300);
  // Entera: la proporción de la imagen se mantiene (no se recorta).
  const ratio = await preview.evaluate((i) => (i.naturalWidth / i.naturalHeight) / (i.getBoundingClientRect().width / i.getBoundingClientRect().height));
  expect(Math.abs(ratio - 1)).toBeLessThan(0.02);
  const zoom = page.locator('#summary-zoom');
  await expect(zoom).toHaveText('Ampliar');
  await zoom.click();
  const dialog = page.locator('#summary-zoom-dialog');
  await expect(dialog).toBeVisible();
  expect((await dialog.locator('img').boundingBox()).height).toBeGreaterThan(pb.height);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(zoom).toBeFocused();
  // La otra salida, justo después de Compartir y con su mismo ancho.
  const make = page.locator('#summary-playlist');
  await expect(make).toHaveText('Crear playlist con mi top');
  expect(await make.evaluate((b) => b.parentElement.previousElementSibling.id === 'summary-share-box' && !b.previousElementSibling)).toBe(true);
  expect(Math.abs((await make.boundingBox()).width - (await page.locator('#summary-share').boundingBox()).width)).toBeLessThanOrEqual(4);
  expect(calls).toEqual([]);
});

test('resultado en la demo: la nota de la demo dice también lo que daría conectar tu Spotify, sin otra fila', async ({ page }) => {
  await demo(page);
  await pick(page, 'shuffle', 'Domingo lento');
  await page.locator('#shuffle-go').click();
  const note = page.locator('#panel-shuffle #demo-note');
  await expect(note.locator('#demo-real')).toHaveText('Conecta tu Spotify para reproducir y compartir de verdad.');
  await expect(note).toHaveText('Playlist inventada: no está en Spotify. Conecta tu Spotify para reproducir y compartir de verdad.');
  // Discreta: texto secundario sin tarjeta, en el párrafo de la nota (como mucho dos líneas a 390 px).
  const look = await note.evaluate((e) => ({
    lines: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)),
    border: getComputedStyle(e).borderTopWidth, bg: getComputedStyle(e).backgroundColor,
  }));
  expect(look.lines).toBeLessThanOrEqual(2);
  expect(look).toMatchObject({ border: '0px', bg: 'rgba(0, 0, 0, 0)' });
});
