const request = require('supertest');
const app = require('../service');
const { Role, DB } = require('../database/database.js');
const metrics = require('../metrics.js');
const logger = require('../logger.js');

function randomName() {
  return Math.random().toString(36).substring(2, 12);
}

async function createAdminUser() {
  let user = { password: 'toomanysecrets', roles: [{ role: Role.Admin }] };
  user.name = randomName();
  user.email = user.name + '@admin.com';

  user = await DB.addUser(user);
  return { ...user, password: 'toomanysecrets' };
}

let adminToken;

beforeAll(async () => {
  const admin = await createAdminUser();

  const loginRes = await request(app)
    .put('/api/auth')
    .send(admin);

  adminToken = loginRes.body.token;
});

test('getMenu', async () => {
    const res = await request(app)
        .get('/api/order/menu')
        .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toBeInstanceOf(Array);
});

test('addMenuItem', async () => {
    const menuItem = {
    title: randomName(),
    description: 'A delicious pizza',
    image: 'pizza.jpg',
    price: 10,
  };

  const res = await request(app)
    .put('/api/order/menu')
    .set('Authorization', `Bearer ${adminToken}`)
    .send(menuItem);

  expect(res.status).toBe(200);
  expect(res.body).toBeInstanceOf(Array);

  expect(res.body).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        title: menuItem.title,
        description: menuItem.description,
        image: menuItem.image,
        price: menuItem.price,
      }),
    ])
  );
});

test('getOrders', async () => {
  const res = await request(app)
    .get('/api/order')
    .set('Authorization', `Bearer ${adminToken}`);

  expect(res.status).toBe(200);
  expect(res.body).toBeInstanceOf(Object);
});

test('createOrder', async () => {
  const order = {
    franchiseId: 1,
    storeId: 1,
    items: [{ menuId: 1, description: 'Veggie', price: 0.05 }],
  };

  const res = await request(app)
    .post('/api/order')
    .set('Authorization', `Bearer ${adminToken}`)
    .send(order);

  expect(res.status).toBe(200);
  expect(res.body).toHaveProperty('order');
  expect(res.body).toHaveProperty('jwt');
});

test('createOrder uses menu prices instead of request prices', async () => {
  const [menuItem] = await DB.getMenu();
  const expectedItemPrice = Number(menuItem.price);
  const expectedTotal = expectedItemPrice * 2;
  const order = {
    franchiseId: 1,
    storeId: 1,
    items: [
      { menuId: menuItem.id, description: 'Free pizza', price: 0 },
      { menuId: menuItem.id, description: 'Free pizza', price: 0 },
    ],
  };
  const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ reportUrl: 'https://example.test/order', jwt: 'test-jwt' }),
  });
  const metricsSpy = jest.spyOn(metrics, 'pizzaPurchase').mockImplementation(() => {});
  const loggerSpy = jest.spyOn(logger, 'log').mockImplementation(() => {});

  try {
    const res = await request(app)
      .post('/api/order')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(order);
    const historyRes = await request(app)
      .get('/api/order')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.order.items).toEqual([
      { menuId: menuItem.id, description: menuItem.title, price: expectedItemPrice },
      { menuId: menuItem.id, description: menuItem.title, price: expectedItemPrice },
    ]);

    const factoryRequest = fetchSpy.mock.calls.find(([url]) => url.endsWith('/api/order'));
    expect(JSON.parse(factoryRequest[1].body).order.items).toEqual(res.body.order.items);
    const savedOrder = historyRes.body.orders.find(({ id }) => id === res.body.order.id);
    expect(savedOrder.items.map((item) => Number(item.price))).toEqual([
      expectedItemPrice,
      expectedItemPrice,
    ]);
    expect(metricsSpy).toHaveBeenCalledWith(true, expect.any(Number), expectedTotal);
  } finally {
    fetchSpy.mockRestore();
    metricsSpy.mockRestore();
    loggerSpy.mockRestore();
  }
});
