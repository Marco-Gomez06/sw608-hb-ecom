// Configuración centralizada (variables de entorno). Sin lógica de aplicación.
require('dotenv').config({ quiet: true });

function num(name, fallback) {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: num('PORT', 3000),
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/hb_ecom',
  defaultLang: process.env.DEFAULT_LANG === 'en' ? 'en' : 'es',
  defaultCurrency: process.env.DEFAULT_CURRENCY === 'USD' ? 'USD' : 'PEN',
  // Tipo de cambio referencial: soles por 1 dólar (los precios se guardan en PEN).
  usdRate: num('USD_RATE', 3.75),
  freeShippingThreshold: num('FREE_SHIPPING_THRESHOLD', 199),
  shippingCost: num('SHIPPING_COST', 15),
  pageSize: num('PAGE_SIZE', 12),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
};
