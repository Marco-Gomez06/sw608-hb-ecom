// API JSON: devuelve los MISMOS view models que usa el SSR. El navegador los pasa a
// las mismas plantillas precompiladas para actualizar regiones de la página.
const catalogService = require('../services/catalogService');
const cartService = require('../services/cartService');
const checkoutService = require('../services/checkoutService');
const presenters = require('../presenters');
const i18n = require('../../shared/i18n');

const meta = (res) => ({ lang: res.locals.prefs.lang, currency: res.locals.prefs.currency, now: res.locals.prefs.now });

async function listProducts(req, res) {
  const prefs = res.locals.prefs;
  const result = await catalogService.listProducts(catalogService.parseQuery(req.query), { currency: prefs.currency });
  res.json({ data: presenters.catalog(result, prefs), meta: meta(res) });
}

async function getProduct(req, res) {
  const prefs = res.locals.prefs;
  const { product, related } = await catalogService.getProductDetail(req.params.slug);
  res.json({ data: presenters.productDetail(product, related, prefs), meta: meta(res) });
}

async function getCart(req, res) {
  res.json({ data: presenters.cart(await cartService.getCart(req.cartId), res.locals.prefs), meta: meta(res) });
}

async function addToCart(req, res) {
  const prefs = res.locals.prefs;
  const body = req.body || {};
  const result = await cartService.addItem(req.ensureCartId(), body.productId, body.qty === undefined ? 1 : body.qty);
  const name = result.product.name[prefs.lang] || result.product.name.es;
  res.status(201).json({
    data: presenters.cart(result, prefs),
    message: { type: 'success', text: i18n.t(prefs.lang, 'cart.added', { name }) },
    meta: meta(res),
  });
}

async function updateCartItem(req, res) {
  const prefs = res.locals.prefs;
  const result = await cartService.updateItem(req.ensureCartId(), req.params.productId, (req.body || {}).qty);
  res.json({ data: presenters.cart(result, prefs), message: { type: 'success', text: i18n.t(prefs.lang, 'cart.updated') }, meta: meta(res) });
}

async function removeCartItem(req, res) {
  const prefs = res.locals.prefs;
  const result = await cartService.removeItem(req.ensureCartId(), req.params.productId);
  res.json({ data: presenters.cart(result, prefs), message: { type: 'success', text: i18n.t(prefs.lang, 'cart.removed') }, meta: meta(res) });
}

async function checkout(req, res) {
  const prefs = res.locals.prefs;
  const order = await checkoutService.placeOrder(req.ensureCartId(), req.body || {}, prefs);
  res.status(201).json({ data: { number: order.number, url: '/pedido/' + order.number, order: presenters.order(order, prefs) }, meta: meta(res) });
}

module.exports = { listProducts, getProduct, getCart, addToCart, updateCartItem, removeCartItem, checkout };
