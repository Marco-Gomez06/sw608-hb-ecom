// i18n compartido (servidor + navegador). Los diccionarios JSON se importan aquí
// mismo: en Node con require() y en el navegador los incluye el bundle (esbuild).
const es = require('../locales/es.json');
const en = require('../locales/en.json');

const DEFAULT_LANG = 'es';
const dictionaries = { es, en };
const LANGUAGES = Object.keys(dictionaries);
const pluralRules = {};
const missing = new Set();

function lookup(dict, key) {
  return key.split('.').reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), dict);
}

function interpolate(text, params) {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (
    params[name] === undefined || params[name] === null ? match : String(params[name])
  ));
}

function resolveLang(lang) {
  return LANGUAGES.includes(lang) ? lang : DEFAULT_LANG;
}

function pluralize(value, lang, count) {
  if (!value || typeof value !== 'object' || typeof count !== 'number') return value;
  if (!pluralRules[lang]) pluralRules[lang] = new Intl.PluralRules(lang);
  const form = count === 0 && value.zero ? 'zero' : pluralRules[lang].select(count);
  return value[form] !== undefined ? value[form] : value.other;
}

function onMissing(lang, key) {
  const id = lang + ':' + key;
  if (!missing.has(id)) {
    missing.add(id);
    if (typeof console !== 'undefined' && process.env.NODE_ENV !== 'test') {
      console.warn('[i18n] clave inexistente: ' + id);
    }
  }
}

// t(lang, "catalog.results", { count: 3 })
// - busca en el idioma pedido, luego en el idioma por defecto;
// - si la clave no existe en ninguno devuelve la clave (visible y fácil de detectar).
function t(lang, key, params) {
  if (typeof key !== 'string' || key === '') return '';
  const code = resolveLang(lang);
  const count = params && params.count !== undefined ? Number(params.count) : undefined;
  let value = pluralize(lookup(dictionaries[code], key), code, count);
  if (typeof value !== 'string' && code !== DEFAULT_LANG) {
    value = pluralize(lookup(dictionaries[DEFAULT_LANG], key), DEFAULT_LANG, count);
  }
  if (typeof value !== 'string') {
    onMissing(code, key);
    return key;
  }
  return interpolate(value, params);
}

function has(lang, key) {
  const v = lookup(dictionaries[resolveLang(lang)], key);
  return typeof v === 'string' || Boolean(v && typeof v === 'object' && typeof v.other === 'string');
}

// Negociación de idioma a partir de la cabecera Accept-Language.
function fromAcceptLanguage(header) {
  if (typeof header !== 'string') return null;
  const prefs = header.split(',').map((part) => {
    const [tag, q] = part.trim().split(';q=');
    return { lang: tag.slice(0, 2).toLowerCase(), q: q ? Number(q) : 1 };
  }).sort((a, b) => b.q - a.q);
  const match = prefs.find((p) => LANGUAGES.includes(p.lang));
  return match ? match.lang : null;
}

module.exports = {
  DEFAULT_LANG, LANGUAGES, t, has, resolveLang, fromAcceptLanguage,
  missingKeys: () => Array.from(missing),
};
