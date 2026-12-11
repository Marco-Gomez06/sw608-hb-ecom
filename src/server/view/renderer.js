// Renderer del servidor: usa el RUNTIME de Handlebars (sin compilador) y el módulo
// de plantillas precompiladas en build. Nunca se compila una plantilla por solicitud:
// las funciones compiladas se cargan una sola vez al iniciar y quedan en memoria (caché).
const path = require('path');
const fs = require('fs');
const Handlebars = require('handlebars/runtime');
const i18n = require('../../shared/i18n');
const { createRenderer } = require('../../shared/render');

const BUILD_DIR = path.join(__dirname, '../../../build');
const PRECOMPILED = path.join(BUILD_DIR, 'templates.precompiled.js');

let renderer = null;

function load() {
  if (!fs.existsSync(PRECOMPILED)) {
    throw new Error('No existe ' + path.relative(process.cwd(), PRECOMPILED) + '. Ejecute "npm run build" antes de iniciar el servidor.');
  }
  return createRenderer({ Handlebars, precompiled: require(PRECOMPILED), i18n });
}

function getRenderer() {
  if (!renderer) renderer = load();
  return renderer;
}

function manifest() {
  const file = path.join(BUILD_DIR, 'manifest.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

module.exports = { getRenderer, manifest, PRECOMPILED };
