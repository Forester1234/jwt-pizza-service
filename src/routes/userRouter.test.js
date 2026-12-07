const request = require("supertest");
const app = require("../service");
const { DB, Role } = require("../database/database.js");
const logger = require("../logger.js");

test('list users unauthorized', async () => {
  const listUsersRes = await request(app).get('/api/user');
  expect(listUsersRes.status).toBe(401);
});

test('list users', async () => {
  const adminToken = await createAdminToken();
  const listUsersRes = await request(app)
    .get('/api/user')
    .set('Authorization', `Bearer ${adminToken}`);
  expect(listUsersRes.status).toBe(200);
});

test('diner cannot list users', async () => {
  const [, dinerToken] = await registerUser(request(app));
  const listUsersRes = await request(app)
    .get('/api/user')
    .set('Authorization', `Bearer ${dinerToken}`);

  expect(listUsersRes.status).toBe(403);
  expect(listUsersRes.body.message).toBe('unauthorized');
});

test('update errors do not expose internal details', async () => {
  const [user, userToken] = await registerUser(request(app));
  const logSpy = jest.spyOn(logger, 'log').mockImplementation(() => {});

  try {
    const updateRes = await request(app)
      .put(`/api/user/${user.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: "Diner's name" });

    expect(updateRes.status).toBe(500);
    expect(updateRes.body).toEqual({ message: 'Internal server error' });
    expect(logSpy).toHaveBeenCalledWith(
      'error',
      'error',
      expect.objectContaining({
        message: expect.any(String),
        stack: expect.any(String),
      }),
    );
  } finally {
    logSpy.mockRestore();
  }
});

test('diner cannot delete another user', async () => {
  const [, dinerToken] = await registerUser(request(app));
  const [target] = await registerUser(request(app));

  const deleteRes = await request(app)
    .delete(`/api/user/${target.id}`)
    .set('Authorization', `Bearer ${dinerToken}`);

  expect(deleteRes.status).toBe(403);
  expect(deleteRes.body.message).toBe('unauthorized');

  const loginRes = await request(app)
    .put('/api/auth')
    .send({ email: target.email, password: target.password });
  expect(loginRes.status).toBe(200);
});

test('admin can delete another user', async () => {
  const adminToken = await createAdminToken();
  const [target] = await registerUser(request(app));

  const deleteRes = await request(app)
    .delete(`/api/user/${target.id}`)
    .set('Authorization', `Bearer ${adminToken}`);

  expect(deleteRes.status).toBe(200);
  expect(deleteRes.body.message).toBe('User deleted');
});

async function createAdminToken() {
  const password = 'toomanysecrets';
  const admin = await DB.addUser({
    name: randomName(),
    email: `${randomName()}@admin.com`,
    password,
    roles: [{ role: Role.Admin }],
  });
  const loginRes = await request(app)
    .put('/api/auth')
    .send({ email: admin.email, password });

  return loginRes.body.token;
}

async function registerUser(service) {
  const testUser = {
    name: 'pizza diner',
    email: `${randomName()}@test.com`,
    password: 'a',
  };
  const registerRes = await service.post('/api/auth').send(testUser);
  registerRes.body.user.password = testUser.password;

  return [registerRes.body.user, registerRes.body.token];
}

function randomName() {
  return Math.random().toString(36).substring(2, 12);
}
