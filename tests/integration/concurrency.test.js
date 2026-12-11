// Integración: la reserva atómica de stock no vende más unidades de las que hay,
// aunque varios clientes paguen al mismo tiempo.
const request = require('supertest');
const { createApp } = require('../../src/server/app');
const { startDb, stopDb } = require('../support/db');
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
const agentEs = () => {
  const a = request.agent(app);
  a.set('Cookie', 'lang=es; currency=PEN');
  return a;
};

// Crea n clientes, cada uno con 1 unidad del producto en su carrito (con stock suficiente),
// y luego deja el stock en `stock` para que compitan por él.
async function raceCheckout(slug, clients, stock) {
  const id = await slugId(slug);
  await Product.updateOne({ _id: id }, { $set: { stock: clients } });
  const agents = Array.from({ length: clients }, agentEs);
  for (const agent of agents) {
    expect((await agent.post('/api/cart/items').send({ productId: id, qty: 1 })).status).toBe(201);
  }
  await Product.updateOne({ _id: id }, { $set: { stock } });
  const ordersBefore = await Order.countDocuments({ 'items.product': id });
  const responses = await Promise.all(agents.map((agent) => agent.post('/api/checkout').send(CASH)));
  const statuses = responses.map((r) => r.status);
  return {
    won: statuses.filter((st) => st === 201).length,
    // El que pierde recibe 409 (leyó su carrito antes de que el ganador reservara) o
    // 400 "carrito vacío" (lo leyó después: getCart descarta líneas sin stock). Depende del orden.
    rejected: statuses.filter((st) => st === 409 || st === 400).length,
    other: statuses.filter((st) => ![201, 400, 409].includes(st)),
    newOrders: (await Order.countDocuments({ 'items.product': id })) - ordersBefore,
    finalStock: (await Product.findById(id).lean()).stock,
  };
}

describe('concurrencia en el checkout', () => {
  test('dos pagos simultáneos por la última unidad: uno gana y el otro es rechazado', async () => {
    const r = await raceCheckout('cargador-gan-65w', 2, 1);
    expect(r).toMatchObject({ won: 1, rejected: 1, other: [] });
    expect(r.newOrders).toBe(1);
    expect(r.finalStock).toBe(0);
  });

  test('cinco pagos simultáneos con stock 2: exactamente 2 órdenes y stock nunca negativo', async () => {
    const r = await raceCheckout('botella-termica', 5, 2);
    expect(r).toMatchObject({ won: 2, rejected: 3, other: [] });
    expect(r.newOrders).toBe(2);
    expect(r.finalStock).toBe(0);
  });
});
