const Cart = require('../models/Cart');

module.exports = {
  findByCartId: (cartId) => (cartId ? Cart.findOne({ cartId }).lean() : Promise.resolve(null)),
  saveItems: (cartId, items) => Cart.findOneAndUpdate(
    { cartId },
    { $set: { items } },
    { upsert: true, returnDocument: 'after', runValidators: true, lean: true },
  ),
  clear: (cartId) => Cart.updateOne({ cartId }, { $set: { items: [] } }),
};
