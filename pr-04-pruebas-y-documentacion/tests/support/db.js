// MongoDB REAL para pruebas de integración (mongodb-memory-server levanta un mongod).
const { MongoMemoryServer } = require('mongodb-memory-server');
const db = require('../../src/server/config/db');
const { seed } = require('../../scripts/seed');

let server;
const quiet = { info() {}, warn() {}, error() {} };

async function startDb({ withSeed = true } = {}) {
  server = await MongoMemoryServer.create();
  await db.connect(server.getUri('hb_ecom_test'), { log: quiet });
  if (withSeed) await seed({ reset: true, log: () => {} });
}

async function stopDb() {
  await db.disconnect();
  if (server) await server.stop();
}

module.exports = { startDb, stopDb };
