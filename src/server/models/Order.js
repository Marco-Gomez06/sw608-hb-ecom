const { Schema, model } = require('mongoose');

const PAYMENT_METHODS = ['card', 'yape', 'cash'];

const orderItemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  slug: { type: String, required: true },
  name: { type: String, required: true },
  image: String,
  unitPrice: { type: Number, required: true, min: 0 },
  qty: { type: Number, required: true, min: 1 },
  lineTotal: { type: Number, required: true, min: 0 },
}, { _id: false });

const orderSchema = new Schema({
  number: { type: String, required: true, unique: true },
  items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
  // Importes en PEN (moneda base); currency/exchangeRate registran cómo se mostró.
  subtotal: { type: Number, required: true, min: 0 },
  shipping: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  currency: { type: String, enum: ['PEN', 'USD'], default: 'PEN' },
  exchangeRate: { type: Number, required: true },
  lang: { type: String, enum: ['es', 'en'], default: 'es' },
  customer: {
    fullName: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    phone: { type: String, required: true },
  },
  shippingAddress: {
    address: { type: String, required: true },
    district: { type: String, required: true },
    city: { type: String, required: true },
    reference: String,
  },
  payment: {
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    status: { type: String, enum: ['approved', 'pending'], required: true },
    last4: String,
    transactionId: { type: String, required: true },
  },
  status: { type: String, enum: ['confirmed'], default: 'confirmed' },
  cartId: { type: String, index: true },
}, { timestamps: true });

module.exports = model('Order', orderSchema);
module.exports.PAYMENT_METHODS = PAYMENT_METHODS;
