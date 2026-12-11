// Conexión a MongoDB con manejo explícito de errores y eventos.
const os = require('os');
const mongoose = require('mongoose');

mongoose.set('strictQuery', true);

async function connect(uri, { log = console } = {}) {
  if (!uri) throw new Error('MONGO_URI no está definido (ver .env.example)');
  mongoose.connection.on('disconnected', () => log.warn('[mongo] desconectado'));
  mongoose.connection.on('reconnected', () => log.info('[mongo] reconectado'));
  mongoose.connection.on('error', (err) => log.error('[mongo] error:', err.message));
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      // El driver 7 carga 'os' con import() dinámico, que falla dentro de Jest (CommonJS)
      // y deja vacío el handshake. Inyectarlo explícitamente funciona en todos los entornos.
      runtimeAdapters: { os },
    });
  } catch (err) {
    throw new Error('No se pudo conectar a MongoDB en ' + uri.replace(/\/\/[^@]*@/, '//***@') + ': ' + err.message);
  }
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  return mongoose.connection;
}

async function disconnect() {
  await mongoose.disconnect();
}

function isConnected() {
  return mongoose.connection.readyState === 1;
}

module.exports = { connect, disconnect, isConnected };
