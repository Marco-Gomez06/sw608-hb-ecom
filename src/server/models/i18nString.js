// Subesquema reutilizable para textos traducibles { es, en }.
const { Schema } = require('mongoose');

module.exports = new Schema({
  es: { type: String, required: true, trim: true },
  en: { type: String, required: true, trim: true },
}, { _id: false });
