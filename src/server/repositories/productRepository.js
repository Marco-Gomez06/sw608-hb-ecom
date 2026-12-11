// Acceso a datos de productos: consultas MongoDB encapsuladas.
const { Types } = require('mongoose');
const Product = require('../models/Product');

const SORTS = {
  relevance: { featured: -1, rating: -1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  priceAsc: { price: 1, _id: 1 },
  priceDesc: { price: -1, _id: 1 },
  rating: { rating: -1, ratingCount: -1, _id: 1 },
};

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// filter: { q, categoryId, minPrice, maxPrice (PEN), minRating, inStock }
function buildQuery(filter = {}) {
  const query = {};
  if (filter.q) {
    const rx = new RegExp(escapeRegex(filter.q), 'i');
    query.$or = [{ 'name.es': rx }, { 'name.en': rx }, { brand: rx }, { tags: rx }];
  }
  if (filter.categoryId) query.category = filter.categoryId;
  if (filter.minPrice !== undefined || filter.maxPrice !== undefined) {
    query.price = {};
    if (filter.minPrice !== undefined) query.price.$gte = filter.minPrice;
    if (filter.maxPrice !== undefined) query.price.$lte = filter.maxPrice;
  }
  if (filter.minRating) query.rating = { $gte: filter.minRating };
  if (filter.inStock) query.stock = { $gt: 0 };
  return query;
}

async function search(filter, { sort = 'relevance', page = 1, limit = 12 } = {}) {
  const query = buildQuery(filter);
  const [items, total] = await Promise.all([
    Product.find(query).sort(SORTS[sort] || SORTS.relevance)
      .skip((page - 1) * limit).limit(limit).populate('category').lean(),
    Product.countDocuments(query),
  ]);
  return { items, total };
}

function findBySlug(slug) {
  return Product.findOne({ slug }).populate('category').lean();
}

function findById(id) {
  if (!Types.ObjectId.isValid(id)) return Promise.resolve(null);
  return Product.findById(id).populate('category').lean();
}

function findByIds(ids) {
  return Product.find({ _id: { $in: ids } }).populate('category').lean();
}

function findFeatured(limit = 8) {
  return Product.find({ featured: true }).sort({ rating: -1 }).limit(limit).populate('category').lean();
}

function findNewest(limit = 4) {
  return Product.find({}).sort({ createdAt: -1 }).limit(limit).populate('category').lean();
}

function findRelated(product, limit = 4) {
  return Product.find({ category: product.category._id || product.category, _id: { $ne: product._id } })
    .sort({ rating: -1 }).limit(limit).populate('category').lean();
}

function countByCategory() {
  return Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]);
}

// Reserva atómica de stock: solo descuenta si hay unidades suficientes.
async function decrementStock(productId, qty) {
  const res = await Product.updateOne({ _id: productId, stock: { $gte: qty } }, { $inc: { stock: -qty } });
  return res.modifiedCount === 1;
}

function incrementStock(productId, qty) {
  return Product.updateOne({ _id: productId }, { $inc: { stock: qty } });
}

module.exports = {
  SORTS, buildQuery, search, findBySlug, findById, findByIds, findFeatured, findNewest,
  findRelated, countByCategory, decrementStock, incrementStock,
};
