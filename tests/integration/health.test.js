// Integración: endpoint de salud GET /health con estado de MongoDB.
const mongoose = require('mongoose');
const request = require('supertest');
const { createApp } = require('../../src/server/app');
const { startDb, stopDb } = require('../support/db');

let app;
beforeAll(async () => { await startDb(); app = createApp(); });
afterAll(stopDb);

describe('GET /health', () => {
  test('responde 200 JSON con db up cuando MongoDB está conectado', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({ status: 'ok', db: 'up' });
  });

  test('responde 503 JSON con db down cuando MongoDB no está conectado', async () => {
    Object.defineProperty(mongoose.connection, 'readyState', { value: 0, configurable: true });
    try {
      const res = await request(app).get('/health');
      expect(res.status).toBe(503);
      expect(res.headers['content-type']).toMatch(/application\/json/);
      expect(res.body).toEqual({ status: 'degraded', db: 'down' });
    } finally {
      delete mongoose.connection.readyState;
    }
  });
});
