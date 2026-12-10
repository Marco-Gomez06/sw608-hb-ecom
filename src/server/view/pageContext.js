// Construye el contexto común de todas las páginas y expone res.renderPage().
const { getRenderer } = require('./renderer');
const cartService = require('../services/cartService');
const i18n = require('../../shared/i18n');
const fnv1a = require('../../shared/hash');

const LANGUAGES = [{ code: 'es', label: 'Español', short: 'ES' }, { code: 'en', label: 'English', short: 'EN' }];
const CURRENCIES = [{ code: 'PEN', label: 'S/ PEN' }, { code: 'USD', label: '$ USD' }];

function withParam(originalUrl, key, value) {
  const url = new URL(originalUrl, 'http://local');
  url.searchParams.delete('iso');
  url.searchParams.set(key, value);
  return url.pathname + url.search;
}

async function cartCount(req) {
  if (!req.cartId) return 0;
  const { totals } = await cartService.getCart(req.cartId);
  return totals.count;
}

async function buildContext(req, page, ctx) {
  const { lang, currency, now } = req.res.locals.prefs || { lang: i18n.DEFAULT_LANG, currency: 'PEN', now: Date.now() };
  let count = 0;
  try {
    count = await cartCount(req);
  } catch (err) {
    // La cabecera no debe impedir mostrar una página de error si la BD falla.
    if (page !== 'error') throw err;
    console.error('[view] no se pudo leer el carrito para la cabecera:', err.message);
  }
  const base = {
    lang, currency, now, page,
    languages: LANGUAGES.map((l) => Object.assign({ active: l.code === lang, url: withParam(req.originalUrl, 'lang', l.code) }, l)),
    currencies: CURRENCIES.map((c) => Object.assign({ active: c.code === currency, url: withParam(req.originalUrl, 'currency', c.code) }, c)),
    cartBadge: { count },
    nav: { [page]: true },
  };
  const context = Object.assign(base, ctx);
  context.state = { page, lang, currency, now };

  // Modo de verificación isomórfica (?iso=1): el servidor envía el contexto de una
  // región y el hash del HTML que generó para ella; el navegador vuelve a ejecutar
  // la misma plantilla y compara, SIN reemplazar el DOM.
  if (ctx.iso && req.query.iso === '1') {
    const renderer = getRenderer();
    const partialCtx = Object.assign({}, ctx.iso.context, { lang, currency, now });
    const html = renderer.renderPartial(ctx.iso.partial, partialCtx);
    context.state.iso = { region: ctx.iso.region, partial: ctx.iso.partial, hash: fnv1a(html), length: html.length, context: ctx.iso.context };
  }
  delete context.iso;
  return context;
}

function install(req, res, next) {
  res.renderPage = async (page, ctx = {}) => {
    try {
      const context = await buildContext(req, page, ctx);
      const html = getRenderer().renderPage(page, context);
      res.type('html').send(html);
    } catch (err) {
      if (page === 'error') {
        console.error('[view] fallo al renderizar la página de error:', err);
        res.status(500).type('text').send('Internal Server Error');
      } else {
        next(err);
      }
    }
  };
  next();
}

module.exports = { install, buildContext, withParam };
