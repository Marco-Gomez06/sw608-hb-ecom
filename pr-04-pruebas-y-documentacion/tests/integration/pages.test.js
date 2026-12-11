// Integración: páginas renderizadas en servidor (SSR) con MongoDB real.
const request = require('supertest');
const { createApp } = require('../../src/server/app');
const { startDb, stopDb } = require('../support/db');
const fnv1a = require('../../src/shared/hash');
const { getRenderer } = require('../../src/server/view/renderer');

let app;
beforeAll(async () => { await startDb(); app = createApp(); });
afterAll(stopDb);

const es = (r) => r.set('Cookie', 'lang=es; currency=PEN');

describe('páginas SSR', () => {
  test('inicio: layout + partials + template, con cabeceras de seguridad', async () => {
    const res = await es(request(app).get('/'));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(res.headers['content-security-policy']).toContain("script-src 'self'");
    expect(res.text).toContain('<html lang="es">');
    expect(res.text).toContain('Todo lo que necesitas');
    expect(res.text).toContain('<script id="__STATE__" type="application/json">');
    expect(res.text).toContain('<script src="/js/app.js" defer></script>');
    expect(res.text).toMatch(/class="card"/);
  });

  test('catálogo: búsqueda, filtro, orden y paginación en el HTML inicial', async () => {
    const all = await es(request(app).get('/productos'));
    expect(all.text).toContain('36 productos');
    expect(all.text).toContain('rel="next"');
    const audio = await es(request(app).get('/productos?category=audio&sort=priceAsc'));
    expect(audio.text).toContain('6 productos');
    const prices = [...audio.text.matchAll(/price__now">S\/ ([\d,.]+)</g)].map((m) => Number(m[1].replace(/,/g, '')));
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    const search = await es(request(app).get('/productos?q=ultradelgada'));
    expect(search.text).toContain('1 producto');
    expect(search.text).toContain('para «ultradelgada»');
    const none = await es(request(app).get('/productos?q=zzzz'));
    expect(none.text).toContain('No encontramos productos');
  });

  test('ficha de producto con galería, características, reseñas y relacionados', async () => {
    const res = await es(request(app).get('/productos/audifonos-inalambricos-anc'));
    expect(res.status).toBe(200);
    expect(res.text).toContain('Audífonos inalámbricos con cancelación de ruido');
    expect((res.text.match(/data-gallery-thumb=/g) || []).length).toBe(3);
    expect(res.text).toContain('Cancelación activa de ruido');
    expect(res.text).toContain('También te puede interesar');
    expect(res.text).toContain('aria-label="5.0 de 5 estrellas"');
  });

  test('reseñas maliciosas del dataset se muestran escapadas', async () => {
    const Product = require('../../src/server/models/Product');
    const p = await Product.findOne({ 'reviews.author': 'Hacker' }).lean();
    const res = await es(request(app).get('/productos/' + p.slug));
    expect(res.text).toContain('&lt;script&gt;alert(document.cookie)&lt;/script&gt;');
    expect(res.text).not.toContain('<script>alert(document.cookie)</script>');
    expect(res.text).not.toContain('<img src=x onerror');
  });

  test('i18n: ?lang=en persiste en cookie y redirige a la URL limpia', async () => {
    const agent = request.agent(app);
    const r1 = await agent.get('/productos?lang=en&currency=USD&q=laptop');
    expect(r1.status).toBe(303);
    expect(r1.headers.location).toBe('/productos?q=laptop');
    expect(r1.headers['set-cookie'].join(';')).toMatch(/lang=en/);
    const r2 = await agent.get('/productos');
    expect(r2.text).toContain('<html lang="en">');
    expect(r2.text).toContain('36 products');
    expect(r2.text).toMatch(/price__now">\$[\d,.]+</);
  });

  test('i18n: detección por Accept-Language', async () => {
    const res = await request(app).get('/').set('Accept-Language', 'en-US,en;q=0.9');
    expect(res.text).toContain('<html lang="en">');
  });

  test('?iso=1 envía el hash del HTML de la región y coincide con el SSR', async () => {
    const res = await es(request(app).get('/productos?category=hogar&iso=1'));
    const state = JSON.parse(res.text.match(/<script id="__STATE__" type="application\/json">(.*?)<\/script>/)[1]);
    expect(state.iso.region).toBe('catalog-results');
    const region = res.text.match(/<div class="results" data-region="catalog-results" aria-busy="false">([\s\S]*?)<\/div>\n  <\/div>\n<\/section>/)[1];
    expect(fnv1a(region)).toBe(state.iso.hash);
    const html = getRenderer().renderPartial('catalog-results', Object.assign({}, state.iso.context, { lang: state.lang, currency: state.currency, now: state.now }));
    expect(html).toBe(region);
  });

  test('404 con plantilla propia y producto inexistente', async () => {
    const res = await es(request(app).get('/no-existe'));
    expect(res.status).toBe(404);
    expect(res.text).toContain('Página no encontrada');
    const p = await es(request(app).get('/productos/no-existe'));
    expect(p.status).toBe(404);
    expect(p.text).toContain('El producto no existe');
  });

  test('carrito vacío y checkout sin productos redirige al carrito', async () => {
    const cart = await es(request(app).get('/carrito'));
    expect(cart.text).toContain('Tu carrito está vacío');
    const co = await es(request(app).get('/checkout'));
    expect(co.status).toBe(303);
    expect(co.headers.location).toBe('/carrito');
  });

  test('demo XSS: caso B escapado y caso A aislado en iframe con sandbox', async () => {
    const res = await es(request(app).get('/demo/xss').query({ payload: '<svg onload=alert(1)>' }));
    expect(res.status).toBe(200);
    expect(res.text).toContain('<ul class="xss__render" data-xss-safe>');
    expect(res.text).toContain('&lt;svg onload&#x3D;alert(1)&gt;');
    expect(res.text).not.toContain('<svg onload=alert(1)>');
    expect(res.text).toMatch(/<iframe class="xss__frame" src="\/demo\/xss\/vulnerable\?[^"]+" sandbox="allow-scripts"/);
    const vuln = await request(app).get('/demo/xss/vulnerable');
    expect(vuln.headers['content-security-policy']).toContain('sandbox allow-scripts');
    expect(vuln.text).toContain('.innerHTML = `');
  });
});
