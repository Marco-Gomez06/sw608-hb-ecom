// Carrito persistido en MongoDB e identificado por una cookie (sobrevive entre sesiones).
const { Schema, model } = require('mongoose');

const cartItemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  qty: { type: Number, required: true, min: 1, max: 99, validate: Number.isInteger },
}, { _id: false });

const cartSchema = new Schema({
  cartId: { type: String, required: true, unique: true },
  items: { type: [cartItemSchema], default: [] },
}, { timestamps: true });

// Los carritos abandonados se eliminan automáticamente a los 30 días sin actividad.
cartSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

module.exports = model('Cart', cartSchema);
