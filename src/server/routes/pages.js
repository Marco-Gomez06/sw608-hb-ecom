const router = require('express').Router();
const pages = require('../controllers/pagesController');
const h = require('../middleware/asyncHandler');

router.get('/', h(pages.home));
router.get('/productos', h(pages.catalog));
router.get('/productos/:slug', h(pages.product));
router.get('/carrito', h(pages.cart));
router.post('/carrito/items', h(pages.cartAddForm));
router.post('/carrito/items/:productId', h(pages.cartUpdateForm));
router.get('/checkout', h(pages.checkoutForm));
router.post('/checkout', h(pages.checkoutSubmit));
router.get('/pedido/:number', h(pages.orderConfirmation));
router.get('/demo/xss', h(pages.xssDemo));
router.get('/demo/xss/vulnerable', pages.xssVulnerable);
module.exports = router;
