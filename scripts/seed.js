// M3: dataset semilla. Inserta 6 categorías y 36 productos (con reseñas) en MongoDB.
// Uso: npm run seed            -> reemplaza categorías y productos (conserva pedidos)
//      npm run seed -- --reset -> además elimina pedidos y carritos
const config = require('../src/server/config');
const db = require('../src/server/config/db');
const Category = require('../src/server/models/Category');
const Product = require('../src/server/models/Product');
const Order = require('../src/server/models/Order');
const Cart = require('../src/server/models/Cart');
const data = require('./data/catalog');

const DAY = 86400000;

// Distribución determinista de reseñas: cada producto recibe entre 0 y 4.
function reviewsFor(index, now) {
  const count = index % 5 === 4 ? 0 : (index % 4) + 1;
  return Array.from({ length: count }, (_, i) => {
    const r = data.reviews[(index * 3 + i * 5) % data.reviews.length];
    return Object.assign({}, r, { createdAt: new Date(now - ((index + 1) * (i + 2) * 3600000 * 7)) });
  });
}

function buildDocuments(now = Date.now()) {
  const categories = data.categories.map(({ colors: _colors, ...c }) => c);
  const products = data.products.map((p, i) => {
    const reviews = reviewsFor(i, now);
    const rating = reviews.length ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10 : 0;
    return {
      slug: p.slug,
      sku: 'HB-' + p.category.slice(0, 3).toUpperCase() + '-' + String(i + 1).padStart(3, '0'),
      name: p.name,
      description: p.description,
      features: p.features,
      brand: p.brand,
      price: p.price,
      compareAtPrice: p.compareAt || undefined,
      stock: p.stock,
      categorySlug: p.category,
      images: [1, 2, 3].map((n) => '/img/products/' + p.slug + '-' + n + '.svg'),
      rating,
      ratingCount: reviews.length,
      reviews,
      tags: [p.category, p.brand.toLowerCase()],
      featured: p.featured,
      createdAt: new Date(now - p.days * DAY),
    };
  });
  return { categories, products };
}

async function seed({ reset = false, log = console.log } = {}) {
  const { categories, products } = buildDocuments();
  await Promise.all([Product.deleteMany({}), Category.deleteMany({})]);
  if (reset) await Promise.all([Order.deleteMany({}), Cart.deleteMany({})]);
  const createdCats = await Category.insertMany(categories);
  const bySlug = Object.fromEntries(createdCats.map((c) => [c.slug, c._id]));
  const docs = products.map(({ categorySlug, ...p }) => Object.assign(p, { category: bySlug[categorySlug] }));
  // timestamps: false para respetar createdAt (fechas relativas variadas)
  await Product.insertMany(docs, { timestamps: false });
  await Product.updateMany({ updatedAt: { $exists: false } }, { $currentDate: { updatedAt: true } });
  log('[seed] ' + createdCats.length + ' categorías y ' + docs.length + ' productos insertados' + (reset ? ' (pedidos y carritos eliminados)' : ''));
  return { categories: createdCats.length, products: docs.length };
}

if (require.main === module) {
  (async () => {
    try {
      await db.connect(config.mongoUri, { log: console });
      await seed({ reset: process.argv.includes('--reset') });
      await db.disconnect();
    } catch (err) {
      console.error('[seed] ' + err.message);
      process.exit(1);
    }
  })();
}

module.exports = { seed, buildDocuments };
