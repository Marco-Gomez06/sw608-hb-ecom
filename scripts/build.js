// Build completo: 1) precompila plantillas  2) empaqueta el cliente.
const { build } = require('./build-templates');
const { buildClient } = require('./build-client');

(async () => {
  try {
    build();
    await buildClient();
  } catch (err) {
    console.error('[build] ' + err.message);
    process.exit(1);
  }
})();
