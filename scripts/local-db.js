'use strict';
// MongoDB local persistente para desarrollo sin instalar MongoDB ni Docker.
// Uso: npm run db   (dejar corriendo en una terminal aparte)
const path = require('path');
const fs = require('fs');
const { MongoMemoryServer } = require('mongodb-memory-server');

const dbPath = path.join(__dirname, '..', '.data', 'mongo');
fs.mkdirSync(dbPath, { recursive: true });

(async () => {
  const mongod = await MongoMemoryServer.create({
    instance: { port: 27017, ip: '127.0.0.1', dbPath, storageEngine: 'wiredTiger' },
  });
  console.log(`[db] MongoDB listo en ${mongod.getUri()} (datos en ${dbPath})`);
  const stop = async () => { await mongod.stop(); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})().catch((e) => { console.error('[db] error:', e.message); process.exit(1); });
