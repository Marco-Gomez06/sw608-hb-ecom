// Resuelve idioma y moneda: ?lang= / ?currency= (se persisten en cookie y se
// redirige a la URL limpia) -> cookie -> Accept-Language -> valor por defecto.
const config = require('../config');
const i18n = require('../../shared/i18n');
const { CURRENCIES } = require('../services/pricingService');

const ONE_YEAR = 365 * 24 * 60 * 60 * 1000;
const cookieOpts = () => ({ maxAge: ONE_YEAR, sameSite: 'lax', httpOnly: false, secure: config.cookieSecure, path: '/' });

module.exports = function preferences(req, res, next) {
  const qLang = typeof req.query.lang === 'string' ? req.query.lang : null;
  const qCurrency = typeof req.query.currency === 'string' ? req.query.currency.toUpperCase() : null;
  let changed = false;
  if (qLang && i18n.LANGUAGES.includes(qLang)) {
    res.cookie('lang', qLang, cookieOpts());
    req.cookies.lang = qLang;
    changed = true;
  }
  if (qCurrency && CURRENCIES.includes(qCurrency)) {
    res.cookie('currency', qCurrency, cookieOpts());
    req.cookies.currency = qCurrency;
    changed = true;
  }
  req.lang = i18n.LANGUAGES.includes(req.cookies.lang) ? req.cookies.lang
    : i18n.fromAcceptLanguage(req.headers['accept-language']) || config.defaultLang;
  req.currency = CURRENCIES.includes(req.cookies.currency) ? req.cookies.currency : config.defaultCurrency;
  req.now = Date.now();
  res.locals.prefs = { lang: req.lang, currency: req.currency, now: req.now };

  // Las páginas HTML se redirigen a la URL sin ?lang/?currency (URL canónica).
  if (changed && req.method === 'GET' && !req.path.startsWith('/api/')) {
    const url = new URL(req.originalUrl, 'http://local');
    url.searchParams.delete('lang');
    url.searchParams.delete('currency');
    return res.redirect(303, url.pathname + url.search);
  }
  return next();
};
