const router = require('express').Router();
const api = require('../controllers/apiController');
const h = require('../middleware/asyncHandler');

router.get('/products', h(api.listProducts));
router.get('/products/:slug', h(api.getProduct));
router.get('/cart', h(api.getCart));
router.post('/cart/items', h(api.addToCart));
router.patch('/cart/items/:productId', h(api.updateCartItem));
router.delete('/cart/items/:productId', h(api.removeCartItem));
router.post('/checkout', h(api.checkout));
module.exports = router;
