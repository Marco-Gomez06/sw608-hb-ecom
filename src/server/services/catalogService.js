// Lógica de negocio del catálogo: normalización de filtros, búsqueda y detalle.
const config = require('../config');
const AppError = require('../errors/AppError');
const productRepo = require('../repositories/productRepository');
const categoryRepo = require('../repositories/categoryRepository');
const { fromCurrency } = require('./pricingService');

const SORT_KEYS = Object.keys(productRepo.SORTS);
const MAX_PAGE = 1000;

function toPositiveNumber(v) {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

// Convierte la query string en un filtro válido (valores inválidos se descartan).
function parseQuery(raw = {}) {
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const q = str(raw.q).slice(0, 80);
  const category = /^[a-z0-9-]{1,40}$/.test(str(raw.category)) ? str(raw.category) : '';
  const minPrice = toPositiveNumber(raw.minPrice);
  let maxPrice = toPositiveNumber(raw.maxPrice);
  if (minPrice !== undefined && maxPrice !== undefined && maxPrice < minPrice) maxPrice = undefined;
  const ratingN = Number(raw.minRating);
  const minRating = [1, 2, 3, 4].includes(ratingN) ? ratingN : undefined;
  const inStock = raw.inStock === '1' || raw.inStock === 'true' || raw.inStock === 'on';
  const sort = SORT_KEYS.includes(raw.sort) ? raw.sort : 'relevance';
  const pageN = parseInt(raw.page, 10);
  const page = Number.isInteger(pageN) && pageN > 0 ? Math.min(pageN, MAX_PAGE) : 1;
  return { q, category, minPrice, maxPrice, minRating, inStock, sort, page };
}

async function listProducts(query, { currency = 'PEN', limit = config.pageSize } = {}) {
  const categories = await categoryRepo.findAll();
  const selected = categories.find((c) => c.slug === query.category);
  const filter = {
    q: query.q || undefined,
    categoryId: selected ? selected._id : undefined,
    minPrice: query.minPrice !== undefined ? fromCurrency(query.minPrice, currency) : undefined,
    maxPrice: query.maxPrice !== undefined ? fromCurrency(query.maxPrice, currency) : undefined,
    minRating: query.minRating,
    inStock: query.inStock,
  };
  const { items, total } = await productRepo.search(filter, { sort: query.sort, page: query.page, limit });
  const counts = await productRepo.countByCategory();
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  return {
    query: Object.assign({}, query, { category: selected ? selected.slug : '' }),
    items,
    total,
    page: query.page,
    pages: Math.max(1, Math.ceil(total / limit)),
    categories: categories.map((c) => Object.assign({}, c, { count: countMap.get(String(c._id)) || 0 })),
  };
}

async function getProductDetail(slug) {
  const product = typeof slug === 'string' ? await productRepo.findBySlug(slug.toLowerCase()) : null;
  if (!product) throw AppError.notFound('errors.productNotFound');
  const related = await productRepo.findRelated(product, 4);
  return { product, related };
}

async function getHome() {
  const [featured, newest, categories] = await Promise.all([
    productRepo.findFeatured(8), productRepo.findNewest(4), categoryRepo.findAll(),
  ]);
  return { featured, newest, categories };
}

module.exports = { SORT_KEYS, parseQuery, listProducts, getProductDetail, getHome };
