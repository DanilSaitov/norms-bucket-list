const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { resetDb, loginAs } = require('./helpers');

let agent;

beforeAll(async () => {
  await resetDb();
  agent = await loginAs('student', 'oldpass123');
});

afterAll(() => prisma.$disconnect());

test('PATCH /api/auth/me updates name, username and graduation year', async () => {
  const year = new Date().getFullYear() + 3;
  const res = await agent.patch('/api/auth/me').send({
    first_name: 'Norma',
    last_name: 'Niner',
    username: 'norma',
    graduation_year: year,
  });

  expect(res.status).toBe(200);
  expect(res.body.user).toMatchObject({ first_name: 'Norma', last_name: 'Niner', username: 'norma', graduation_year: year });
});

test('PATCH /api/auth/me rejects a taken username', async () => {
  await loginAs('staff');
  const res = await agent.patch('/api/auth/me').send({ username: 'staff' });
  expect(res.status).toBe(409);
});

describe('PATCH /api/auth/password', () => {
  test('rejects a wrong current password', async () => {
    const res = await agent.patch('/api/auth/password').send({ current_password: 'wrongpass', new_password: 'newpass123' });
    expect(res.status).toBe(401);
  });

  test('changes the password', async () => {
    const res = await agent.patch('/api/auth/password').send({ current_password: 'oldpass123', new_password: 'newpass123' });
    expect(res.status).toBe(200);

    const login = (password) => request(app).post('/api/auth/login').send({ email: 'student@charlotte.edu', password });
    expect((await login('oldpass123')).status).toBe(401);
    expect((await login('newpass123')).status).toBe(200);
  });
});
