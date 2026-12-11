// Reglas de precios: conversión de moneda, envío, IGV y totales.
// Los importes de negocio se manejan en PEN; la moneda de visualización se aplica al final.
const config = require('../config');

const CURRENCIES = ['PEN', 'USD'];
const IGV_RATE = 0.18;

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function toCurrency(amountPen, currency, rate = config.usdRate) {
  if (!Number.isFinite(amountPen)) throw new TypeError('Importe inválido');
  return currency === 'USD' ? round2(amountPen / rate) : round2(amountPen);
}

function fromCurrency(amount, currency, rate = config.usdRate) {
  if (!Number.isFinite(amount)) throw new TypeError('Importe inválido');
  return currency === 'USD' ? round2(amount * rate) : round2(amount);
}

// lines: [{ unitPrice, qty }] en PEN
function computeTotals(lines, opts = {}) {
  const threshold = opts.freeShippingThreshold ?? config.freeShippingThreshold;
  const shippingCost = opts.shippingCost ?? config.shippingCost;
  if (!Array.isArray(lines)) throw new TypeError('lines debe ser un arreglo');
  const subtotal = round2(lines.reduce((sum, l) => {
    if (!Number.isFinite(l.unitPrice) || l.unitPrice < 0 || !Number.isInteger(l.qty) || l.qty < 0) {
      throw new TypeError('Línea de carrito inválida');
    }
    return sum + l.unitPrice * l.qty;
  }, 0));
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const shipping = subtotal === 0 || subtotal >= threshold ? 0 : shippingCost;
  const total = round2(subtotal + shipping);
  // Los precios incluyen IGV: se informa la porción de impuesto contenida en el total.
  const igv = round2(total - total / (1 + IGV_RATE));
  const missingForFreeShipping = subtotal > 0 && subtotal < threshold ? round2(threshold - subtotal) : 0;
  return { count, subtotal, shipping, total, igv, missingForFreeShipping };
}

module.exports = { CURRENCIES, IGV_RATE, round2, toCurrency, fromCurrency, computeTotals };
