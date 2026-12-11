// Integración: API JSON, carrito, checkout y persistencia de órdenes en MongoDB.
const request = require('supertest');
const { createApp } = require('../../src/server/app');
const { startDb, stopDb } = require('../support/db');
const Product = require('../../src/server/models/Product');
const Order = require('../../src/server/models/Order');
const Cart = require('../../src/server/models/Cart');

let app;
beforeAll(async () => { await startDb(); app = createApp(); });
afterAll(stopDb);

const CUSTOMER = {
  fullName: 'Ana Torres', email: 'ana@example.com', phone: '987654321',
  address: 'Av. Túpac Amaru 210', district: 'Rímac', city: 'Lima', reference: 'Frente a la UNI',
};
const CARD = { paymentMethod: 'card', cardNumber: '4242 4242 4242 4242', cardHolder: 'ANA TORRES', expiry: '12/30', cvv: '123' };
const slugId = async (slug) => String((await Product.findOne({ slug }).lean())._id);
const agentEs = () => {
  const a = request.agent(app);
  a.set('Cookie', 'lang=es; currency=PEN');
  return a;
};

describe('API de catálogo', () => {
  test('lista con view model, meta y paginación', async () => {
    const res = await request(app).get('/api/products?page=2').set('Cookie', 'lang=en; currency=USD');
    expect(res.status).toBe(200);
    expect(res.body.meta).toMatchObject({ lang: 'en', currency: 'USD' });
    expect(res.body.data.products).toHaveLength(12);
    expect(res.body.data.pagination.page).toBe(2);
    expect(res.body.data.url).toBe('/productos?page=2');
  });

  test('filtros combinados: precio en la moneda elegida, rating y stock', async () => {
    const res = await request(app).get('/api/products?minPrice=100&maxPrice=200&inStock=1&minRating=4').set('Cookie', 'currency=USD');
    expect(res.body.data.products.length).toBeGreaterThan(0);
    res.body.data.products.forEach((p) => {
      expect(p.price).toBeGreaterThanOrEqual(100);
      expect(p.price).toBeLessThanOrEqual(200);
      expect(p.stock).toBeGreaterThan(0);
      expect(p.rating).toBeGreaterThanOrEqual(4);
    });
  });

  test('orden por precio descendente y por novedad', async () => {
    const desc = (await request(app).get('/api/products?sort=priceDesc')).body.data.products.map((p) => p.price);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    const newest = (await request(app).get('/api/products?sort=newest')).body.data.products.map((p) => Date.parse(p.createdAt));
    expect(newest).toEqual([...newest].sort((a, b) => b - a));
  });

  test('detalle por slug y 404 JSON', async () => {
    expect((await request(app).get('/api/products/zapatillas-running')).body.data.slug).toBe('zapatillas-running');
    const nf = await request(app).get('/api/products/nada').set('Cookie', 'lang=en');
    expect(nf.status).toBe(404);
    expect(nf.body.error).toMatchObject({ status: 404, code: 'errors.productNotFound', message: 'Product not found' });
    expect((await request(app).get('/api/nada')).status).toBe(404);
  });
});

describe('carrito', () => {
  test('agregar, sumar cantidades, actualizar, eliminar y persistir entre sesiones', async () => {
    const agent = agentEs();
    const id = await slugId('teclado-mecanico-rgb');
    const add = await agent.post('/api/cart/items').send({ productId: id, qty: 2 });
    expect(add.status).toBe(201);
    expect(add.headers['set-cookie'].join(';')).toMatch(/hb_cart=[0-9a-f-]{36}.*HttpOnly/);
    expect(add.body.data).toMatchObject({ count: 2, subtotal: 698, shipping: 0, total: 698 });
    expect(add.body.message.text).toBe('«Teclado mecánico RGB 75 %» se agregó al carrito');

    const again = await agent.post('/api/cart/items').send({ productId: id, qty: 1 });
    expect(again.body.data.items[0].qty).toBe(3);

    const cheap = await slugId('gorra-deportiva');
    await agent.post('/api/cart/items').send({ productId: cheap });
    const upd = await agent.patch('/api/cart/items/' + id).send({ qty: 1 });
    expect(upd.body.data.count).toBe(2);
    expect(upd.body.data.subtotal).toBe(349 + 69);

    // "otra sesión": un cliente nuevo con la misma cookie ve el mismo carrito
    const cookie = add.headers['set-cookie'].find((c) => c.startsWith('hb_cart'));
    const other = await request(app).get('/api/cart').set('Cookie', cookie.split(';')[0]);
    expect(other.body.data.count).toBe(2);
    expect(await Cart.countDocuments({ cartId: cookie.split(';')[0].split('=')[1] })).toBe(1);

    const del = await agent.delete('/api/cart/items/' + id);
    expect(del.body.data.items.map((i) => i.slug)).toEqual(['gorra-deportiva']);
    expect(del.body.data.shipping).toBe(15);
    expect(del.body.data.missingForFreeShipping).toBe(130);

    const zero = await agent.patch('/api/cart/items/' + cheap).send({ qty: 0 });
    expect(zero.body.data.isEmpty).toBe(true);
  });

  test('valida disponibilidad y entradas', async () => {
    const agent = agentEs();
    const low = await slugId('power-bank-20000'); // stock 1
    const out = await slugId('microfono-usb-podcast'); // stock 0
    expect((await agent.post('/api/cart/items').send({ productId: low, qty: 1 })).status).toBe(201);
    const over = await agent.post('/api/cart/items').send({ productId: low, qty: 1 });
    expect(over.status).toBe(409);
    expect(over.body.error.message).toBe('No hay stock suficiente para «Power bank 20 000 mAh» (disponible: 1)');
    expect((await agent.post('/api/cart/items').send({ productId: out, qty: 1 })).status).toBe(409);
    expect((await agent.post('/api/cart/items').send({ productId: 'no-es-id', qty: 1 })).status).toBe(404);
    expect((await agent.post('/api/cart/items').send({ productId: low, qty: 'diez' })).status).toBe(400);
    expect((await agent.patch('/api/cart/items/' + low).send({ qty: 5 })).status).toBe(409);
    expect((await agent.patch('/api/cart/items/' + out).send({ qty: 1 })).status).toBe(404);
    expect((await agent.delete('/api/cart/items/' + out)).status).toBe(404);
    const bad = await agent.post('/api/cart/items').set('Content-Type', 'application/json').send('{malformado');
    expect(bad.status).toBe(400);
  });

  test('formularios sin JavaScript (progressive enhancement)', async () => {
    const agent = agentEs();
    const id = await slugId('mat-de-yoga');
    const add = await agent.post('/carrito/items').type('form').send({ productId: id, slug: 'mat-de-yoga', qty: '2' });
    expect(add.status).toBe(303);
    expect(add.headers.location).toBe('/carrito');
    const page = await agent.get('/carrito');
    expect(page.text).toContain('Mat de yoga antideslizante 6 mm');
    const tooMany = await agent.post('/carrito/items').type('form').send({ productId: id, slug: 'mat-de-yoga', qty: '99' });
    expect(tooMany.headers.location).toBe('/productos/mat-de-yoga?error=stock');
    expect((await agent.get('/productos/mat-de-yoga?error=stock')).text).toContain('No hay stock suficiente');
    const upd = await agent.post('/carrito/items/' + id).type('form').send({ action: 'update', qty: '1' });
    expect(upd.headers.location).toBe('/carrito');
    const bad = await agent.post('/carrito/items/' + id).type('form').send({ action: 'update', qty: '0.5' });
    expect(bad.headers.location).toBe('/carrito?error=quantity');
    await agent.post('/carrito/items/' + id).type('form').send({ action: 'remove' });
    expect((await agent.get('/carrito')).text).toContain('Tu carrito está vacío');
  });
});

describe('checkout', () => {
  test('flujo completo: valida, cobra (simulado), descuenta stock, persiste la orden y vacía el carrito', async () => {
    const agent = agentEs();
    const id = await slugId('cafetera-espresso');
    const before = (await Product.findById(id)).stock;
    await agent.post('/api/cart/items').send({ productId: id, qty: 2 });

    const invalid = await agent.post('/api/checkout').send(Object.assign({}, CUSTOMER, { email: 'mal', paymentMethod: 'card', cardNumber: '1111' }));
    expect(invalid.status).toBe(422);
    expect(invalid.body.error.details).toMatchObject({ email: 'Ingresa un correo válido', cardNumber: 'Número de tarjeta inválido' });

    const declined = await agent.post('/api/checkout').send(Object.assign({}, CUSTOMER, CARD, { cardNumber: '4000 0000 0000 0002' }));
    expect(declined.status).toBe(402);
    expect((await Product.findById(id)).stock).toBe(before);

    const ok = await agent.post('/api/checkout').send(Object.assign({}, CUSTOMER, CARD));
    expect(ok.status).toBe(201);
    const { number } = ok.body.data;
    expect(number).toMatch(/^HB-\d{6}-[0-9A-Z]{6}$/);

    const saved = await Order.findOne({ number }).lean();
    expect(saved).toMatchObject({ subtotal: 1798, shipping: 0, total: 1798, currency: 'PEN', lang: 'es', status: 'confirmed' });
    expect(saved.items[0]).toMatchObject({ slug: 'cafetera-espresso', qty: 2, unitPrice: 899, lineTotal: 1798 });
    expect(saved.payment).toMatchObject({ method: 'card', status: 'approved', last4: '4242' });
    expect(JSON.stringify(saved)).not.toContain('4242424242424242');
    expect((await Product.findById(id)).stock).toBe(before - 2);
    expect((await agent.get('/api/cart')).body.data.isEmpty).toBe(true);

    const confirmation = await agent.get('/pedido/' + number);
    expect(confirmation.status).toBe(200);
    expect(confirmation.text).toContain('¡Gracias por tu compra, Ana Torres!');
    expect(confirmation.text).toContain(number);
    // otra persona no puede ver los datos personales del pedido
    expect((await request(app).get('/pedido/' + number)).status).toBe(404);
    expect((await agent.get('/pedido/HB-000000-NOPE00')).status).toBe(404);
  });

  test('carrito vacío y stock agotado entre el carrito y el pago', async () => {
    const agent = agentEs();
    const empty = await agent.post('/api/checkout').send(Object.assign({}, CUSTOMER, { paymentMethod: 'cash' }));
    expect(empty.status).toBe(400);
    expect(empty.body.error.code).toBe('errors.emptyCart');

    const a = await slugId('bicicleta-urbana'); // stock 3
    const b = await slugId('mochila-antirrobo');
    await agent.post('/api/cart/items').send({ productId: b, qty: 1 });
    await agent.post('/api/cart/items').send({ productId: a, qty: 3 });
    const stockB = (await Product.findById(b)).stock;
    await Product.updateOne({ _id: a }, { $set: { stock: 2 } }); // alguien compró antes
    // getCart ajusta la cantidad al stock real (2) y el pago se completa con 2 unidades
    const res = await agent.post('/api/checkout').send(Object.assign({}, CUSTOMER, { paymentMethod: 'yape', yapePhone: '912345678' }));
    expect(res.status).toBe(201);
    expect(res.body.data.order.items.find((i) => i.slug === 'bicicleta-urbana').qty).toBe(2);
    expect((await Product.findById(a)).stock).toBe(0);
    expect((await Product.findById(b)).stock).toBe(stockB - 1);
  });

  test('reserva atómica: si una línea falla se revierten las anteriores', async () => {
    const productRepo = require('../../src/server/repositories/productRepository');
    const agent = agentEs();
    const a = await slugId('botella-termica');
    const b = await slugId('gorra-deportiva');
    await agent.post('/api/cart/items').send({ productId: a, qty: 2 });
    await agent.post('/api/cart/items').send({ productId: b, qty: 1 });
    const stockA = (await Product.findById(a)).stock;
    const original = productRepo.decrementStock;
    const spy = jest.spyOn(productRepo, 'decrementStock').mockImplementation((pid, qty) => (
      String(pid) === b ? Promise.resolve(false) : original(pid, qty)));
    const res = await agent.post('/api/checkout').send(Object.assign({}, CUSTOMER, { paymentMethod: 'cash' }));
    spy.mockRestore();
    expect(res.status).toBe(409);
    expect((await Product.findById(a)).stock).toBe(stockA);
    expect((await agent.get('/api/cart')).body.data.count).toBe(3);
  });

  test('formulario HTML: errores en el mismo formulario y éxito con redirección', async () => {
    const agent = agentEs();
    const id = await slugId('lampara-led-inteligente');
    await agent.post('/api/cart/items').send({ productId: id, qty: 1 });
    const page = await agent.get('/checkout');
    expect(page.status).toBe(200);
    expect(page.text).toContain('Confirmar y pagar S/ 104.00');

    const bad = await agent.post('/checkout').type('form').send(Object.assign({}, CUSTOMER, CARD, { phone: '12', cvv: 'x' }));
    expect(bad.status).toBe(422);
    expect(bad.text).toContain('Ingresa un celular peruano de 9 dígitos');
    expect(bad.text).toContain('aria-invalid="true"');
    expect(bad.text).toContain('value="Ana Torres"'); // conserva datos válidos
    expect(bad.text).not.toMatch(/value="4242/); // nunca re-imprime la tarjeta
    expect(bad.text).toContain('id="co-cardNumber" name="cardNumber" type="text" value=""');

    const declined = await agent.post('/checkout').type('form').send(Object.assign({}, CUSTOMER, CARD, { cardNumber: '4000000000000002' }));
    expect(declined.status).toBe(402);
    expect(declined.text).toContain('El pago fue rechazado');

    const ok = await agent.post('/checkout').type('form').send(Object.assign({}, CUSTOMER, CARD));
    expect(ok.status).toBe(303);
    expect(ok.headers.location).toMatch(/^\/pedido\/HB-/);
    expect(await Order.countDocuments({ number: ok.headers.location.split('/').pop() })).toBe(1);
  });
});

describe('fallas de base de datos', () => {
  test('responde 503 (JSON y HTML) si MongoDB no está disponible', async () => {
    const repo = require('../../src/server/repositories/productRepository');
    const err = Object.assign(new Error('down'), { name: 'MongoServerSelectionError' });
    const spy = jest.spyOn(repo, 'search').mockRejectedValue(err);
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const api = await request(app).get('/api/products').set('Cookie', 'lang=es');
    expect(api.status).toBe(503);
    expect(api.body.error.message).toBe('Servicio no disponible temporalmente');
    const html = await request(app).get('/productos').set('Cookie', 'lang=es');
    expect(html.status).toBe(503);
    expect(html.text).toContain('Algo salió mal');
    spy.mockRestore();
    errSpy.mockRestore();
  });

  test('errores inesperados devuelven 500 sin filtrar detalles internos', async () => {
    const repo = require('../../src/server/repositories/productRepository');
    const spy = jest.spyOn(repo, 'findBySlug').mockRejectedValue(new Error('secreto interno'));
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).get('/api/products/x').set('Cookie', 'lang=en');
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('An unexpected error occurred');
    expect(JSON.stringify(res.body)).not.toContain('secreto');
    spy.mockRestore();
    errSpy.mockRestore();
  });
});
