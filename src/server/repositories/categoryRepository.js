const Category = require('../models/Category');

module.exports = {
  findAll: () => Category.find({}).sort({ order: 1, slug: 1 }).lean(),
  findBySlug: (slug) => Category.findOne({ slug }).lean(),
};
