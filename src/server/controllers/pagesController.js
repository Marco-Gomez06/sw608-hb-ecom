// Controladores de páginas: coordinan servicio -> presenter -> plantilla.
// No generan HTML: arman el contexto y delegan en el DSL (res.renderPage).
const path = require('path');
const catalogService = require('../services/catalogService');
const cartService = require('../services/cartService');
const checkoutService = require('../services/checkoutService');
const { getRenderer } = require('../view/renderer');
const presenters = require('../presenters');
const AppError = require('../errors/AppError');
const { localizeParams, translateDetails } = require('../middleware/errors');
const i18n = require('../../shared/i18n');
const config = require('../config');
const { toCurrency } = require('../services/pricingService');

const prefsOf = (res) => res.locals.prefs;
const crumbs = (...items) => [{ labelKey: 'breadcrumbs.home', url: '/' }].concat(items);

async function home(req, res) {
  const prefs = prefsOf(res);
  const data = await catalogService.getHome();
  await res.renderPage('home', {
    featured: data.featured.map((p) => presenters.productCard(p, prefs)),
    newest: data.newest.map((p) => presenters.productCard(p, prefs)),
    categories: data.categories.map((c) => presenters.category(c, prefs)),
    freeShippingFrom: toCurrency(config.freeShippingThreshold, prefs.currency),
  });
}

async function catalog(req, res) {
  const prefs = prefsOf(res);
  const result = await catalogService.listProducts(catalogService.parseQuery(req.query), { currency: prefs.currency });
  const vm = presenters.catalog(result, prefs);
  await res.renderPage('catalog', {
    titleKey: 'catalog.title',
    breadcrumbs: crumbs({ labelKey: 'catalog.title' }),
    catalog: vm,
    iso: { region: 'catalog-results', partial: 'catalog-results', context: vm },
  });
}

// Errores de formularios sin JS (?error=stock&available=2): solo códigos de una lista blanca.
const FORM_ERRORS = { stock: 'errors.stock', quantity: 'validation.quantity', notFound: 'errors.productNotFound' };

async function product(req, res) {
  const prefs = prefsOf(res);
  const { product: p, related } = await catalogService.getProductDetail(req.params.slug);
  const vm = presenters.productDetail(p, related, prefs);
  const errorKey = FORM_ERRORS[req.query.error];
  await res.renderPage('product', {
    title: vm.name,
    breadcrumbs: crumbs({ labelKey: 'catalog.title', url: '/productos' }, vm.category && { label: vm.category.name, url: vm.category.url }, { label: vm.name }).filter(Boolean),
    product: vm,
    alert: errorKey ? { type: 'error', message: i18n.t(prefs.lang, errorKey, { name: vm.name, available: p.stock }) } : null,
  });
}

async function cart(req, res) {
  const prefs = prefsOf(res);
  const vm = presenters.cart(await cartService.getCart(req.cartId), prefs);
  const errorKey = FORM_ERRORS[req.query.error];
  await res.renderPage('cart', {
    titleKey: 'cart.title',
    breadcrumbs: crumbs({ labelKey: 'cart.title' }),
    cart: vm,
    alert: errorKey ? { type: 'error', message: i18n.t(prefs.lang, errorKey, { name: '', available: '' }) } : null,
    iso: { region: 'cart-content', partial: 'cart-content', context: vm },
  });
}

// POST /carrito/items (formulario sin JavaScript)
async function cartAddForm(req, res) {
  const cartId = req.ensureCartId();
  try {
    await cartService.addItem(cartId, req.body.productId, req.body.qty || '1');
    res.redirect(303, '/carrito');
  } catch (err) {
    if (!(err instanceof AppError) || !req.body.slug || !/^[a-z0-9-]+$/.test(req.body.slug)) throw err;
    const code = err.code === 'errors.stock' ? 'stock' : err.code === 'validation.quantity' ? 'quantity' : 'notFound';
    res.redirect(303, '/productos/' + req.body.slug + '?error=' + code);
  }
}

// POST /carrito/items/:productId (actualizar o eliminar, formulario sin JavaScript)
async function cartUpdateForm(req, res) {
  const cartId = req.ensureCartId();
  try {
    if (req.body.action === 'remove') await cartService.removeItem(cartId, req.params.productId);
    else await cartService.updateItem(cartId, req.params.productId, req.body.qty);
    res.redirect(303, '/carrito');
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    res.redirect(303, '/carrito?error=' + (err.code === 'errors.stock' ? 'stock' : 'quantity'));
  }
}

// Campos que se devuelven al formulario tras un error (nunca datos de tarjeta).
const SAFE_FIELDS = ['fullName', 'email', 'phone', 'address', 'district', 'city', 'reference', 'paymentMethod', 'cardHolder', 'yapePhone'];

async function renderCheckout(req, res, { values = {}, errors = null, alert = null, status = 200 } = {}) {
  const prefs = prefsOf(res);
  const vm = presenters.cart(await cartService.getCart(req.cartId), prefs);
  if (vm.isEmpty && status === 200) return res.redirect(303, '/carrito');
  const method = values.paymentMethod || 'card';
  res.status(status);
  return res.renderPage('checkout', {
    titleKey: 'checkout.title',
    breadcrumbs: crumbs({ labelKey: 'cart.title', url: '/carrito' }, { labelKey: 'checkout.title' }),
    cart: vm,
    form: {
      values,
      errors: errors || {},
      hasErrors: Boolean(errors),
      methods: ['card', 'yape', 'cash'].map((m) => ({ value: m, labelKey: 'checkout.methods.' + m, checked: m === method })),
    },
    alert,
  });
}

function checkoutForm(req, res) {
  return renderCheckout(req, res);
}

async function checkoutSubmit(req, res) {
  const prefs = prefsOf(res);
  const values = Object.fromEntries(SAFE_FIELDS.map((f) => [f, typeof req.body[f] === 'string' ? req.body[f] : '']));
  try {
    const order = await checkoutService.placeOrder(req.ensureCartId(), req.body, prefs);
    res.redirect(303, '/pedido/' + order.number);
  } catch (err) {
    if (!(err instanceof AppError) || err.status >= 500) throw err;
    if (err.code === 'errors.emptyCart') return res.redirect(303, '/carrito');
    // Errores de validación: se marcan los campos (el formulario muestra su propio resumen).
    // Otros errores (pago rechazado, stock): alerta general.
    const errors = translateDetails(err.details, prefs.lang) || null;
    const alert = errors ? null : { type: 'error', message: i18n.t(prefs.lang, err.code, localizeParams(err.params, prefs.lang)) };
    return renderCheckout(req, res, { values, status: err.status, errors, alert });
  }
}

async function orderConfirmation(req, res) {
  const order = await checkoutService.getOrder(req.params.number);
  // Solo quien realizó el pedido (mismo carrito) puede ver sus datos personales.
  if (!req.cartId || order.cartId !== req.cartId) throw AppError.notFound('errors.orderNotFound');
  const prefs = prefsOf(res);
  await res.renderPage('order-confirmation', {
    titleKey: 'order.title',
    order: presenters.order(order, prefs),
  });
}

// Demostración XSS: el mismo fragmento generado con Handlebars (aquí, en servidor)
// y con JavaScript puro (iframe aislado que ejecuta demo-xss/vulnerable.html).
const DEFAULT_PAYLOAD = '<img src=x onerror="document.body.insertAdjacentHTML(\'beforeend\',\'<p class=pwned>XSS ejecutado: JavaScript del atacante</p>\')">';

async function xssDemo(req, res) {
  const payload = typeof req.query.payload === 'string' && req.query.payload.length <= 500 ? req.query.payload : DEFAULT_PAYLOAD;
  const author = typeof req.query.author === 'string' && req.query.author.length <= 80 ? req.query.author : 'Ana <b>Torres</b>';
  const review = { author, comment: payload };
  const fragmentHtml = getRenderer().renderPartial('xss-review', { review, lang: prefsOf(res).lang });
  await res.renderPage('xss-demo', {
    titleKey: 'xss.title',
    breadcrumbs: crumbs({ labelKey: 'xss.title' }),
    review,
    fragmentHtml,
    iframeUrl: '/demo/xss/vulnerable?' + new URLSearchParams({ author, payload }).toString(),
    handlebarsSource: '{{#with review}}\n<li class="review">\n  <strong>{{author}}</strong>\n  <p>{{comment}}</p>\n</li>\n{{/with}}',
    jsSource: 'const review = { author, comment };\nlist.innerHTML = `\n<li class="review">\n  <strong>${review.author}</strong>\n  <p>${review.comment}</p>\n</li>`;',
  });
}

function xssVulnerable(req, res) {
  // Página deliberadamente vulnerable. Se sirve con su propia CSP permisiva y solo
  // se muestra dentro de un iframe con sandbox="allow-scripts" (origen opaco).
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: http: https:; frame-ancestors 'self'; sandbox allow-scripts");
  res.sendFile(path.join(__dirname, '../../../demo-xss/vulnerable.html'));
}

module.exports = {
  home, catalog, product, cart, cartAddForm, cartUpdateForm, checkoutForm, checkoutSubmit,
  orderConfirmation, xssDemo, xssVulnerable, DEFAULT_PAYLOAD,
};
