// Integración: pedidos contra entrega, en USD y el límite del envío gratis, a nivel de API.
// Luhn, vencimiento, CVV, Yape y cantidad máxima ya se prueban en tests/unit/services.test.js.
const request = require('supertest');
const { createApp } = require('../../src/server/app');
const { startDb, stopDb } = require('../support/db');
const config = require('../../src/server/config');
const Product = require('../../src/server/models/Product');
const Order = require('../../src/server/models/Order');

let app;
beforeAll(async () => { await startDb(); app = createApp(); });
afterAll(stopDb);

const CUSTOMER = {
  fullName: 'Ana Torres', email: 'ana@example.com', phone: '987654321',
  address: 'Av. Túpac Amaru 210', district: 'Rímac', city: 'Lima', reference: 'Frente a la UNI',
};
const CASH = Object.assign({}, CUSTOMER, { paymentMethod: 'cash' });
const slugId = async (slug) => String((await Product.findOne({ slug }).lean())._id);
const agentWith = (cookie) => {
  const a = request.agent(app);
  a.set('Cookie', cookie);
  return a;
};

async function checkoutWith(agent, slugs, body = CASH) {
  for (const slug of slugs) {
    expect((await agent.post('/api/cart/items').send({ productId: await slugId(slug), qty: 1 })).status).toBe(201);
  }
  const res = await agent.post('/api/checkout').send(body);
  expect(res.status).toBe(201);
  return { res, saved: await Order.findOne({ number: res.body.data.number }).lean() };
}

describe('pedidos', () => {
  test('contra entrega: pago pendiente y sin datos de tarjeta', async () => {
    // Aunque el cliente mande datos de tarjeta, con "cash" no se guardan.
    const body = Object.assign({}, CASH, { cardNumber: '4242 4242 4242 4242', cvv: '123', expiry: '12/30' });
    const { res, saved } = await checkoutWith(agentWith('lang=es; currency=PEN'), ['lampara-led-inteligente'], body);
    expect(res.body.data.order.payment).toEqual({ method: 'cash', status: 'pending' });
    expect(saved.payment.method).toBe('cash');
    expect(saved.payment.status).toBe('pending');
    expect(saved.payment.last4).toBeUndefined();
    expect(saved.payment.transactionId).toMatch(/^SIM-/);
    expect(JSON.stringify(saved)).not.toMatch(/4242|cvv|expiry/i);
  });

  test('en USD: la orden guarda la moneda y montos en PEN; la respuesta los convierte', async () => {
    const { res, saved } = await checkoutWith(agentWith('lang=en; currency=USD'), ['audifonos-true-wireless']);
    expect(saved.currency).toBe('USD');
    expect(saved.exchangeRate).toBe(config.usdRate);
    // En la base los importes quedan en soles (moneda de negocio)...
    expect(saved).toMatchObject({ subtotal: 189, shipping: 15, total: 204 });
    // ...y la API los muestra convertidos con el tipo de cambio guardado (3.75).
    expect(res.body.data.order).toMatchObject({ currency: 'USD', subtotal: 50.4, shipping: 4, total: 54.4 });
    expect(res.body.meta.currency).toBe('USD');
  });

  test('envío gratis en el límite: 198 paga envío, 199 no', async () => {
    expect(config.freeShippingThreshold).toBe(199);
    // 129 + 69 = 198, justo por debajo del umbral
    const below = await checkoutWith(agentWith('lang=es; currency=PEN'), ['cargador-gan-65w', 'gorra-deportiva']);
    expect(below.saved).toMatchObject({ subtotal: 198, shipping: 15, total: 213 });
    // 199, justo en el umbral: ya no paga envío
    const at = await checkoutWith(agentWith('lang=es; currency=PEN'), ['webcam-full-hd']);
    expect(at.saved).toMatchObject({ subtotal: 199, shipping: 0, total: 199 });
    // 69 + 139 = 208, por encima del umbral
    const above = await checkoutWith(agentWith('lang=es; currency=PEN'), ['gorra-deportiva', 'mouse-ergonomico-vertical']);
    expect(above.saved).toMatchObject({ subtotal: 208, shipping: 0, total: 208 });
  });
});

describe('producto agotado al pagar', () => {
  test('responde 409 con el nombre del producto, lo quita del carrito y no cobra sin avisar', async () => {
    const agent = agentWith('lang=es; currency=PEN');
    const ok = await slugId('gorra-deportiva');
    const gone = await slugId('casco-de-ciclismo');
    await agent.post('/api/cart/items').send({ productId: ok, qty: 1 });
    await agent.post('/api/cart/items').send({ productId: gone, qty: 1 });
    const stockOk = (await Product.findById(ok)).stock;
    await Product.updateOne({ _id: gone }, { $set: { stock: 0 } }); // otro cliente compró el último

    const res = await agent.post('/api/checkout').send(CASH);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('errors.stock');
    expect(res.body.error.message).toBe('No hay stock suficiente para «Casco de ciclismo con luz LED» (disponible: 0)');
    expect((await Product.findById(ok)).stock).toBe(stockOk); // no se reservó nada
    const cart = (await agent.get('/api/cart')).body.data;
    expect(cart.items.map((i) => i.slug)).toEqual(['gorra-deportiva']);

    // Con el aviso visto, el segundo intento compra lo que queda.
    const again = await agent.post('/api/checkout').send(CASH);
    expect(again.status).toBe(201);
    expect(again.body.data.order.items.map((i) => i.slug)).toEqual(['gorra-deportiva']);
  });

  test('si todo el carrito se agotó responde 409, no "carrito vacío"', async () => {
    const agent = agentWith('lang=es; currency=PEN');
    const id = await slugId('set-de-sartenes');
    await agent.post('/api/cart/items').send({ productId: id, qty: 1 });
    await Product.updateOne({ _id: id }, { $set: { stock: 0 } });
    const res = await agent.post('/api/checkout').send(CASH);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('errors.stock');
    const again = await agent.post('/api/checkout').send(CASH);
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('errors.emptyCart');
  });
});
