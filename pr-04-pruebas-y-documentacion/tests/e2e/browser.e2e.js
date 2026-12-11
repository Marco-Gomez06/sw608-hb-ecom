// Prueba E2E en un navegador real (Chrome/Chromium) contra la app en ejecución.
// Verifica: isomorfismo sin re-render inicial, interacciones del cliente con las
// plantillas precompiladas, flujo de compra completo, i18n y demo XSS.
//
// Uso:  npm run build && npm run seed && npm start   (en otra terminal)
//       npm run test:e2e
// Variables: BASE_URL (http://localhost:3000), CHROME_PATH (ruta a Chrome si no se detecta).
const assert = require('assert/strict');
const { chromium } = require('playwright-core');

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const results = [];

async function step(name, fn) {
  try {
    await fn();
    results.push(['✓', name]);
  } catch (err) {
    results.push(['✗', name + ' — ' + err.message.split('\n')[0]]);
  }
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const context = await browser.newContext({ locale: 'es-PE', viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('pageerror', (e) => consoleErrors.push(e.message));

  await step('hidratación: 0 mutaciones del DOM al iniciar y HTML del servidor conservado', async () => {
    const res = await page.request.get(BASE + '/productos');
    const ssr = (await res.text()).match(/data-region="catalog-results" aria-busy="false">([\s\S]*?)<\/div>\n {2}<\/div>/)[1];
    await page.goto(BASE + '/productos');
    await page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true');
    assert.equal(await page.evaluate(() => window.HBECOM.bootMutations), 0);
    const live = await page.evaluate(() => document.querySelector('[data-region="catalog-results"]').innerHTML);
    const tpl = await page.evaluate((h) => { const t = document.createElement('template'); t.innerHTML = h; return t.innerHTML; }, ssr);
    assert.equal(live, tpl);
  });

  await step('isomorfismo (?iso=1): mismo hash y mismo DOM en servidor y navegador', async () => {
    await page.goto(BASE + '/productos?iso=1');
    await page.waitForFunction(() => window.HBECOM && window.HBECOM.isoCheck);
    const r = await page.evaluate(() => window.HBECOM.isoCheck);
    assert.equal(r.ok, true, JSON.stringify(r));
  });

  await step('catálogo: filtro y orden renderizados en el cliente sin recargar', async () => {
    await page.goto(BASE + '/productos');
    await page.evaluate(() => { window.__noReload = true; });
    await page.check('input[name=category][value=audio]');
    await page.waitForFunction(() => location.search.includes('category=audio'));
    await page.selectOption('[data-sort-select]', 'priceAsc');
    await page.waitForFunction(() => location.search.includes('sort=priceAsc'));
    await page.waitForFunction(() => !document.querySelector('.results.is-loading'));
    assert.equal(await page.evaluate(() => window.__noReload), true);
    assert.equal(await page.locator('[data-region=catalog-results] .card').count(), 6);
    await page.goBack();
    await page.waitForFunction(() => !location.search.includes('priceAsc'));
  });

  await step('carrito: agregar desde la ficha actualiza el contador y muestra toast', async () => {
    await page.goto(BASE + '/productos/zapatillas-running');
    await page.click('[data-qty-step="1"]');
    await page.click('.buy button[type=submit]');
    await page.waitForSelector('.toast--success');
    assert.equal((await page.locator('.cart-link__count').textContent()).trim(), '2');
  });

  await step('carrito: modificar cantidad recalcula totales con el partial cart-content', async () => {
    await page.goto(BASE + '/carrito');
    await page.click('.cart-item [data-qty-step="1"]');
    await page.waitForFunction(() => document.querySelector('.cart-link__count').textContent.trim() === '3');
    assert.match(await page.locator('.summary__total dd').textContent(), /1,377\.00/);
  });

  await step('checkout: errores de validación y luego pedido confirmado', async () => {
    await page.goto(BASE + '/checkout');
    const fill = async (o) => { for (const [k, v] of Object.entries(o)) await page.fill('#co-' + k, v); };
    await fill({ fullName: 'Ana Torres', email: 'ana@example.com', phone: '987654321', address: 'Av. Túpac Amaru 210', district: 'Rímac', city: 'Lima', cardNumber: '4242 4242 4242 4241', cardHolder: 'ANA TORRES', expiry: '12/30', cvv: '123' });
    await page.click('.checkout__form button[type=submit]');
    await page.waitForSelector('.field__error');
    await fill({ cardNumber: '4242 4242 4242 4242', expiry: '12/30', cvv: '123' });
    await page.click('.checkout__form button[type=submit]');
    await page.waitForURL(/\/pedido\/HB-/);
    assert.match(await page.locator('[data-order-number]').textContent(), /^HB-\d{6}-[0-9A-Z]{6}$/);
  });

  await step('i18n: cambio a inglés y USD desde la interfaz, persistente', async () => {
    await page.goto(BASE + '/productos');
    await page.click('.switcher__opt[hreflang=en]');
    await page.click('.switcher__opt[hreflang=USD]');
    await page.goto(BASE + '/');
    assert.equal(await page.getAttribute('html', 'lang'), 'en');
    assert.match(await page.locator('.price__now').first().textContent(), /^\$/);
    await page.click('.switcher__opt[hreflang=es]');
    await page.click('.switcher__opt[hreflang=PEN]');
  });

  await step('XSS: el caso A ejecuta el payload (aislado) y el caso B no crea etiquetas', async () => {
    await page.goto(BASE + '/demo/xss');
    const frame = page.frameLocator('iframe.xss__frame');
    await frame.locator('.pwned').waitFor();
    assert.equal(await page.locator('[data-xss-safe] img').count(), 0);
    assert.equal(await page.locator('.pwned').count(), 0);
  });

  await step('sin errores de JavaScript en las páginas', async () => {
    assert.deepEqual(consoleErrors, []);
  });

  await browser.close();
  results.forEach(([s, n]) => console.log(s + ' ' + n));
  const failed = results.filter(([s]) => s === '✗').length;
  console.log('\n' + (results.length - failed) + '/' + results.length + ' pasos E2E correctos');
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
