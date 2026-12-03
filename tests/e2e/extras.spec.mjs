import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { CLIENT_ID } from './mock.mjs';
import { installMock, login, idle, pick, shot, openPanel, BASE, toConnect } from './helpers.mjs';

let state;

test.beforeEach(async ({ page }) => {
  state = await installMock(page);
});

const created = () => [...state.lists.values()].find((l) => l.name.startsWith('Rock ('));

test('orden combinado: artista → álbum cronológico → nº de pista', async ({ page }) => {
  await login(page);
  await openPanel(page, 'sort');
  await pick(page, 'sort', 'Rock');
  await expect(page.locator('#sort-then2')).toBeDisabled();
  await page.locator('#sort-key').selectOption('artist');
  await page.locator('#sort-then1').selectOption('album-chrono');
  await expect(page.locator('#sort-then2')).toBeEnabled();
  await page.locator('#sort-then2').selectOption('track-number');
  await expect(page.locator('#sort-name')).toHaveValue(/artista a-z → álbum \(cronológico\) → nº de pista/);
  await page.locator('#panel-sort .btn.primary.big').click();
  await expect(page.locator('#panel-sort .result-title')).toBeVisible();
  await idle(page);
  const out = [...state.lists.values()].find((l) => l.name.startsWith('Rock ('));
  expect(out.tracks).toHaveLength(120);
  const key = (t) => [t.artists[0].name, t.album.release_date, t.album.name, t.track_number];
  const sorted = [...out.tracks].map(key).every((k, i, all) => i === 0 || (
    all[i - 1][0] < k[0] || (all[i - 1][0] === k[0] && (all[i - 1][1] < k[1] || (all[i - 1][1] === k[1] && (all[i - 1][2] < k[2] || (all[i - 1][2] === k[2] && all[i - 1][3] <= k[3])))))));
  expect(sorted).toBe(true);
  await shot(page, 'docs/capturas/15-orden-combinado.png');
});

test('orden combinado: criterios repetidos se rechazan y «invertir» desactiva los siguientes', async ({ page }) => {
  await login(page);
  await openPanel(page, 'sort');
  await pick(page, 'sort', 'Rock');
  await page.locator('#sort-key').selectOption('artist');
  await page.locator('#sort-then1').selectOption('artist');
  await page.locator('#panel-sort .btn.primary.big').click();
  await expect(page.getByRole('alert')).toContainText('No repitas el mismo criterio');
  expect(state.writes).toEqual([]);
  await page.locator('#sort-key').selectOption('reverse');
  await expect(page.locator('#sort-then1')).toBeDisabled();
  await expect(page.locator('#sort-then1')).toHaveValue('');
});

test('copia ampliada: álbumes guardados y artistas seguidos (cursor) con UPC en JSON y CSV', async ({ page }) => {
  await login(page);
  await openPanel(page, 'backup');
  await pick(page, 'backup', 'Chill');
  await page.getByRole('button', { name: 'Preparar copia' }).click();
  await expect(page.getByText('Copia lista: 80 canciones en 1 listas')).toBeVisible();
  await expect(page.locator('#backup-extra')).toHaveText('7 álbumes y 120 artistas (con UPC).');
  await shot(page, 'docs/capturas/16-copia-ampliada.png', { fullPage: true });

  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#save-json').click()]);
  const data = JSON.parse(await readFile(await dl.path(), 'utf8'));
  expect(data.albums).toHaveLength(7);
  expect(data.albums[0]).toMatchObject({ uri: 'spotify:album:alb0', upc: '00000000000', totalTracks: 10 });
  expect(data.artists).toHaveLength(120);
  expect(data.artists[119].uri).toBe('spotify:artist:art119');
  expect(JSON.stringify(data)).not.toContain('popularity');

  const [dl2] = await Promise.all([page.waitForEvent('download'), page.locator('#save-library-csv').click()]);
  const csv = await readFile(await dl2.path(), 'utf8');
  expect(csv).toContain('type,uri,name,artists,releaseDate,totalTracks,upc,addedAt');
  expect(csv.trim().split('\r\n')).toHaveLength(1 + 7 + 120);
  expect(csv).toContain('album,spotify:album:alb1,Álbum guardado 1,Artista 1,1991-01-01,11,00000000001');
});

test('copia ampliada: se puede desmarcar y no pide álbumes ni artistas', async ({ page }) => {
  await login(page);
  await openPanel(page, 'backup');
  await page.locator('#inc-albums').uncheck();
  await page.locator('#inc-artists').uncheck();
  await expect(page.getByRole('button', { name: 'Preparar copia' })).toBeDisabled();
  await pick(page, 'backup', 'Chill');
  const calls = [];
  page.on('request', (r) => { if (/\/v1\/me\/(albums|following)/.test(r.url())) calls.push(r.url()); });
  await page.getByRole('button', { name: 'Preparar copia' }).click();
  await expect(page.getByText('Copia lista: 80 canciones en 1 listas')).toBeVisible();
  expect(calls).toEqual([]);
  await expect(page.locator('#save-library-csv')).toHaveCount(0);
});

test('copia solo de álbumes y artistas, y restaurar avisa de que no los restaura', async ({ page }) => {
  await login(page);
  await openPanel(page, 'backup');
  await page.getByRole('button', { name: 'Preparar copia' }).click();
  await expect(page.locator('#backup-extra')).toBeVisible();
  await expect(page.locator('#save-csv')).toHaveCount(0);
  const backup = { app: 'shuffl', version: 1, playlists: [], albums: [{}, {}], artists: [{}] };
  await page.locator('#restore-file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.locator('#restore-library-note')).toContainText('2 álbumes y 1 artistas');
});

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const fakeUserAgent = (page, ua) => page.addInitScript((value) => Object.defineProperty(navigator, 'userAgent', { get: () => value }), ua);

test('asistente de alta: elegir camino, un paso a la vista con su progreso, copiar la Redirect URI y ayuda de errores típicos', async ({ page }) => {
  await fakeUserAgent(page, IPHONE_UA);
  await page.goto('/');
  // Arriba las dos opciones, en la primera pantalla del móvil (390×844) y antes que la muestra.
  await expect(page.locator('#try-demo')).toHaveAttribute('href', '?demo=1');
  for (const id of ['#try-demo', '#setup-start']) {
    const box = await page.locator(id).boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(844);
  }
  await expect(page.locator('#setup-start')).toContainText('Configurar con mi Spotify');
  await expect(page.locator('#setup-choose ~ #setup-preview')).toHaveCount(1);
  // La muestra lleva texto de verdad (inventado), no barras grises.
  await expect(page.locator('#setup-preview')).toContainText('Domingo lento · Shuffl');
  await expect(page.locator('#setup-preview')).toContainText('Coral Eléctrico');
  await expect(page.locator('#setup-wizard')).toBeHidden();
  await page.locator('#setup-start').click();
  // En el asistente solo el paso: sin titular, entrada ni muestra.
  for (const id of ['#setup-preview', '#setup-lead', '.setup-headline']) await expect(page.locator(id)).toBeHidden();
  const count = page.locator('#setup-count');
  const steps = page.locator('.wizard-steps > li');
  // v1.5.0: instalar, crear la app en Spotify for Developers (campo por campo) y conectar, en ese orden.
  await expect(steps).toHaveCount(3);
  await expect(count).toHaveText('Paso 1 de 3');
  await expect(page.locator('#setup-panel-setupInstall')).toBeVisible();
  await expect(page.locator('#setup-panel-setupInstall h2')).toBeFocused();
  await expect(page.locator('#setup-panel-setupInstall')).toContainText('Instala Shuffl en tu móvil');
  // En iPhone, sus instrucciones primero y el aviso de no iniciar sesión en Safari.
  await expect(page.locator('#setup-panel-setupInstall .this-device')).toContainText('iPhone');
  await expect(page.locator('#setup-warn')).toContainText('No inicies sesión todavía en el navegador');
  await expect(page.locator('#setup-panel-setupCreate')).toBeHidden();
  await expect(page.locator('#setup-panel-setupConnect')).toBeHidden();
  await expect(steps.nth(0).locator('button')).toHaveAttribute('aria-current', 'step');

  // La píldora «Este dispositivo» va en su propia línea, encima de la instrucción (no parte la frase).
  const tag = await page.locator('.this-device .device-tag').boundingBox();
  const name = await page.locator('.this-device strong').boundingBox();
  expect(name.y).toBeGreaterThanOrEqual(tag.y + tag.height - 1);
  await page.locator('#setup-next').click();
  await expect(count).toHaveText('Paso 2 de 3');
  // Ronda 6: pasar «Instalar» desde el navegador no lo hace: queda omitido, no hecho.
  await expect(steps.nth(0)).not.toHaveClass(/done/);
  await expect(steps.nth(0)).toContainText('Omitido');
  await expect(page.locator('#setup-panel-setupInstall')).toBeHidden();
  // «Ya tengo mi Client ID» siempre a mano: en la barra fija, dentro de la primera pantalla y sin bajar.
  const nextBox = await page.locator('#setup-next').boundingBox();
  expect(nextBox.y + nextBox.height).toBeLessThanOrEqual(844);
  await expect(page.locator('#setup-next')).toHaveText('Ya tengo mi Client ID');
  // Lo que más se equivoca, a la vista; los valores libres, plegados en «Ver todos los campos».
  for (const field of ['Redirect URIs', 'Which API/SDKs are you planning to use?']) await expect(page.locator('#setup-fields .field-name', { hasText: field }).first()).toBeVisible();
  await expect(page.locator('#setup-all-fields')).not.toHaveAttribute('open');
  await expect(page.locator('#setup-fields .field-name', { hasText: 'App name' })).toBeHidden();
  await page.locator('#setup-all-fields summary').click();
  // Cada «Copiar», del mismo tamaño (≥ 44 px) y a la derecha, en el mismo sitio.
  const copies = await page.locator('#setup-fields .field-copy').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return [r.width, r.height, r.right]; }));
  expect(copies).toHaveLength(3);
  for (const [w, hgt, right] of copies) {
    expect(hgt).toBeGreaterThanOrEqual(44);
    expect(Math.abs(w - copies[0][0])).toBeLessThan(1);
    expect(Math.abs(right - copies[0][2])).toBeLessThan(1);
  }
  // Los requisitos (Premium y hasta 5 personas), donde se crea la app.
  await expect(page.locator('#setup-panel-setupCreate #setup-req')).toContainText('Premium');
  await expect(page.locator('#setup-panel-setupCreate #setup-req')).toContainText('5 personas');
  await expect(page.locator('#open-dashboard')).toHaveAttribute('href', 'https://developer.spotify.com/dashboard');
  await expect(page.locator('#open-dashboard')).toHaveAttribute('target', '_blank');
  await expect(page.locator('#open-dashboard')).toHaveAttribute('rel', 'noopener noreferrer');
  const uri = page.locator('#setup-panel-setupCreate .copybox .copy-value');
  await expect(uri).toHaveText(BASE);
  // La Redirect URI se lee entera en el móvil: el bloque parte líneas y no se sale de su caja, y solo por sus <wbr>
  // (tras «://», «.» o «/»): ningún trozo entre dos de ellos queda partido a mitad de palabra.
  expect(await uri.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await uri.evaluate((el) => [...el.childNodes].filter((n) => n.nodeType === 3).every((n) => {
    const r = document.createRange(); r.selectNodeContents(n);
    return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size === 1;
  }))).toBe(true);
  for (const field of ['App name', 'App description', 'Website', 'Redirect URIs', 'Which API/SDKs are you planning to use?']) {
    await expect(page.locator('#setup-fields')).toContainText(field);
  }
  await expect(page.locator('#setup-fields')).toContainText('Web API');
  await expect(page.locator('#setup-panel-setupCreate')).toContainText('No hace falta abrir Settings');
  await expect(page.locator('#setup-guide')).toHaveAttribute('href', 'guia/');
  await expect(page.locator('#setup-guide')).toHaveAttribute('target', '_blank');

  // El paso en curso se recuerda al recargar (al volver de Spotify for Developers).
  await page.reload();
  await expect(count).toHaveText('Paso 2 de 3');
  await page.locator('#setup-back').click();
  await expect(count).toHaveText('Paso 1 de 3');
  await page.locator('#setup-back').click();
  await expect(page.locator('#setup-start')).toBeFocused();
  await page.locator('#setup-start').click();
  await page.locator('#setup-next').click();
  await page.locator('#setup-next').click();
  await expect(count).toHaveText('Paso 3 de 3');
  await expect(page.locator('#setup-next')).toBeHidden();
  // El Client ID con «Conectar» justo al lado (o debajo si no cabe).
  const input = await page.locator('#client-id').boundingBox();
  const btn = await page.locator('#connect').boundingBox();
  expect(btn.y - (input.y + input.height)).toBeLessThan(16);
  expect(btn.height).toBeGreaterThanOrEqual(48);
  await page.locator('#setup-diagnosis summary').click();
  const diag = page.locator('#setup-diagnosis');
  await expect(diag).toContainText('Invalid redirect URI');
  await expect(diag).toContainText('User Management');
  await expect(diag).toContainText('Premium');
  await expect(diag).toContainText('QUOTA_EXCEEDED');
  await shot(page, 'docs/capturas/17-asistente.png', { fullPage: true });

  await page.locator('#client-id').fill(CLIENT_ID);
  await page.locator('#connect').click();
  await expect(page.locator('#tab-home')).toBeVisible();
});

test('asistente en el ordenador: sigue aquí, sin aviso de iPhone; «Ya tengo mi Client ID» deja los pasos anteriores como opcionales', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fakeUserAgent(page, 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36');
  await page.goto('/');
  await page.locator('#setup-start').click();
  await expect(page.locator('#setup-panel-setupInstall h2')).toHaveText('En el ordenador, sigue aquí');
  await expect(page.locator('#setup-desktop')).toContainText('no hace falta instalarla');
  // En el ordenador, instalar es opcional y lo dice (en el indicador y en la línea de explicación).
  await expect(page.locator('.wizard-steps > li').first()).toContainText('Opcional');
  await expect(page.locator('#setup-desktop')).toContainText('Paso opcional');
  await expect(page.locator('#setup-warn')).toHaveCount(0);
  // Las instrucciones del móvil, plegadas.
  await expect(page.locator('#setup-other-devices')).not.toHaveAttribute('open');
  await page.locator('#setup-other-devices summary').click();
  await expect(page.locator('#setup-other-devices')).toContainText('iPhone');
  await page.locator('#setup-next').click();
  await expect(page.locator('#setup-panel-setupCreate h2')).toHaveText('Crea tu app en Spotify for Developers');
  await expect(page.locator('.wizard-steps > li').first()).toContainText('Omitido');

  // Por «Ya tengo mi Client ID»: los pasos 1 y 2 no se han hecho, son opcionales.
  await page.locator('#setup-back').click();
  await page.locator('#setup-back').click();
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('#setup-have-id').click();
  const steps = page.locator('.wizard-steps > li');
  await expect(page.locator('#setup-count')).toHaveText('Paso 3 de 3');
  for (const i of [0, 1]) {
    await expect(steps.nth(i)).toContainText('Opcional');
    await expect(steps.nth(i)).not.toHaveClass(/done/);
  }
  // El error del Client ID, coherente con la ayuda: 32 letras y números, copiado entero.
  await page.locator('#client-id').fill('abc');
  await page.locator('#connect').click();
  await expect(page.locator('#setup-error')).toHaveText('El Client ID tiene 32 letras y números; cópialo entero desde la página de tu app en Spotify for Developers.');
  await expect(page.locator('#client-id-hint')).toContainText('32 letras y números');
});

test('diagnóstico de conexión: todo bien y 403 por usuario no añadido', async ({ page }) => {
  await login(page);
  await openPanel(page, 'diag');
  await page.locator('#run-diag').click();
  await expect(page.locator('#diag-results li.ok')).toHaveCount(4);
  await expect(page.locator('#diag-results')).toContainText('Usuaria Prueba');

  await page.route('https://api.spotify.com/v1/me/playlists?limit=1', (route) => route.fulfill({
    status: 403, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
    body: JSON.stringify({ error: { status: 403, message: 'User not registered in the Developer Dashboard' } }),
  }));
  await page.locator('#run-diag').click();
  await expect(page.locator('#diag-results li.bad')).toHaveCount(1);
  await expect(page.locator('#diag-results li.bad')).toContainText('User Management');
});
