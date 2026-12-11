// View models realistas construidos con el dataset semilla y los presenters reales,
// sin necesidad de base de datos (para pruebas unitarias de render).
const { Types } = require('mongoose');
const { buildDocuments } = require('../../scripts/seed');
const presenters = require('../../src/server/presenters');
const { computeTotals } = require('../../src/server/services/pricingService');

const NOW = Date.parse('2026-12-10T12:00:00Z');

function domain() {
  const { categories, products } = buildDocuments(NOW);
  const cats = categories.map((c) => Object.assign({ _id: new Types.ObjectId() }, c));
  const bySlug = Object.fromEntries(cats.map((c) => [c.slug, c]));
  const prods = products.map(({ categorySlug, ...p }) => Object.assign({ _id: new Types.ObjectId(), category: bySlug[categorySlug] }, p));
  return { categories: cats, products: prods };
}

function viewModels(prefs) {
  const { categories, products } = domain();
  const lines = products.slice(0, 3).map((p, i) => ({ product: p, qty: i + 1, unitPrice: p.price, lineTotal: p.price * (i + 1) }));
  const cart = presenters.cart({ lines, totals: computeTotals(lines) }, prefs);
  const catalog = presenters.catalog({
    query: { q: '', category: 'audio', sort: 'relevance', page: 1, inStock: false },
    items: products.slice(0, 12), total: 36, page: 1, pages: 3,
    categories: categories.map((c) => Object.assign({ count: 6 }, c)),
  }, prefs);
  const product = presenters.productDetail(products[0], products.slice(1, 5), prefs);
  const order = presenters.order({
    number: 'HB-261210-ABC123', createdAt: new Date(NOW), currency: prefs.currency, exchangeRate: 3.75, status: 'confirmed',
    customer: { fullName: 'Ana <b>Torres</b>', email: 'ana@example.com', phone: '987654321' },
    shippingAddress: { address: 'Av. Túpac Amaru 210', district: 'Rímac', city: 'Lima', reference: '' },
    payment: { method: 'card', last4: '4242', status: 'approved' },
    items: lines.map((l) => ({ name: l.product.name.es, slug: l.product.slug, image: l.product.images[0], qty: l.qty, unitPrice: l.unitPrice, lineTotal: l.lineTotal })),
    subtotal: 100, shipping: 0, total: 100,
  }, prefs);
  return { categories, products, cart, catalog, product, order };
}

module.exports = { NOW, domain, viewModels };
