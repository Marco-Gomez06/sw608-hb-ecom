// Modo desarrollo: build inicial, recompilación al cambiar .hbs / código compartido /
// cliente, y reinicio automático del servidor (node --watch detecta el nuevo build).
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { build } = require('./build-templates');
const { buildClient } = require('./build-client');

const ROOT = path.join(__dirname, '..');
const WATCH = ['src/views', 'src/shared', 'src/client', 'src/locales'].map((d) => path.join(ROOT, d));

async function rebuild(reason) {
  try {
    if (reason) console.log('[dev] cambio en ' + reason + ' -> recompilando');
    build();
    await buildClient();
  } catch (err) {
    console.error('[dev] error de build: ' + err.message);
  }
}

(async () => {
  await rebuild();
  let timer = null;
  WATCH.forEach((dir) => fs.watch(dir, { recursive: true }, (_event, file) => {
    clearTimeout(timer);
    timer = setTimeout(() => rebuild(path.relative(ROOT, path.join(dir, String(file)))), 120);
  }));
  const server = spawn(process.execPath, ['--watch', '--watch-path=src/server', '--watch-path=build', 'src/server/app.js'], { cwd: ROOT, stdio: 'inherit' });
  const stop = () => { server.kill(); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})();
