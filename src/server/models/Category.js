const { Schema, model } = require('mongoose');
const i18nString = require('./i18nString');

const categorySchema = new Schema({
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9-]+$/ },
  name: { type: i18nString, required: true },
  icon: { type: String, default: '🛍️' },
  order: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = model('Category', categorySchema);
