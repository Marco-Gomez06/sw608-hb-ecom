// Manejo centralizado de errores: JSON para /api, páginas Handlebars para el resto.
const AppError = require('../errors/AppError');
const i18n = require('../../shared/i18n');

// Los parámetros { es, en } (p. ej. nombres de producto) se resuelven al idioma activo.
function localizeParams(params, lang) {
  const out = {};
  Object.keys(params || {}).forEach((k) => {
    const v = params[k];
    out[k] = v && typeof v === 'object' && 'es' in v ? v[lang] || v.es : v;
  });
  return out;
}

// Traduce { campo: claveI18n } a { campo: mensaje }.
function translateDetails(details, lang) {
  if (!details) return undefined;
  return Object.fromEntries(Object.entries(details).map(([field, key]) => [
    field, i18n.t(lang, key, { min: field === 'fullName' ? 3 : 5, max: 80 }),
  ]));
}

function normalize(err) {
  if (err instanceof AppError) return err;
  if (err && err.type === 'entity.parse.failed') return AppError.badRequest();
  if (err && err.type === 'entity.too.large') return new AppError(413, 'errors.invalidRequest');
  if (err && err.name === 'CastError') return AppError.badRequest();
  if (err && err.name === 'ValidationError') return new AppError(422, 'errors.validation');
  if (err && /^Mongo(Server(Selection)?|NotConnected|Network)Error$/.test(err.name)) {
    return new AppError(503, 'errors.database');
  }
  return null;
}

function notFound(req, _res, next) {
  next(AppError.notFound(req.path.startsWith('/api/') ? 'errors.notFound' : 'errors.notFoundTitle'));
}

function errorHandler(err, req, res, _next) {
  const known = normalize(err);
  const status = known ? known.status : 500;
  if (!known || status >= 500) {
    console.error('[error]', req.method, req.originalUrl, err && err.stack ? err.stack : err);
  }
  if (res.headersSent) return res.end();
  const lang = req.lang || i18n.DEFAULT_LANG;
  const code = known ? known.code : 'errors.generic';
  const message = i18n.t(lang, code, localizeParams(known && known.params, lang));

  if (req.originalUrl.startsWith('/api/')) {
    return res.status(status).json({ error: { status, code, message, details: translateDetails(known && known.details, lang) } });
  }
  return res.status(status).renderPage(status === 404 ? 'not-found' : 'error', {
    titleKey: status === 404 ? 'errors.notFoundTitle' : 'errors.serverTitle',
    error: { status, message },
  });
}

module.exports = { notFound, errorHandler, localizeParams, translateDetails, normalize };
