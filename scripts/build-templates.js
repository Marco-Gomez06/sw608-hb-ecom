// M1: PRECOMPILACIÓN de plantillas Handlebars en tiempo de build.
//
// Lee src/views/{layouts,partials,templates}/*.hbs, compila cada una UNA sola vez con
// Handlebars.precompile() y genera build/templates.precompiled.js: un módulo CommonJS
// que el servidor (require) y el navegador (bundle esbuild) cargan con el RUNTIME de
// Handlebars. En ejecución nunca se llama a Handlebars.compile().
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Handlebars = require('handlebars');
const { HELPER_NAMES } = require('../src/shared/helpers');

const ROOT = path.join(__dirname, '..');
const VIEWS = path.join(ROOT, 'src/views');
const OUT_DIR = path.join(ROOT, 'build');
const LEVELS = ['layouts', 'partials', 'templates']; // nivel 1, 2 y 3

const OPTIONS = {
  preventIndent: true, // los partials no se re-indentan: HTML idéntico solo o embebido
  knownHelpers: Object.fromEntries(HELPER_NAMES.map((n) => [n, true])),
};

function listTemplates(level) {
  const dir = path.join(VIEWS, level);
  return fs.readdirSync(dir).filter((f) => f.endsWith('.hbs')).sort()
    .map((file) => ({ name: path.basename(file, '.hbs'), file: path.join(dir, file) }));
}

function build({ outDir = OUT_DIR, quiet = false } = {}) {
  const started = Date.now();
  const manifest = { generatedAt: new Date().toISOString(), handlebars: Handlebars.VERSION, options: { preventIndent: true }, levels: {} };
  const sections = [];
  for (const level of LEVELS) {
    manifest.levels[level] = {};
    const entries = listTemplates(level).map(({ name, file }) => {
      const source = fs.readFileSync(file, 'utf8');
      let spec;
      try {
        spec = Handlebars.precompile(source, OPTIONS);
      } catch (err) {
        throw new Error('Error de sintaxis Handlebars en ' + path.relative(ROOT, file).replace(/\\/g, '/') + ':\n' + err.message);
      }
      manifest.levels[level][name] = {
        source: path.relative(ROOT, file).replace(/\\/g, '/'),
        sha1: crypto.createHash('sha1').update(source).digest('hex').slice(0, 12),
        sourceBytes: Buffer.byteLength(source),
        compiledBytes: Buffer.byteLength(spec),
      };
      return '    ' + JSON.stringify(name) + ': hb.template(' + spec + ')';
    });
    sections.push('  ' + level + ': {\n' + entries.join(',\n') + '\n  }');
  }
  const code = [
    '// ARCHIVO GENERADO por scripts/build-templates.js. No editar a mano.',
    '// Plantillas Handlebars precompiladas (handlebars ' + Handlebars.VERSION + ').',
    '/* eslint-disable */',
    'module.exports = function (hb) {',
    '  return {',
    sections.join(',\n'),
    '  };',
    '};',
    '',
  ].join('\n');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'templates.precompiled.js'), code);
  manifest.bundleBytes = Buffer.byteLength(code);
  manifest.count = LEVELS.reduce((n, l) => n + Object.keys(manifest.levels[l]).length, 0);
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  if (!quiet) {
    const counts = LEVELS.map((l) => l + '=' + Object.keys(manifest.levels[l]).length).join(' ');
    console.log('[templates] ' + manifest.count + ' plantillas precompiladas (' + counts + ') -> build/templates.precompiled.js ' +
      (manifest.bundleBytes / 1024).toFixed(1) + ' KB en ' + (Date.now() - started) + ' ms');
  }
  return manifest;
}

if (require.main === module) {
  try {
    build();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

module.exports = { build, LEVELS, OPTIONS };
