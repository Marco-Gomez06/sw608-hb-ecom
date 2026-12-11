// Lógica de negocio del carrito (separada del markup y de HTTP).
const AppError = require('../errors/AppError');
const cartRepo = require('../repositories/cartRepository');
const productRepo = require('../repositories/productRepository');
const { computeTotals } = require('./pricingService');

const MAX_QTY = 99;

function parseQty(value, { allowZero = false } = {}) {
  const n = typeof value === 'string' ? Number(value.trim()) : value;
  const min = allowZero ? 0 : 1;
  if (!Number.isInteger(n) || n < min || n > MAX_QTY) {
    throw AppError.badRequest('validation.quantity', {}, { qty: 'validation.quantity' });
  }
  return n;
}

function stockError(product, available) {
  // name es { es, en }: el manejador de errores elige el idioma al presentarlo.
  return AppError.conflict('errors.stock', { name: product.name, available });
}

// Devuelve { lines: [{ product, qty, unitPrice, lineTotal, adjusted }], totals, soldOut }
// Descarta productos que ya no existen y ajusta cantidades al stock actual. Los productos
// que se agotaron se informan en soldOut para que el checkout avise en vez de omitirlos.
async function getCart(cartId) {
  const cart = await cartRepo.findByCartId(cartId);
  const items = cart ? cart.items : [];
  if (items.length === 0) return { lines: [], totals: computeTotals([]), soldOut: [] };
  const products = await productRepo.findByIds(items.map((i) => i.product));
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const lines = [];
  const soldOut = [];
  for (const item of items) {
    const product = byId.get(String(item.product));
    if (!product) continue;
    if (product.stock <= 0) { soldOut.push({ product, qty: item.qty }); continue; }
    const qty = Math.min(item.qty, product.stock);
    lines.push({ product, qty, unitPrice: product.price, lineTotal: Math.round(product.price * qty * 100) / 100, adjusted: qty !== item.qty });
  }
  return { lines, totals: computeTotals(lines), soldOut };
}

async function persist(cartId, lines) {
  await cartRepo.saveItems(cartId, lines.map((l) => ({ product: l.product._id, qty: l.qty })));
  return getCart(cartId);
}

async function addItem(cartId, productId, qtyInput) {
  const qty = parseQty(qtyInput);
  const product = await productRepo.findById(productId);
  if (!product) throw AppError.notFound('errors.productNotFound');
  const { lines } = await getCart(cartId);
  const existing = lines.find((l) => String(l.product._id) === String(product._id));
  const newQty = (existing ? existing.qty : 0) + qty;
  if (newQty > product.stock || newQty > MAX_QTY) throw stockError(product, product.stock);
  if (existing) existing.qty = newQty;
  else lines.push({ product, qty: newQty });
  const cart = await persist(cartId, lines);
  return Object.assign(cart, { product });
}

async function updateItem(cartId, productId, qtyInput) {
  const qty = parseQty(qtyInput, { allowZero: true });
  const { lines } = await getCart(cartId);
  const line = lines.find((l) => String(l.product._id) === String(productId));
  if (!line) throw AppError.notFound('errors.productNotFound');
  if (qty > line.product.stock) throw stockError(line.product, line.product.stock);
  const next = qty === 0 ? lines.filter((l) => l !== line) : lines.map((l) => (l === line ? Object.assign({}, l, { qty }) : l));
  return persist(cartId, next);
}

async function removeItem(cartId, productId) {
  const { lines } = await getCart(cartId);
  const next = lines.filter((l) => String(l.product._id) !== String(productId));
  if (next.length === lines.length) throw AppError.notFound('errors.productNotFound');
  return persist(cartId, next);
}

// Quita del carrito guardado los productos agotados y devuelve el error de stock del primero.
async function dropSoldOut(cartId, soldOut, lines) {
  await cartRepo.saveItems(cartId, lines.map((l) => ({ product: l.product._id, qty: l.qty })));
  return stockError(soldOut[0].product, 0);
}

function clear(cartId) {
  return cartRepo.clear(cartId);
}

module.exports = { MAX_QTY, parseQty, getCart, addItem, updateItem, removeItem, dropSoldOut, clear };
