// Entrada serverless para Vercel: reutiliza la misma app Express que `npm start`.
// La conexión a MongoDB se abre una vez por instancia y se reutiliza entre solicitudes.
const config = require('../src/server/config');
const db = require('../src/server/config/db');
const { createApp } = require('../src/server/app');
const { getRenderer } = require('../src/server/view/renderer');

let app = null;

// Con SEED_IF_EMPTY=true, la primera instancia carga el dataset semilla si la base está vacía
// (evita tener que ejecutar `npm run seed` contra Atlas desde una PC).
async function seedIfEmpty() {
  if (process.env.SEED_IF_EMPTY !== 'true') return;
  const Product = require('../src/server/models/Product');
  if (await Product.estimatedDocumentCount() > 0) return;
  const { seed } = require('../scripts/seed');
  await seed({ log: console.log });
}
let connecting = null;

function ready() {
  if (db.isConnected() && app) return Promise.resolve(app);
  if (!connecting) {
    connecting = (async () => {
      getRenderer();
      await db.connect(config.mongoUri);
      await seedIfEmpty();
      app = app || createApp();
      return app;
    })().finally(() => { connecting = null; });
  }
  return connecting;
}

module.exports = async function handler(req, res) {
  try {
    const instance = await ready();
    return instance(req, res);
  } catch (err) {
    console.error('[vercel]', err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Servicio no disponible: no se pudo conectar a la base de datos.');
  }
};
