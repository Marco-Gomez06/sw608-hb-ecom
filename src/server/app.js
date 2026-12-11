// Punto de entrada del servidor Express.
const path = require('path');
const express = require('express');
const config = require('./config');
const db = require('./config/db');
const pages = require('./routes/pages');
const api = require('./routes/api');
const health = require('./routes/health');
const cookies = require('./middleware/cookies');
const preferences = require('./middleware/preferences');
const cartId = require('./middleware/cartId');
const { securityHeaders } = require('./middleware/security');
const { notFound, errorHandler } = require('./middleware/errors');
const pageContext = require('./view/pageContext');
const { getRenderer } = require('./view/renderer');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(securityHeaders);
  app.use(express.static(path.join(__dirname, '../../public'), {
    maxAge: config.env === 'production' ? '7d' : 0,
  }));
  app.use(express.json({ limit: '20kb' }));
  app.use(express.urlencoded({ extended: false, limit: '20kb' }));
  app.use(cookies);
  app.use(preferences);
  app.use(cartId);
  app.use(pageContext.install);
  app.use('/health', health);
  app.use('/api', api);
  app.use('/', pages);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

async function start() {
  getRenderer(); // falla rápido si las plantillas no fueron precompiladas
  await db.connect(config.mongoUri);
  console.log('[mongo] conectado');
  const app = createApp();
  return new Promise((resolve) => {
    const server = app.listen(config.port, () => {
      console.log('HB-ECOM en http://localhost:' + config.port);
      resolve(server);
    });
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('[inicio]', err.message);
    process.exit(1);
  });
}

module.exports = { createApp, start };
