// Integración: casos borde de búsqueda y filtros en GET /api/products.
const request = require('supertest');
const { createApp } = require('../../src/server/app');
const { startDb, stopDb } = require('../support/db');

let app;
beforeAll(async () => { await startDb(); app = createApp(); });
afterAll(stopDb);

describe('GET /api/products (casos borde)', () => {
  test('escapa caracteres especiales de regex en q sin fallar', async () => {
    for (const q of ['(.*', '[a-']) {
      const res = await request(app).get('/api/products').query({ q });
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.products)).toBe(true);
      expect(res.body.data.total).toBe(0);
    }
  });

  test('rango de precio invertido (minPrice > maxPrice) ignora maxPrice', async () => {
    const inverted = await request(app).get('/api/products').query({ minPrice: 500, maxPrice: 10 });
    const onlyMin = await request(app).get('/api/products').query({ minPrice: 500 });
    expect(inverted.status).toBe(200);
    expect(inverted.body.data.total).toBe(onlyMin.body.data.total);
    expect(inverted.body.data.products.map((p) => p.id)).toEqual(onlyMin.body.data.products.map((p) => p.id));
  });

  test('orden inválido (sort=$where) cae en relevance', async () => {
    const invalid = await request(app).get('/api/products').query({ sort: '$where' });
    const relevance = await request(app).get('/api/products').query({ sort: 'relevance' });
    expect(invalid.status).toBe(200);
    expect(invalid.body.data.products.map((p) => p.id)).toEqual(relevance.body.data.products.map((p) => p.id));
  });

  test('página fuera de rango (page=99999) responde 200 con lista vacía', async () => {
    const res = await request(app).get('/api/products').query({ page: 99999 });
    expect(res.status).toBe(200);
    expect(res.body.data.products).toEqual([]);
    expect(res.body.data.total).toBe(36);
  });

  test('categoría con caracteres raros (category=../etc) ignora el filtro', async () => {
    const res = await request(app).get('/api/products').query({ category: '../etc' });
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(36);
    expect(res.body.data.products.length).toBe(12);
  });
});
