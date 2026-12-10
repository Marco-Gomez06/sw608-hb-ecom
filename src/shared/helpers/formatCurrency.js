// {{formatCurrency amount}} o {{formatCurrency amount "USD"}}
// Formatea un importe ya convertido a la moneda indicada (PEN/USD) según el idioma activo.
// La conversión de moneda NO ocurre aquí: es lógica de negocio (pricingService).
const { localeOf, currencyOf, isOptions } = require('./locale');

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
  // El sol se muestra siempre como "S/" (convención peruana, también en inglés).
  const locale = code === 'PEN' ? 'es-PE' : localeOf(options);
  return formatter(locale, code).format(value).replace(/\u00a0/g, ' ');
};
module.exports.SUPPORTED = SUPPORTED;
