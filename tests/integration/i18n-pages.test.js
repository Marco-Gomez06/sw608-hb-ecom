// Integración: preferencias de idioma y moneda (middleware de preferencias) en páginas y API.
// ?lang=en y Accept-Language ya se prueban en tests/integration/pages.test.js.
const request = require('supertest');
const { createApp } = require('../../src/server/app');
const { startDb, stopDb } = require('../support/db');

let app;
beforeAll(async () => { await startDb(); app = createApp(); });
afterAll(stopDb);

const prices = (html) => [...html.matchAll(/price__now">([^<]+)</g)].map((m) => m[1]);

describe('idioma y moneda', () => {
  test('?currency=USD guarda la cookie, redirige a la URL limpia y el catálogo sale en dólares', async () => {
    const agent = request.agent(app);
    const r1 = await agent.get('/productos?currency=USD&category=audio');
    expect(r1.status).toBe(303);
    expect(r1.headers.location).toBe('/productos?category=audio');
    expect(r1.headers['set-cookie'].join(';')).toMatch(/currency=USD/);
    expect(r1.headers['set-cookie'].join(';')).not.toMatch(/lang=/);

    const r2 = await agent.get('/productos?category=audio');
    expect(r2.text).toContain('<html lang="es">'); // solo cambió la moneda
    const shown = prices(r2.text);
    expect(shown.length).toBeGreaterThan(0);
    // El dólar usa el formato de EE. UU. también en español: "$106.40", sin espacio.
    shown.forEach((p) => expect(p).toMatch(/^\$[\d,.]+$/));
    expect(shown).toContain('$106.40'); // S/ 399 / 3.75
  });

  test('idioma no soportado (?lang=fr o cookie lang=fr): la página sale en español', async () => {
    const q = await request(app).get('/productos?lang=fr');
    expect(q.status).toBe(200); // no se persiste ni se redirige
    expect(q.headers['set-cookie']).toBeUndefined();
    expect(q.text).toContain('<html lang="es">');
    expect(q.text).toContain('36 productos');

    const c = await request(app).get('/').set('Cookie', 'lang=fr');
    expect(c.text).toContain('<html lang="es">');
  });

  test('moneda no soportada (?currency=EUR): se mantiene PEN', async () => {
    const res = await request(app).get('/productos?currency=EUR&category=audio');
    expect(res.status).toBe(200);
    expect(res.headers['set-cookie']).toBeUndefined();
    prices(res.text).forEach((p) => expect(p).toMatch(/^S\/ [\d,.]+$/));
    const api = await request(app).get('/api/products').set('Cookie', 'currency=EUR');
    expect(api.body.meta.currency).toBe('PEN');
  });

  test('la API respeta las mismas cookies: meta en inglés y precios en dólares', async () => {
    const res = await request(app).get('/api/products?category=audio&sort=priceDesc').set('Cookie', 'lang=en; currency=USD');
    expect(res.status).toBe(200);
    expect(res.body.meta).toMatchObject({ lang: 'en', currency: 'USD' });
    const anc = res.body.data.products.find((p) => p.slug === 'audifonos-inalambricos-anc');
    expect(anc.name).toBe('Wireless noise-cancelling headphones');
    expect(anc.price).toBe(106.4);
  });
});
