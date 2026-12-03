// Navegación, Inicio y resultado (v1.3.1): cambio de pestaña inmediato y sin saltos, scroll por pestaña, tarjeta de la
// última baraja, avisos de un solo uso, pantalla «Barajando…» al instante y lista con carátulas.
import { test, expect } from '@playwright/test';
import { installMock, login, idle, pick, openPanel, shot } from './helpers.mjs';

let state;
test.beforeEach(async ({ page }) => {
  state = await installMock(page);
});

test('4 pestañas, Inicio sin historial con «Empezar» y «volver» a la pestaña', async ({ page }) => {
  await login(page);
  await expect(page.locator('nav.tabs button')).toHaveText(['Inicio', 'Barajar', 'Descubrir', 'Más']);
  await page.locator('#tab-home').click();
  await expect(page.locator('#welcome-card')).toContainText('Aleatorio de verdad para tus playlists');
  await expect(page.locator('#mixes-empty')).toBeVisible();
  await page.locator('#hero-start').click();
  await expect(page.locator('#panel-shuffle')).toBeVisible();
  await openPanel(page, 'sort');
  await expect(page.locator('#tab-more')).toHaveAttribute('aria-current', 'page');
  await page.locator('#panel-sort .back-link').click();
  await expect(page.locator('#panel-more')).toBeVisible();
  await page.locator('#tab-discover').click();
  await shot(page, 'docs/capturas/21-descubrir.png');
  await page.locator('#tab-more').click();
  await shot(page, 'docs/capturas/22-mas.png');
});

test('Más en tres grupos por uso: herramientas primero, la prueba en una fila destacada, y Descubrir dice qué crea cada opción', async ({ page }) => {
  await login(page);
  await page.locator('#tab-more').click();
  const more = page.locator('#panel-more');
  await expect(more.locator('h2:not(.tool-title)')).toHaveText(['Herramientas', 'Sobre Shuffl', 'Cuenta y app']);
  const ids = await more.locator('.cards').evaluateAll((groups) => groups.map((g) => [...g.querySelectorAll('.card')].map((c) => c.id)));
  expect(ids).toEqual([
    ['card-sort', 'card-dups', 'card-split', 'card-snap', 'card-orphans', 'card-backup'],
    ['card-proof'],
    ['card-pin', 'card-undo', 'card-settings', 'card-diag'],
  ]);
  // Ronda 6: Deshacer tiene entrada propia (antes solo estaba dentro de Ajustes) y lleva a su apartado.
  await page.locator('#card-undo').click();
  await expect(page.locator('#panel-settings')).toBeVisible();
  await expect(page.locator('#settings-undo')).toBeFocused();
  await expect(page.locator('#settings-undo')).toBeInViewport();
  await page.locator('#tab-more').click();
  // La prueba, una fila destacada compacta (56-72 px) con su minigráfico como icono.
  const proof = page.locator('#card-proof');
  await expect(proof).toHaveClass(/promo/);
  await expect(proof.locator('.proof-mini span')).toHaveCount(10);
  await expect(proof.locator('.card-icon')).toHaveCount(0);
  const ph = (await proof.boundingBox()).height;
  expect(ph).toBeGreaterThanOrEqual(56);
  expect(ph).toBeLessThanOrEqual(72);
  await page.locator('#tab-discover').click();
  for (const key of ['new', 'explore', 'forgotten']) await expect(page.locator(`#card-${key} .card-sub`)).toContainText('Crea una playlist');
  await expect(page.locator('#card-summary .card-sub')).toContainText('Crea una imagen');
});

test('el cambio de pestaña es inmediato, sin View Transitions ni saltos de layout (CLS ≈ 0)', async ({ page }) => {
  await login(page);
  const result = await page.evaluate(async () => {
    let cls = 0;
    const shifts = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) { cls += e.value; shifts.push([e.value.toFixed(4), ...(e.sources ?? []).map((x) => (x.node?.id || x.node?.className || x.node?.nodeName) + ' ' + JSON.stringify([x.previousRect.y, x.currentRect.y, x.previousRect.height, x.currentRect.height]))].join(' | ')); } }).observe({ type: 'layout-shift', buffered: false });
    const vt = typeof document.startViewTransition === 'function';
    let vtCalls = 0;
    if (vt) { const orig = document.startViewTransition.bind(document); document.startViewTransition = (...a) => { vtCalls++; return orig(...a); }; }
    const times = [];
    for (let round = 0; round < 3; round++) {
      for (const tab of ['home', 'shuffle', 'discover', 'more']) {
        const t0 = performance.now();
        document.getElementById(`tab-${tab}`).click();
        const panel = document.getElementById(`panel-${tab}`);
        if (panel.hidden) throw new Error(`${tab} no se ha mostrado al momento`);
        times.push(performance.now() - t0);
        await new Promise((r) => setTimeout(r, 180));
      }
    }
    await new Promise((r) => setTimeout(r, 300));
    console.log(JSON.stringify(shifts));
    return { cls, vtCalls, max: Math.max(...times), shifts };
  });
  expect(result.vtCalls).toBe(0);
  expect(result.max).toBeLessThan(100);
  expect(result.cls, JSON.stringify(result.shifts)).toBeLessThan(0.01);
});

test('cada pestaña conserva su posición de scroll', async ({ page }) => {
  await login(page);
  await page.locator('#tab-more').click();
  await page.evaluate(() => window.scrollTo(0, 400));
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(100);
  await page.locator('#tab-home').click();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.locator('#tab-more').click();
  expect(await page.evaluate(() => window.scrollY)).toBe(y);
});

test('Inicio tras barajar: tarjeta con carátula, nombre, fecha, «Barajar otra vez» y «Elegir otras playlists»', async ({ page }) => {
  await login(page);
  await pick(page, 'shuffle', 'Rock');
  await page.locator('#shuffle-go').click();
  await expect(page.locator('#result-meta:visible')).toBeVisible();
  await idle(page);
  await page.locator('#tab-home').click();
  await expect(page.locator('#again-name')).toHaveText('Rock');
  await expect(page.locator('#again-card')).toContainText(/Barajada hoy, \d{2}:\d{2}/);
  await expect(page.locator('#again-card img.again-cover')).toHaveAttribute('src', /i\.scdn\.co/);
  const box = await page.locator('#card-last-mix').boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeLessThan(80);
  await shot(page, 'docs/capturas/08-inicio.png');
  await expect(page.locator('#hero-other')).toHaveText('Elegir otras playlists');
  await page.locator('#hero-other').click();
  await expect(page.locator('#panel-shuffle')).toBeVisible();
  await page.locator('#tab-home').click();
  await page.locator('#card-last-mix').click();
  await expect(page.locator('#result-meta:visible')).toContainText('120 canciones');
});

test('el aviso de icono nuevo sale solo en Inicio, una vez, y no vuelve tras «Entendido»', async ({ page, context }) => {
  await page.close();
  page = await context.newPage();
  state = await installMock(page, { logoNotice: true });
  await login(page);
  await expect(page.locator('#logo-notice')).toBeHidden();
  await page.locator('#tab-home').click();
  await expect(page.locator('#logo-notice')).toBeVisible();
  await page.locator('#tab-shuffle').click();
  await expect(page.locator('#logo-notice')).toBeHidden();
  await page.locator('#tab-home').click();
  await page.locator('#logo-notice').getByRole('button', { name: 'Entendido' }).click();
  await expect(page.locator('#logo-notice')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#tab-home')).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.locator('#logo-notice')).toHaveCount(0);
});

test('al pulsar Shuffle sale al instante «Barajando…» con los naipes y el paso real', async ({ page }) => {
  await login(page);
  await page.route('https://api.spotify.com/v1/playlists/pl_rock/items**', async (route) => { await new Promise((r) => setTimeout(r, 800)); await route.fallback(); });
  await pick(page, 'shuffle', 'Rock');
  await page.locator('#shuffle-go').click();
  await expect(page.locator('#shuffle-working')).toBeVisible({ timeout: 100 });
  await expect(page.locator('#panel-shuffle .loader')).toHaveClass(/on/);
  await expect(page.locator('#panel-shuffle .live')).toContainText(/Leyendo canciones/);
  await expect(page.locator('#panel-shuffle form, #shuffle-go')).toBeHidden();
  await expect(page.locator('#result-meta:visible')).toBeVisible();
});

test('el resultado: nombre, canciones y duración, ▶ Reproducir y Abrir arriba, y lista con carátulas', async ({ page }) => {
  state.lists.get('pl_rock').tracks.forEach((t, i) => { t.album.images = [{ url: `https://i.scdn.co/image/a${i}-640`, width: 640 }, { url: `https://i.scdn.co/image/a${i}-300`, width: 300 }, { url: `https://i.scdn.co/image/a${i}-64`, width: 64 }]; });
  await login(page);
  await pick(page, 'shuffle', 'Rock');
  await page.locator('#shuffle-go').click();
  await expect(page.locator('#result-meta:visible')).toBeVisible();
  await idle(page);
  await expect(page.locator('#result-playlist:visible')).toHaveText('Rock · Shuffl');
  await expect(page.locator('#result-meta:visible')).toHaveText(/^120 canciones · \d+ h \d+ min$/);
  const head = page.locator('#panel-shuffle .result-head');
  await expect(head.locator('#play-now')).toBeVisible();
  await expect(head.locator('#open-spotify')).toHaveAttribute('href', /open\.spotify\.com\/playlist\//);
  const covers = page.locator('#panel-shuffle .tracks img.track-cover');
  // Se pintan las 12 primeras (el resto, al pedirlas o al editar).
  await expect(covers).toHaveCount(12);
  await expect(covers.first()).toHaveAttribute('src', /-300$/);
  // Tamaño de layout: durante el reparto de naipes la carátula va girada y escalada (transform), pero ocupa 48×48.
  const size = await covers.first().evaluate((img) => [img.offsetWidth, img.offsetHeight, getComputedStyle(img).objectFit]);
  expect(size).toEqual([48, 48, 'contain']);
  await expect(page.locator('#panel-shuffle .result .spotify-attrib')).toBeVisible();
  await shot(page, 'docs/capturas/03-resultado-barajar.png');
});
