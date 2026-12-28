const jwt = require('jsonwebtoken');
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
  await loginAs('admin');
  const res = await agent.patch('/api/auth/me').send({ username: 'admin' });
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

describe('a password change ends the account\'s other sessions', () => {
  const email = 'norm@charlotte.edu';
  let password = 'password123';
  let self;

  async function logIn() {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email, password }).expect(200);
    return agent;
  }

  async function changePassword(next) {
    const res = await self.patch('/api/auth/password').send({ current_password: password, new_password: next });
    expect(res.status).toBe(200);
    password = next;
  }

  beforeAll(async () => {
    self = request.agent(app);
    await self.post('/api/auth/signup').send({
      username: 'norm',
      first_name: 'Norm',
      last_name: 'Niner',
      email,
      password,
      graduation_year: new Date().getFullYear() + 2,
    }).expect(201);
  });

  test('the other session gets 401 and this one keeps working', async () => {
    const other = await logIn();
    await changePassword('changed123');

    expect((await other.get('/api/auth/me')).status).toBe(401);
    expect((await self.get('/api/auth/me')).status).toBe(200);
  });

  test('a login after the change keeps working', async () => {
    const later = await logIn();
    expect((await later.get('/api/auth/me')).status).toBe(200);
    expect((await later.get('/api/auth/me')).status).toBe(200);
  });

  test('a validly signed token without a session version gets 401', async () => {
    const user = await prisma.user.findUnique({ where: { email } });
    const token = jwt.sign({ userId: user.user_id }, process.env.JWT_SECRET);
    const res = await request(app).get('/api/auth/me').set('Cookie', `auth_token=${token}`);
    expect(res.status).toBe(401);
  });

  test('of two changes at once, one wins and the other gets 409 and no cookie', async () => {
    const next = ['raced111', 'raced222'];
    const responses = await Promise.all(next.map((new_password) =>
      self.patch('/api/auth/password').send({ current_password: password, new_password })));

    expect(responses.map((res) => res.status).sort()).toEqual([200, 409]);
    const loser = responses.find((res) => res.status === 409);
    expect(loser.body).toEqual({ error: 'Try again.' });
    expect(loser.headers['set-cookie']).toBeUndefined();

    password = next[responses.findIndex((res) => res.status === 200)];
    expect((await self.get('/api/auth/me')).status).toBe(200);
    await logIn();
  });

  test('a login with the old password racing the change does not survive it', async () => {
    const oldPassword = password;
    const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const racers = [0, 25, 50, 75, 100, 125, 150, 175, 200].map(async (ms) => {
      await delay(ms);
      const agent = request.agent(app);
      const res = await agent.post('/api/auth/login').send({ email, password: oldPassword });
      return { agent, status: res.status };
    });

    await Promise.all([changePassword('changed456'), ...racers]);
    const loggedIn = (await Promise.all(racers)).filter((racer) => racer.status === 200);

    for (const { agent } of loggedIn) {
      expect((await agent.get('/api/auth/me')).status).toBe(401);
    }
  });
});
