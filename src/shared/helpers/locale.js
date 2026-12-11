// Utilidades de presentación compartidas por los helpers (servidor y navegador).
// No contienen lógica de negocio: solo resuelven el idioma/moneda del contexto de render.
const LOCALES = { es: 'es-PE', en: 'en-US' };
const DEFAULT_LANG = 'es';
const DEFAULT_CURRENCY = 'PEN';

function rootOf(options) {
  return (options && options.data && options.data.root) || {};
}

function langOf(options) {
  const hashLang = options && options.hash && options.hash.lang;
  const lang = hashLang || rootOf(options).lang;
  return LOCALES[lang] ? lang : DEFAULT_LANG;
}

function localeOf(options) {
  return LOCALES[langOf(options)];
}

function currencyOf(options) {
  const c = rootOf(options).currency;
  return c === 'USD' || c === 'PEN' ? c : DEFAULT_CURRENCY;
}

// Un helper invocado sin argumentos posicionales recibe `options` como primer parámetro.
function isOptions(value) {
  return Boolean(value && typeof value === 'object' && 'hash' in value && 'data' in value);
}

module.exports = { LOCALES, DEFAULT_LANG, DEFAULT_CURRENCY, rootOf, langOf, localeOf, currencyOf, isOptions };
