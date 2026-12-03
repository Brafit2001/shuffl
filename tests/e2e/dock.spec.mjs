// Barra de acción de Barajar en el móvil (v1.6): acción y pestañas en un solo bloque fijo, sin solaparse. Un toque en el
// borde inferior del botón cae en el botón (no en la pestaña), hay 8 px entre ellos, la barra es compacta (≤ 112 px),
// el contenido reserva su altura real y la cabecera es opaca.
import { test, expect } from '@playwright/test';
import { installMock, login, pick } from './helpers.mjs';

for (const size of [{ width: 390, height: 844 }, { width: 320, height: 667 }]) {
  test(`Barajar ${size.width}×${size.height}: la barra de acción no se solapa con las pestañas`, async ({ page }) => {
    await installMock(page);
    await page.setViewportSize(size);
    await login(page);
    await pick(page, 'shuffle', 'Rock');
    // Por tiempo: el resumen más largo («Gym · 45 min») y el caso en el que se reprodujo el solape.
    await page.locator('label[for="sh-kind-time"]').click();
    await expect(page.locator('#shuffle-go')).toBeEnabled();

    const probe = () => page.evaluate(() => {
      const go = document.getElementById('shuffle-go').getBoundingClientRect();
      const bar = document.getElementById('shuffle-cta').getBoundingClientRect();
      const tabs = document.querySelector('nav.tabs').getBoundingClientRect();
      const tab = document.getElementById('tab-shuffle').getBoundingClientRect();
      const x = go.left + go.width / 2;
      const inGo = (y) => !!document.elementFromPoint(x, y)?.closest('#shuffle-go');
      const top = document.querySelector('.top');
      return {
        gap: tabs.top - go.bottom, barH: bar.height, barBottom: bar.bottom, tabsTop: tabs.top,
        goEdges: [inGo(go.top + 1), inGo(go.bottom - 1), inGo(go.bottom - 0.5)],
        tabHit: !!document.elementFromPoint(tab.left + tab.width / 2, tab.top + 4)?.closest('#tab-shuffle'),
        below: !!document.elementFromPoint(x, go.bottom + 4)?.closest('#shuffle-go'),
        headerBg: getComputedStyle(top, '::before').backgroundColor,
        docked: document.documentElement.classList.contains('has-dock'),
      };
    });

    let m = await probe();
    expect(m.docked).toBe(true);
    expect(m.goEdges).toEqual([true, true, true]);
    expect(m.tabHit).toBe(true);
    expect(m.below).toBe(false);
    expect(m.gap).toBeGreaterThanOrEqual(8);
    expect(m.gap).toBeLessThanOrEqual(12);
    expect(m.barH).toBeLessThanOrEqual(112);
    // La barra se apoya en las pestañas: un solo bloque, sin hueco por el que se vea la página.
    expect(Math.abs(m.tabsTop - m.barBottom)).toBeLessThanOrEqual(1);
    // Cabecera opaca: nada de lo que pasa por debajo se lee a través de ella.
    expect(m.headerBg).toMatch(/^rgb\(/);

    // Al final de la página, lo último del contenido queda por encima de la barra (su altura está reservada).
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const end = await page.evaluate(() => ({
      last: document.querySelector('#shuffle-more > summary').getBoundingClientRect().bottom,
      bar: document.getElementById('shuffle-cta').getBoundingClientRect().top,
    }));
    expect(end.last).toBeLessThanOrEqual(end.bar);
    m = await probe();
    expect(m.goEdges).toEqual([true, true, true]);

    // Con el resultado a la vista no hay barra fija ni sitio reservado para ella.
    await page.locator('#shuffle-go').click();
    await expect(page.locator('#panel-shuffle #result-meta')).toBeVisible();
    await expect(page.locator('html')).not.toHaveClass(/has-dock/);
  });
}
