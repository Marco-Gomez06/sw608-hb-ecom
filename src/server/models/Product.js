const { Schema, model } = require('mongoose');
const i18nString = require('./i18nString');

const reviewSchema = new Schema({
  author: { type: String, required: true, trim: true, maxlength: 80 },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, trim: true, maxlength: 2000 },
  createdAt: { type: Date, default: Date.now },
});

const productSchema = new Schema({
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9-]+$/ },
  sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: i18nString, required: true },
  description: { type: i18nString, required: true },
  features: {
    es: { type: [String], default: [] },
    en: { type: [String], default: [] },
  },
  brand: { type: String, required: true, trim: true },
  // Precios almacenados siempre en PEN; la conversión a USD la hace pricingService.
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, min: 0 },
  stock: { type: Number, required: true, min: 0, validate: Number.isInteger },
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  images: { type: [String], validate: (v) => Array.isArray(v) && v.length > 0 },
  rating: { type: Number, min: 0, max: 5, default: 0 },
  ratingCount: { type: Number, min: 0, default: 0 },
  reviews: { type: [reviewSchema], default: [] },
  tags: { type: [String], default: [] },
  featured: { type: Boolean, default: false },
}, { timestamps: true });

productSchema.index({ price: 1 });
productSchema.index({ rating: -1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ featured: 1, rating: -1 });

module.exports = model('Product', productSchema);
