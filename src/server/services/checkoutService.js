// Checkout simulado: validación de datos, pago simulado, reserva de stock y
// persistencia de la orden en MongoDB.
const crypto = require('crypto');
const config = require('../config');
const AppError = require('../errors/AppError');
const { PAYMENT_METHODS } = require('../models/Order');
const orderRepo = require('../repositories/orderRepository');
const productRepo = require('../repositories/productRepository');
const cartService = require('./cartService');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^9\d{8}$/; // celular peruano
const DECLINED_CARDS = ['4000000000000002'];

const digits = (v) => String(v || '').replace(/[\s-]/g, '');
const clean = (v) => (typeof v === 'string' ? v.trim() : '');

function luhn(number) {
  if (!/^\d{13,19}$/.test(number)) return false;
  let sum = 0;
  for (let i = 0; i < number.length; i += 1) {
    let d = Number(number[number.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

function validExpiry(value, now = new Date()) {
  const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(clean(value));
  if (!m) return false;
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return false;
  // La tarjeta es válida hasta el último día del mes de vencimiento.
  return new Date(year, month, 1) > now;
}

// Validación pura: devuelve { valid, errors: { campo: claveI18n }, value }
function validateCheckout(input = {}, { now = new Date() } = {}) {
  const errors = {};
  const value = {
    fullName: clean(input.fullName),
    email: clean(input.email).toLowerCase(),
    phone: digits(input.phone),
    address: clean(input.address),
    district: clean(input.district),
    city: clean(input.city),
    reference: clean(input.reference).slice(0, 200),
    paymentMethod: clean(input.paymentMethod),
  };
  const required = ['fullName', 'email', 'phone', 'address', 'district', 'city'];
  required.forEach((f) => { if (!value[f]) errors[f] = 'validation.required'; });
  if (!errors.fullName && value.fullName.length < 3) errors.fullName = 'validation.minLength';
  if (!errors.fullName && value.fullName.length > 80) errors.fullName = 'validation.maxLength';
  if (!errors.email && !EMAIL.test(value.email)) errors.email = 'validation.email';
  if (!errors.phone && !PHONE.test(value.phone)) errors.phone = 'validation.phone';
  if (!errors.address && value.address.length < 5) errors.address = 'validation.minLength';

  if (!PAYMENT_METHODS.includes(value.paymentMethod)) {
    errors.paymentMethod = 'validation.method';
  } else if (value.paymentMethod === 'card') {
    value.cardNumber = digits(input.cardNumber);
    value.cardHolder = clean(input.cardHolder);
    if (!luhn(value.cardNumber)) errors.cardNumber = 'validation.cardNumber';
    if (!value.cardHolder) errors.cardHolder = 'validation.required';
    if (!validExpiry(input.expiry, now)) errors.expiry = 'validation.expiry';
    if (!/^\d{3,4}$/.test(digits(input.cvv))) errors.cvv = 'validation.cvv';
  } else if (value.paymentMethod === 'yape') {
    value.yapePhone = digits(input.yapePhone);
    if (!PHONE.test(value.yapePhone)) errors.yapePhone = 'validation.phone';
  }
  return { valid: Object.keys(errors).length === 0, errors, value };
}

// Pasarela simulada: aprueba todo excepto las tarjetas de prueba de rechazo.
function simulatePayment(value) {
  const transactionId = 'SIM-' + crypto.randomBytes(6).toString('hex').toUpperCase();
  if (value.paymentMethod === 'card') {
    if (DECLINED_CARDS.includes(value.cardNumber)) throw new AppError(402, 'errors.declined');
    return { method: 'card', status: 'approved', last4: value.cardNumber.slice(-4), transactionId };
  }
  return { method: value.paymentMethod, status: value.paymentMethod === 'cash' ? 'pending' : 'approved', transactionId };
}

function generateOrderNumber(date = new Date()) {
  const ymd = date.toISOString().slice(2, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(4).readUInt32BE(0).toString(36).toUpperCase().padStart(6, '0').slice(-6);
  return 'HB-' + ymd + '-' + rand;
}

async function uniqueOrderNumber() {
  for (let i = 0; i < 5; i += 1) {
    const n = generateOrderNumber();
    if (!(await orderRepo.existsNumber(n))) return n;
  }
  throw new Error('No se pudo generar un número de pedido único');
}

// Reserva stock de todas las líneas; si alguna falla, revierte las ya reservadas.
async function reserveStock(lines) {
  const reserved = [];
  for (const line of lines) {
    const ok = await productRepo.decrementStock(line.product._id, line.qty);
    if (!ok) {
      await Promise.all(reserved.map((l) => productRepo.incrementStock(l.product._id, l.qty)));
      const fresh = await productRepo.findById(line.product._id);
      throw AppError.conflict('errors.stock', { name: line.product.name, available: fresh ? fresh.stock : 0 });
    }
    reserved.push(line);
  }
  return () => Promise.all(reserved.map((l) => productRepo.incrementStock(l.product._id, l.qty)));
}

async function placeOrder(cartId, input, { lang = 'es', currency = 'PEN' } = {}) {
  const { valid, errors, value } = validateCheckout(input);
  if (!valid) throw AppError.validation(errors);
  const { lines, totals, soldOut } = await cartService.getCart(cartId);
  // Un producto se agotó desde que se agregó (p. ej., otro cliente pagó antes): se avisa con 409
  // y se quita del carrito, en lugar de responder "carrito vacío" o cobrar sin él.
  if (soldOut.length > 0) throw await cartService.dropSoldOut(cartId, soldOut, lines);
  if (lines.length === 0) throw AppError.badRequest('errors.emptyCart');

  const payment = simulatePayment(value);
  const release = await reserveStock(lines);
  try {
    const order = await orderRepo.create({
      number: await uniqueOrderNumber(),
      items: lines.map((l) => ({
        product: l.product._id, slug: l.product.slug, name: l.product.name[lang] || l.product.name.es,
        image: l.product.images[0], unitPrice: l.unitPrice, qty: l.qty, lineTotal: l.lineTotal,
      })),
      subtotal: totals.subtotal,
      shipping: totals.shipping,
      total: totals.total,
      currency,
      exchangeRate: config.usdRate,
      lang,
      customer: { fullName: value.fullName, email: value.email, phone: value.phone },
      shippingAddress: { address: value.address, district: value.district, city: value.city, reference: value.reference },
      payment,
      cartId,
    });
    await cartService.clear(cartId);
    return order;
  } catch (err) {
    await release();
    throw err;
  }
}

async function getOrder(number) {
  const order = typeof number === 'string' ? await orderRepo.findByNumber(number.toUpperCase()) : null;
  if (!order) throw AppError.notFound('errors.orderNotFound');
  return order;
}

module.exports = {
  luhn, validExpiry, validateCheckout, simulatePayment, generateOrderNumber, placeOrder, getOrder, DECLINED_CARDS,
};
