// Bundle del navegador con esbuild: incluye el RUNTIME de Handlebars, el módulo de
// plantillas precompiladas (el mismo que usa el servidor), los helpers y el i18n
// compartidos. Resultado: public/js/app.js
const path = require('path');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const production = process.env.NODE_ENV === 'production' || process.argv.includes('--minify');

const options = {
  entryPoints: [path.join(ROOT, 'src/client/main.js')],
  bundle: true,
  format: 'iife',
  target: ['es2019'],
  platform: 'browser',
  outfile: path.join(ROOT, 'public/js/app.js'),
  sourcemap: production ? false : 'linked',
  minify: production,
  legalComments: 'none',
  define: { 'process.env.NODE_ENV': JSON.stringify(production ? 'production' : 'development') },
  logLevel: 'warning',
  metafile: true,
};

async function buildClient(extra = {}) {
  const result = await esbuild.build(Object.assign({}, options, extra));
  const out = result.metafile.outputs[Object.keys(result.metafile.outputs).find((k) => k.endsWith('app.js'))];
  console.log('[client] public/js/app.js ' + (out.bytes / 1024).toFixed(1) + ' KB' + (production ? ' (minificado)' : ''));
  return result;
}

if (require.main === module) {
  buildClient().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

module.exports = { buildClient, options };
