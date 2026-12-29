const bcrypt = require('bcrypt');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { resetDb } = require('./helpers');

const newUser = {
  username: 'norm',
  first_name: 'Norm',
  last_name: 'Niner',
  email: 'norm@charlotte.edu',
  password: 'password123',
  graduation_year: 2028,
};

function authCookie(res) {
  return (res.headers['set-cookie'] || []).find((c) => c.startsWith('auth_token='));
}

beforeAll(resetDb);
afterAll(() => prisma.$disconnect());

describe('POST /api/auth/signup', () => {
  test('creates the user, sets the cookie and stores a hashed password', async () => {
    const res = await request(app).post('/api/auth/signup').send(newUser);

    expect(res.status).toBe(201);
    expect(authCookie(res)).toMatch(/^auth_token=[^;]+;/);
    expect(res.body.user).toMatchObject({ username: 'norm', email: 'norm@charlotte.edu', role: 'student' });
    expect(res.body.user).not.toHaveProperty('password');

    const stored = await prisma.user.findUnique({ where: { email: newUser.email } });
    expect(stored.password).not.toBe(newUser.password);
    expect(await bcrypt.compare(newUser.password, stored.password)).toBe(true);
  });

  test('rejects a missing field', async () => {
    const { first_name, ...incomplete } = newUser;
    const res = await request(app).post('/api/auth/signup').send({ ...incomplete, username: 'other', email: 'other@charlotte.edu' });
    expect(res.status).toBe(400);
  });

  test('rejects a non-charlotte.edu email', async () => {
    const res = await request(app).post('/api/auth/signup').send({ ...newUser, username: 'other', email: 'other@gmail.com' });
    expect(res.status).toBe(400);
  });

  test('rejects a taken username', async () => {
    const res = await request(app).post('/api/auth/signup').send({ ...newUser, email: 'other@charlotte.edu' });
    expect(res.status).toBe(409);
  });

  test('rejects a taken email', async () => {
    const res = await request(app).post('/api/auth/signup').send({ ...newUser, username: 'other' });
    expect(res.status).toBe(409);
  });
});

describe('POST /api/auth/login', () => {
  test('accepts the right password and sets the cookie', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: newUser.email, password: newUser.password });
    expect(res.status).toBe(200);
    expect(authCookie(res)).toMatch(/^auth_token=[^;]+;/);
  });

  test('gives the same 401 for a wrong password and an unknown email', async () => {
    const wrongPassword = await request(app).post('/api/auth/login').send({ email: newUser.email, password: 'nope12345' });
    const unknownEmail = await request(app).post('/api/auth/login').send({ email: 'nobody@charlotte.edu', password: newUser.password });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error).toBe(unknownEmail.body.error);
  });
});

describe('session', () => {
  test('GET /api/auth/me returns the user when logged in and 401 when not', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email: newUser.email, password: newUser.password }).expect(200);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(newUser.email);

    const anonymous = await request(app).get('/api/auth/me');
    expect(anonymous.status).toBe(401);
  });

  test('logout clears the cookie', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email: newUser.email, password: newUser.password }).expect(200);

    const res = await agent.post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(authCookie(res)).toMatch(/^auth_token=;.*Expires=Thu, 01 Jan 1970/);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(401);
  });

  test('logout ends the token on the server and every other session of the account', async () => {
    const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').send({ email: newUser.email, password: newUser.password }).expect(200);
    const saved = authCookie(login).split(';')[0];
    const elsewhere = request.agent(app);
    await elsewhere.post('/api/auth/login').send({ email: newUser.email, password: newUser.password }).expect(200);

    expect((await agent.post('/api/auth/logout')).status).toBe(200);

    expect((await request(app).get('/api/auth/me').set('Cookie', saved)).status).toBe(401);
    expect((await elsewhere.get('/api/auth/me')).status).toBe(401);

    await agent.post('/api/auth/login').send({ email: newUser.email, password: newUser.password }).expect(200);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });

  test('two logouts at once with one token move the session on once', async () => {
    const before = await sessionVersion();
    const login = await request(app).post('/api/auth/login').send({ email: newUser.email, password: newUser.password });
    const cookie = authCookie(login).split(';')[0];

    const logouts = await Promise.all([1, 2].map(() => request(app).post('/api/auth/logout').set('Cookie', cookie)));
    expect(logouts.map((res) => res.status)).toEqual([200, 200]);
    expect(await sessionVersion()).toBe(before + 1);
  });

  test.each([
    ['no cookie', async () => undefined],
    ['a garbage token', async () => 'auth_token=garbage'],
    ['an ended token', async () => {
      const login = await request(app).post('/api/auth/login').send({ email: newUser.email, password: newUser.password });
      const cookie = authCookie(login).split(';')[0];
      const before = await sessionVersion();
      await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(200);
      expect(await sessionVersion()).toBe(before + 1);
      return cookie;
    }],
  ])('logout with %s answers 200, clears the cookie and changes nothing', async (_, cookieFor) => {
    const cookie = await cookieFor();
    const before = await sessionVersion();

    const logout = request(app).post('/api/auth/logout');
    const res = await (cookie ? logout.set('Cookie', cookie) : logout);
    expect(res.status).toBe(200);
    expect(authCookie(res)).toMatch(/^auth_token=;/);
    expect(await sessionVersion()).toBe(before);
  });
});

async function sessionVersion() {
  const user = await prisma.user.findUnique({ where: { email: newUser.email }, select: { session_version: true } });
  return user.session_version;
}

describe('the auth cookie', () => {
  // Everything but the value and the lifetime, which differ between setting and clearing.
  const attributes = (res) => authCookie(res).split('; ').slice(1).filter((a) => !/^(Max-Age|Expires)=/.test(a)).sort();

  afterEach(() => {
    process.env.NODE_ENV = 'test';
  });

  test.each([
    ['test', ['HttpOnly', 'Path=/', 'SameSite=Lax']],
    ['production', ['HttpOnly', 'Path=/', 'SameSite=Lax', 'Secure']],
  ])('with NODE_ENV=%s is set and cleared as %j', async (env, expected) => {
    process.env.NODE_ENV = env;
    const login = await request(app).post('/api/auth/login').send({ email: newUser.email, password: newUser.password });
    expect(attributes(login)).toEqual(expected);

    const logout = await request(app).post('/api/auth/logout');
    expect(attributes(logout)).toEqual(expected);
  });
});
