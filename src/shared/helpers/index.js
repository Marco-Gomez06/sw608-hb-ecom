// Registro ÚNICO de helpers, compartido por servidor (Express) y navegador (bundle).
// Recibe la instancia de Handlebars (runtime) y el módulo i18n para no depender de
// variables globales: así el mismo código corre en Node y en el navegador.
const formatCurrency = require('./formatCurrency');
const relativeDate = require('./relativeDate');
const ratingStars = require('./ratingStars');
const truncateSafe = require('./truncateSafe');
const stockBadge = require('./stockBadge');
const t = require('./t');
const formatDate = require('./formatDate');
const { eq, json, safeUrl, concat } = require('./utils');

function buildHelpers(Handlebars, i18n) {
  return {
    // Requeridos por la tarjeta del proyecto
    formatCurrency,
    relativeDate,
    ratingStars: ratingStars(Handlebars, i18n),
    truncateSafe,
    stockBadge: stockBadge(Handlebars, i18n),
    t: t(i18n),
    // Complementarios
    formatDate,
    safeUrl,
    eq,
    concat,
    json,
  };
}

function registerHelpers(Handlebars, i18n) {
  if (!Handlebars || typeof Handlebars.registerHelper !== 'function') {
    throw new TypeError('registerHelpers: se requiere una instancia de Handlebars');
  }
  if (!i18n || typeof i18n.t !== 'function') {
    throw new TypeError('registerHelpers: se requiere el módulo i18n');
  }
  const helpers = buildHelpers(Handlebars, i18n);
  Handlebars.registerHelper(helpers);
  return Object.keys(helpers);
}

module.exports = registerHelpers;
module.exports.HELPER_NAMES = ['formatCurrency', 'relativeDate', 'ratingStars', 'truncateSafe', 'stockBadge', 't', 'formatDate', 'safeUrl', 'eq', 'concat', 'json'];
