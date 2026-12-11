// Identificador del carrito en cookie httpOnly (30 días). Se crea solo cuando se necesita.
const crypto = require('crypto');
const config = require('../config');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

module.exports = function cartId(req, res, next) {
  const fromCookie = req.cookies.hb_cart;
  req.cartId = UUID.test(fromCookie || '') ? fromCookie : null;
  req.ensureCartId = () => {
    if (!req.cartId) req.cartId = crypto.randomUUID();
    // Se renueva en cada modificación para mantener el carrito entre sesiones.
    res.cookie('hb_cart', req.cartId, { maxAge: THIRTY_DAYS, httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, path: '/' });
    return req.cartId;
  };
  next();
};
