// Presenters: transforman entidades de dominio en VIEW MODELS planos (el "contrato
// de datos" que consumen las plantillas). El servidor los usa para el SSR y la API
// JSON los devuelve al navegador, que renderiza con las MISMAS plantillas.
// Aquí se aplican idioma y moneda; las plantillas no conocen MongoDB ni reglas de negocio.
const { toCurrency } = require('../services/pricingService');
const { MAX_QTY } = require('../services/cartService');

const NEW_DAYS = 30;
const pick = (i18nText, lang) => (i18nText ? i18nText[lang] || i18nText.es : '');
const iso = (d) => (d ? new Date(d).toISOString() : null);

function category(c, prefs) {
  if (!c || !c.slug) return null;
  return { slug: c.slug, name: pick(c.name, prefs.lang), icon: c.icon, url: '/productos?category=' + c.slug };
}

function productCard(p, prefs) {
  const price = toCurrency(p.price, prefs.currency);
  const compareAt = p.compareAtPrice && p.compareAtPrice > p.price ? toCurrency(p.compareAtPrice, prefs.currency) : null;
  const createdAt = iso(p.createdAt);
  return {
    id: String(p._id),
    slug: p.slug,
    url: '/productos/' + p.slug,
    name: pick(p.name, prefs.lang),
    description: pick(p.description, prefs.lang),
    brand: p.brand,
    image: p.images[0],
    price,
    compareAtPrice: compareAt,
    discount: compareAt ? Math.round((1 - p.price / p.compareAtPrice) * 100) : 0,
    rating: p.rating,
    ratingCount: p.ratingCount,
    stock: p.stock,
    inStock: p.stock > 0,
    isNew: Boolean(createdAt) && prefs.now - Date.parse(createdAt) < NEW_DAYS * 86400000,
    createdAt,
    category: category(p.category, prefs),
  };
}

function productDetail(p, related, prefs) {
  const card = productCard(p, prefs);
  return Object.assign(card, {
    sku: p.sku,
    images: p.images.map((src, i) => ({ src, n: i + 1, active: i === 0 })),
    features: (p.features && p.features[prefs.lang]) || [],
    reviews: (p.reviews || []).slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((r) => ({ author: r.author, rating: r.rating, comment: r.comment, createdAt: iso(r.createdAt) })),
    maxQty: Math.min(p.stock, MAX_QTY, 10),
    related: related.map((r) => productCard(r, prefs)),
  });
}

function cart({ lines, totals }, prefs) {
  const money = (n) => toCurrency(n, prefs.currency);
  return {
    isEmpty: lines.length === 0,
    count: totals.count,
    items: lines.map((l) => ({
      id: String(l.product._id),
      slug: l.product.slug,
      url: '/productos/' + l.product.slug,
      name: pick(l.product.name, prefs.lang),
      image: l.product.images[0],
      qty: l.qty,
      maxQty: Math.min(l.product.stock, MAX_QTY),
      stock: l.product.stock,
      unitPrice: money(l.unitPrice),
      lineTotal: money(l.lineTotal),
      adjusted: Boolean(l.adjusted),
    })),
    subtotal: money(totals.subtotal),
    shipping: money(totals.shipping),
    freeShipping: totals.shipping === 0 && totals.count > 0,
    missingForFreeShipping: money(totals.missingForFreeShipping),
    total: money(totals.total),
    igv: money(totals.igv),
  };
}

const SORT_LABELS = {
  relevance: 'catalog.sortOptions.relevance',
  newest: 'catalog.sortOptions.newest',
  priceAsc: 'catalog.sortOptions.priceAsc',
  priceDesc: 'catalog.sortOptions.priceDesc',
  rating: 'catalog.sortOptions.rating',
};

function catalogUrl(query, overrides = {}) {
  const q = Object.assign({}, query, overrides);
  const params = new URLSearchParams();
  if (q.q) params.set('q', q.q);
  if (q.category) params.set('category', q.category);
  if (q.minPrice !== undefined) params.set('minPrice', String(q.minPrice));
  if (q.maxPrice !== undefined) params.set('maxPrice', String(q.maxPrice));
  if (q.minRating) params.set('minRating', String(q.minRating));
  if (q.inStock) params.set('inStock', '1');
  if (q.sort && q.sort !== 'relevance') params.set('sort', q.sort);
  if (q.page && q.page > 1) params.set('page', String(q.page));
  const s = params.toString();
  return '/productos' + (s ? '?' + s : '');
}

function pagination(page, pages, query) {
  if (pages <= 1) return null;
  const items = [];
  for (let n = 1; n <= pages; n += 1) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 1) {
      items.push({ n, url: catalogUrl(query, { page: n }), current: n === page });
    } else if (items.length && !items[items.length - 1].gap) {
      items.push({ gap: true });
    }
  }
  return {
    page, pages, items,
    prev: page > 1 ? catalogUrl(query, { page: page - 1 }) : null,
    next: page < pages ? catalogUrl(query, { page: page + 1 }) : null,
  };
}

// View model de la región de resultados (partial catalog-results) y de los filtros.
function catalog(result, prefs) {
  const { query } = result;
  return {
    total: result.total,
    query: {
      q: query.q,
      category: query.category,
      minPrice: query.minPrice === undefined ? '' : query.minPrice,
      maxPrice: query.maxPrice === undefined ? '' : query.maxPrice,
      minRating: query.minRating || '',
      inStock: query.inStock,
      sort: query.sort,
    },
    hasFilters: Boolean(query.q || query.category || query.minPrice !== undefined || query.maxPrice !== undefined || query.minRating || query.inStock),
    products: result.items.map((p) => productCard(p, prefs)),
    pagination: pagination(result.page, result.pages, query),
    categories: result.categories.map((c) => Object.assign(category(c, prefs), { count: c.count, selected: c.slug === query.category })),
    sortOptions: Object.keys(SORT_LABELS).map((value) => ({ value, labelKey: SORT_LABELS[value], selected: value === query.sort })),
    ratingOptions: [4, 3, 2, 1].map((value) => ({ value, selected: value === query.minRating })),
    url: catalogUrl(query),
  };
}

function order(o, prefs) {
  const currency = o.currency;
  const money = (n) => toCurrency(n, currency, o.exchangeRate);
  return {
    number: o.number,
    createdAt: iso(o.createdAt),
    currency,
    status: o.status,
    customer: o.customer,
    shippingAddress: o.shippingAddress,
    payment: { method: o.payment.method, last4: o.payment.last4, status: o.payment.status },
    items: o.items.map((i) => ({
      name: i.name, slug: i.slug, url: '/productos/' + i.slug, image: i.image, qty: i.qty,
      unitPrice: money(i.unitPrice), lineTotal: money(i.lineTotal),
    })),
    subtotal: money(o.subtotal),
    shipping: money(o.shipping),
    total: money(o.total),
    lang: prefs.lang,
  };
}

module.exports = { productCard, productDetail, cart, catalog, catalogUrl, pagination, order, category };
