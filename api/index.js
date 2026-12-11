// Entrada serverless para Vercel: reutiliza la misma app Express que `npm start`.
// La conexión a MongoDB se abre una vez por instancia y se reutiliza entre solicitudes.
const config = require('../src/server/config');
const db = require('../src/server/config/db');
const { createApp } = require('../src/server/app');
const { getRenderer } = require('../src/server/view/renderer');

let app = null;

// Con SEED_IF_EMPTY=true se carga el dataset semilla si la base está vacía o inconsistente
// (productos que apuntan a categorías inexistentes). Evita ejecutar `npm run seed` contra Atlas
// desde una PC. Varias instancias pueden arrancar a la vez: un documento de bloqueo con _id único
// por despliegue garantiza que solo una de ellas ejecute el seed.
async function seedIfEmpty() {
  if (process.env.SEED_IF_EMPTY !== 'true') return;
  const mongoose = require('mongoose');
  const Product = require('../src/server/models/Product');
  const Category = require('../src/server/models/Category');
  const catIds = await Category.distinct('_id');
  const healthy = catIds.length > 0 && await Product.exists({}) && !(await Product.exists({ category: { $nin: catIds } }));
  if (healthy) return;
  const lockId = 'seed:' + (process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL || 'local');
  try {
    await mongoose.connection.collection('seedlocks').insertOne({ _id: lockId, at: new Date() });
  } catch (err) {
    if (err.code === 11000) return; // otra instancia ya está cargando los datos
    throw err;
  }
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
