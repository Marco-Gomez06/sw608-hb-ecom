// {{formatCurrency amount}} o {{formatCurrency amount "USD"}}
// Formatea un importe ya convertido a la moneda indicada (PEN/USD) según el idioma activo.
// La conversión de moneda NO ocurre aquí: es lógica de negocio (pricingService).
const { currencyOf, isOptions } = require('./locale');

const SUPPORTED = ['PEN', 'USD'];
const cache = new Map();

function formatter(locale, currency) {
  const key = locale + '|' + currency;
  if (!cache.has(key)) {
    cache.set(key, new Intl.NumberFormat(locale, {
      style: 'currency', currency, currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    }));
  }
  return cache.get(key);
}

module.exports = function formatCurrency(amount, currency, options) {
  if (isOptions(currency)) { options = currency; currency = undefined; }
  const value = typeof amount === 'string' && amount.trim() !== '' ? Number(amount) : amount;
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const code = SUPPORTED.includes(currency) ? currency : currencyOf(options);
  // Cada moneda usa su formato habitual en cualquier idioma: el sol como en Perú ("S/ 99.90")
  // y el dólar como en EE. UU. ("$106.40", sin espacio).
  const locale = code === 'PEN' ? 'es-PE' : 'en-US';
  return formatter(locale, code).format(value).replace(/\u00a0/g, ' ');
};
module.exports.SUPPORTED = SUPPORTED;
