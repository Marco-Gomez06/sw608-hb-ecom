const pricing = require('../../src/server/services/pricingService');
const checkout = require('../../src/server/services/checkoutService');
const { parseQuery } = require('../../src/server/services/catalogService');
const { parseQty } = require('../../src/server/services/cartService');
const presenters = require('../../src/server/presenters');
const AppError = require('../../src/server/errors/AppError');
const { normalize, localizeParams, translateDetails } = require('../../src/server/middleware/errors');
const { viewModels, NOW } = require('../support/fixtures');

describe('pricingService', () => {
  test('conversión PEN <-> USD con redondeo a 2 decimales', () => {
    expect(pricing.toCurrency(375, 'USD', 3.75)).toBe(100);
    expect(pricing.toCurrency(399, 'USD', 3.75)).toBe(106.4);
    expect(pricing.toCurrency(10.005, 'PEN')).toBe(10.01);
    expect(pricing.fromCurrency(100, 'USD', 3.75)).toBe(375);
    expect(pricing.fromCurrency(50, 'PEN')).toBe(50);
    expect(() => pricing.toCurrency(NaN, 'PEN')).toThrow(TypeError);
    expect(() => pricing.fromCurrency(undefined, 'USD')).toThrow(TypeError);
  });

  test('totales: subtotal, envío, IGV incluido y faltante para envío gratis', () => {
    const opts = { freeShippingThreshold: 199, shippingCost: 15 };
    const small = pricing.computeTotals([{ unitPrice: 79, qty: 2 }], opts);
    expect(small).toEqual({ count: 2, subtotal: 158, shipping: 15, total: 173, igv: 26.39, missingForFreeShipping: 41 });
    const big = pricing.computeTotals([{ unitPrice: 399, qty: 1 }, { unitPrice: 0.1, qty: 3 }], opts);
    expect(big.subtotal).toBe(399.3);
    expect(big.shipping).toBe(0);
    expect(big.total).toBe(399.3);
    expect(pricing.computeTotals([], opts)).toEqual({ count: 0, subtotal: 0, shipping: 0, total: 0, igv: 0, missingForFreeShipping: 0 });
  });

  test('rechaza líneas inválidas', () => {
    expect(() => pricing.computeTotals('x')).toThrow(TypeError);
    expect(() => pricing.computeTotals([{ unitPrice: -1, qty: 1 }])).toThrow(TypeError);
    expect(() => pricing.computeTotals([{ unitPrice: 1, qty: 1.5 }])).toThrow(TypeError);
  });
});

describe('checkoutService: validaciones', () => {
  const valid = {
    fullName: 'Ana Torres', email: 'ANA@example.com ', phone: '987 654 321',
    address: 'Av. Túpac Amaru 210', district: 'Rímac', city: 'Lima',
    paymentMethod: 'card', cardNumber: '4242 4242 4242 4242', cardHolder: 'ANA TORRES', expiry: '12/29', cvv: '123',
  };
  const now = new Date('2026-12-10T12:00:00Z');

  test('acepta datos válidos y los normaliza', () => {
    const r = checkout.validateCheckout(valid, { now });
    expect(r.valid).toBe(true);
    expect(r.value.email).toBe('ana@example.com');
    expect(r.value.phone).toBe('987654321');
    expect(r.value.cardNumber).toBe('4242424242424242');
  });

  test('campos obligatorios y formatos', () => {
    const r = checkout.validateCheckout({ fullName: 'Al', email: 'x@', phone: '123', address: 'abc', paymentMethod: 'bitcoin' }, { now });
    expect(r.valid).toBe(false);
    expect(r.errors).toEqual({
      fullName: 'validation.minLength', email: 'validation.email', phone: 'validation.phone', address: 'validation.minLength',
      district: 'validation.required', city: 'validation.required', paymentMethod: 'validation.method',
    });
    expect(checkout.validateCheckout(undefined).valid).toBe(false);
    expect(checkout.validateCheckout(Object.assign({}, valid, { fullName: 'x'.repeat(81) }), { now }).errors.fullName).toBe('validation.maxLength');
  });

  test('tarjeta: Luhn, vencimiento y CVV', () => {
    expect(checkout.luhn('4242424242424242')).toBe(true);
    expect(checkout.luhn('4242424242424241')).toBe(false);
    expect(checkout.luhn('12ab')).toBe(false);
    expect(checkout.validExpiry('12/26', now)).toBe(true);
    expect(checkout.validExpiry('11/26', now)).toBe(false);
    expect(checkout.validExpiry('13/30', now)).toBe(false);
    expect(checkout.validExpiry('1230', now)).toBe(false);
    const r = checkout.validateCheckout(Object.assign({}, valid, { cardNumber: '1234', cardHolder: '', expiry: '01/20', cvv: '1' }), { now });
    expect(r.errors).toEqual({ cardNumber: 'validation.cardNumber', cardHolder: 'validation.required', expiry: 'validation.expiry', cvv: 'validation.cvv' });
  });

  test('Yape exige celular y contra entrega no pide datos extra', () => {
    expect(checkout.validateCheckout(Object.assign({}, valid, { paymentMethod: 'yape', yapePhone: '12' }), { now }).errors).toEqual({ yapePhone: 'validation.phone' });
    expect(checkout.validateCheckout(Object.assign({}, valid, { paymentMethod: 'yape', yapePhone: '912345678' }), { now }).valid).toBe(true);
    expect(checkout.validateCheckout(Object.assign({}, valid, { paymentMethod: 'cash' }), { now }).valid).toBe(true);
  });

  test('pago simulado: aprobado, rechazado y pendiente', () => {
    const card = checkout.simulatePayment({ paymentMethod: 'card', cardNumber: '4242424242424242' });
    expect(card).toMatchObject({ method: 'card', status: 'approved', last4: '4242' });
    expect(card.transactionId).toMatch(/^SIM-[0-9A-F]{12}$/);
    expect(() => checkout.simulatePayment({ paymentMethod: 'card', cardNumber: checkout.DECLINED_CARDS[0] })).toThrow(AppError);
    expect(checkout.simulatePayment({ paymentMethod: 'cash' }).status).toBe('pending');
  });

  test('número de pedido', () => {
    const n = checkout.generateOrderNumber(new Date('2026-12-10T10:00:00Z'));
    expect(n).toMatch(/^HB-261210-[0-9A-Z]{6}$/);
    expect(new Set(Array.from({ length: 200 }, () => checkout.generateOrderNumber())).size).toBe(200);
  });
});

describe('catalogService.parseQuery', () => {
  test('normaliza y descarta valores inválidos', () => {
    expect(parseQuery({})).toEqual({ q: '', category: '', minPrice: undefined, maxPrice: undefined, minRating: undefined, inStock: false, sort: 'relevance', page: 1 });
    const q = parseQuery({ q: '  laptop ', category: 'audio', minPrice: '100', maxPrice: '50', minRating: '4', inStock: '1', sort: 'priceAsc', page: '3' });
    expect(q).toEqual({ q: 'laptop', category: 'audio', minPrice: 100, maxPrice: undefined, minRating: 4, inStock: true, sort: 'priceAsc', page: 3 });
    const bad = parseQuery({ q: ['a'], category: '../etc', minPrice: '-5', minRating: '9', sort: '$where', page: '-2' });
    expect(bad).toMatchObject({ q: '', category: '', minPrice: undefined, minRating: undefined, sort: 'relevance', page: 1 });
    expect(parseQuery({ page: '99999' }).page).toBe(1000);
  });
});

describe('cartService.parseQty', () => {
  test('acepta enteros 1..99 (0 solo al actualizar)', () => {
    expect(parseQty('3')).toBe(3);
    expect(parseQty(0, { allowZero: true })).toBe(0);
    ['0', 100, 1.5, 'abc', null].forEach((v) => expect(() => parseQty(v)).toThrow(AppError));
  });
});

describe('presenters', () => {
  test('view models en la moneda y el idioma elegidos', () => {
    const es = viewModels({ lang: 'es', currency: 'PEN', now: NOW });
    const en = viewModels({ lang: 'en', currency: 'USD', now: NOW });
    expect(es.product.name).toBe('Audífonos inalámbricos con cancelación de ruido');
    expect(en.product.name).toBe('Wireless noise-cancelling headphones');
    expect(es.product.price).toBe(399);
    expect(en.product.price).toBe(106.4);
    expect(es.product.discount).toBe(20);
    expect(es.product.isNew).toBe(true);
    expect(es.product.images).toHaveLength(3);
    expect(es.product.related).toHaveLength(4);
    expect(es.cart.count).toBe(6);
    expect(es.cart.isEmpty).toBe(false);
  });

  test('paginación y URLs del catálogo', () => {
    const p = presenters.pagination(5, 10, { sort: 'priceAsc', category: 'audio' });
    expect(p.prev).toBe('/productos?category=audio&sort=priceAsc&page=4');
    expect(p.items.map((i) => (i.gap ? '…' : i.n))).toEqual([1, '…', 4, 5, 6, '…', 10]);
    expect(presenters.pagination(1, 1, {})).toBeNull();
    expect(presenters.catalogUrl({ q: 'a b', minPrice: 0, maxPrice: 10, minRating: 3, inStock: true, page: 1 })).toBe('/productos?q=a+b&minPrice=0&maxPrice=10&minRating=3&inStock=1');
  });
});

describe('errores', () => {
  test('normaliza errores conocidos', () => {
    expect(normalize(AppError.notFound()).status).toBe(404);
    expect(normalize({ name: 'CastError' }).status).toBe(400);
    expect(normalize({ name: 'ValidationError' }).status).toBe(422);
    expect(normalize({ type: 'entity.parse.failed' }).status).toBe(400);
    expect(normalize({ type: 'entity.too.large' }).status).toBe(413);
    expect(normalize({ name: 'MongoServerSelectionError' }).status).toBe(503);
    expect(normalize(new Error('x'))).toBeNull();
  });
  test('localiza parámetros y detalles', () => {
    expect(localizeParams({ name: { es: 'Hola', en: 'Hi' }, n: 2 }, 'en')).toEqual({ name: 'Hi', n: 2 });
    expect(translateDetails({ email: 'validation.email' }, 'en')).toEqual({ email: 'Enter a valid email' });
    expect(translateDetails(undefined, 'es')).toBeUndefined();
    expect(AppError.conflict('errors.stock', {}).status).toBe(409);
  });
});
