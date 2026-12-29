const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { resetDb, loginAs } = require('./helpers');

const validSignup = {
  username: 'norm',
  first_name: 'Norm',
  last_name: 'Niner',
  email: 'norm@charlotte.edu',
  password: 'password123',
  graduation_year: String(new Date().getFullYear() + 2),
};

async function signedUpAgent(username) {
  const agent = request.agent(app);
  await agent.post('/api/auth/signup')
    .send({ ...validSignup, username, email: `${username}@charlotte.edu` })
    .expect(201);
  return agent;
}

beforeAll(resetDb);
afterAll(() => prisma.$disconnect());

describe('sign-up validation', () => {
  let n = 0;

  test.each([
    ['a 7-character password', { password: 'short12' }],
    ['a password over 72 bytes', { password: 'é'.repeat(72) }],
    ['a non-numeric graduation year', { graduation_year: 'abc' }],
    ['graduation year 1', { graduation_year: 1 }],
    ['a 20-character username', { username: 'a'.repeat(20) }],
    ['a username with a space', { username: 'norm niner' }],
    ['an email that is not a string', { email: ['x'] }],
    ['an email with nothing before the @', { email: '@charlotte.edu' }],
    ['an email with a zero-width space', { email: 'no​rm@charlotte.edu' }],
  ])('rejects %s with 400', async (_, override) => {
    n++;
    const res = await request(app).post('/api/auth/signup')
      .send({ ...validSignup, username: `reject${n}`, email: `reject${n}@charlotte.edu`, ...override });
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
  });

  test('rejects a NUL character', async () => {
    const res = await request(app).post('/api/auth/signup')
      .send({ ...validSignup, username: 'nul', email: 'nul@charlotte.edu', first_name: 'No\u0000rm' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid characters');
  });

});

describe('uniqueness', () => {
  test('an email differing only in case is the same account', async () => {
    await request(app).post('/api/auth/signup').send(validSignup).expect(201);

    const res = await request(app).post('/api/auth/signup').send({ ...validSignup, username: 'norm2', email: 'Norm@Charlotte.edu' });
    expect(res.status).toBe(409);
  });

  test('sign-up stores the email lower-case and login ignores case', async () => {
    await request(app).post('/api/auth/signup')
      .send({ ...validSignup, username: 'rex', email: 'Rex@Charlotte.edu' })
      .expect(201);

    const stored = await prisma.user.findUnique({ where: { username: 'rex' } });
    expect(stored.email).toBe('rex@charlotte.edu');

    const login = await request(app).post('/api/auth/login').send({ email: 'REX@charlotte.edu', password: validSignup.password });
    expect(login.status).toBe(200);
  });

  test('a username differing only in case is taken, and is stored lower-case', async () => {
    await request(app).post('/api/auth/signup')
      .send({ ...validSignup, username: 'Casey', email: 'casey@charlotte.edu' })
      .expect(201);

    const res = await request(app).post('/api/auth/signup')
      .send({ ...validSignup, username: 'casey', email: 'casey2@charlotte.edu' });
    expect(res.status).toBe(409);

    const stored = await prisma.user.findUnique({ where: { email: 'casey@charlotte.edu' } });
    expect(stored.username).toBe('casey');
  });

  test('concurrent identical sign-ups give one 201 and 409s, never a 500', async () => {
    const body = { ...validSignup, username: 'twin', email: 'twin@charlotte.edu' };
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => request(app).post('/api/auth/signup').send(body)),
    );
    const statuses = responses.map((res) => res.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
  });
});

describe('sessions follow the account', () => {
  test('a deleted account loses its session', async () => {
    const agent = await loginAs('student');
    await prisma.user.delete({ where: { username: 'student' } });

    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('role changes apply to existing sessions', async () => {
    const student = await loginAs('student');
    const admin = await loginAs('admin');

    await prisma.user.update({ where: { username: 'student' }, data: { role: 'admin' } });
    await prisma.user.update({ where: { username: 'admin' }, data: { role: 'student' } });

    expect((await student.get('/api/feedback')).status).toBe(200);
    expect((await admin.get('/api/feedback')).status).toBe(403);
  });

  test.each([
    ['a string userId', { userId: '1' }],
    ['no userId', {}],
  ])('a validly signed token with %s gets 401', async (_, payload) => {
    const token = jwt.sign(payload, process.env.JWT_SECRET);
    const res = await request(app).get('/api/auth/me').set('Cookie', `auth_token=${token}`);
    expect(res.status).toBe(401);
  });
});

test('the 11th wrong password for one email is refused, other emails are not', async () => {
  for (let i = 0; i < 10; i++) {
    const res = await request(app).post('/api/auth/login').send({ email: 'norm@charlotte.edu', password: 'wrongpass' });
    expect(res.status).toBe(401);
  }

  const blocked = await request(app).post('/api/auth/login').send({ email: 'norm@charlotte.edu', password: 'wrongpass' });
  expect(blocked.status).toBe(429);
  expect(blocked.body.error).toBe('Too many attempts. Try again later.');

  const other = await request(app).post('/api/auth/login').send({ email: 'rex@charlotte.edu', password: 'wrongpass' });
  expect(other.status).toBe(401);
});

test('the 11th wrong current password for one user is refused, and then a right one too; changes, 409s and other users do not count', async () => {
  const guesser = await signedUpAgent('guesser');
  const guess = (agent) => agent.patch('/api/auth/password').send({ current_password: 'wrongpass', new_password: 'newpass123' });
  const changes = await Promise.all(['raced111', 'raced222'].map((new_password) =>
    guesser.patch('/api/auth/password').send({ current_password: validSignup.password, new_password })));
  expect(changes.map((res) => res.status).sort()).toEqual([200, 409]);

  for (let i = 0; i < 10; i++) {
    expect((await guess(guesser)).status).toBe(401);
  }

  const blocked = await guess(guesser);
  expect(blocked.status).toBe(429);
  expect(blocked.body.error).toBe('Too many attempts. Try again later.');

  const winner = ['raced111', 'raced222'][changes.findIndex((res) => res.status === 200)];
  const correct = await guesser.patch('/api/auth/password').send({ current_password: winner, new_password: 'newpass123' });
  expect(correct.status).toBe(429);
  const login = (password) => request(app).post('/api/auth/login').send({ email: 'guesser@charlotte.edu', password });
  expect((await login(winner)).status).toBe(200);

  expect((await guess(await signedUpAgent('bystander'))).status).toBe(401);
});

describe('behind a proxy', () => {
  // Whatever a developer's .env says, each test sets TRUST_PROXY itself; dotenv does not override it.
  const saved = process.env.TRUST_PROXY;
  afterEach(() => {
    if (saved === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = saved;
  });

  // Ten wrong logins with one X-Forwarded-For, then the status of an eleventh with another,
  // on a fresh app: its limits start empty and it reads TRUST_PROXY anew.
  async function afterTen(trustProxy, first, then) {
    process.env.TRUST_PROXY = trustProxy;
    let proxiedApp;
    let proxiedPrisma;
    jest.isolateModules(() => {
      proxiedApp = require('../src/app');
      proxiedPrisma = require('../src/config/database');
    });
    const login = (forwarded) => request(proxiedApp).post('/api/auth/login')
      .set('X-Forwarded-For', forwarded)
      .send({ email: 'proxied@charlotte.edu', password: 'wrongpass' });

    for (let i = 0; i < 10; i++) {
      expect((await login(first)).status).toBe(401);
    }
    const status = (await login(then)).status;
    await proxiedPrisma.$disconnect();
    return status;
  }

  test('with one trusted proxy, each forwarded address has its own limit', async () => {
    expect(await afterTen('1', '203.0.113.1', '203.0.113.2')).toBe(401);
  });

  test('with one trusted proxy, an address the client put in front of the proxy\'s gets no limit of its own', async () => {
    expect(await afterTen('1', '9.9.9.9, 203.0.113.1', '8.8.8.8, 203.0.113.1')).toBe(429);
  });

  test('with none, the forwarded address is ignored', async () => {
    expect(await afterTen('', '203.0.113.1', '203.0.113.2')).toBe(429);
  });

  test('the app refuses to start when TRUST_PROXY is not a number of proxies', () => {
    process.env.TRUST_PROXY = 'true';
    jest.isolateModules(() => {
      expect(() => require('../src/app')).toThrow('TRUST_PROXY must be the number of proxies');
    });
  });
});

describe('suggestions', () => {
  let agent;

  beforeAll(async () => {
    agent = await signedUpAgent('writer');
  });

  test('a title fits a tradition: 120 characters are taken, 121 are not', async () => {
    const send = (title) => agent.post('/api/traditions/suggestions').send({ title, description: 'Test, ignore.' });
    expect((await send('x'.repeat(120))).status).toBe(201);
    const res = await send('x'.repeat(121));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Title must be 120 characters or less');
  });

  test('a 2,000-character description is rejected', async () => {
    const res = await agent.post('/api/traditions/suggestions').send({ title: 'Long', description: 'x'.repeat(2000) });
    expect(res.status).toBe(400);
  });

  test('a NUL character in the title is rejected', async () => {
    const res = await agent.post('/api/traditions/suggestions').send({ title: 'Club\u0000Fair', description: 'Go to the club fair.' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid characters');
  });
});

test('malformed JSON gets a 400 with no stack trace', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .set('Content-Type', 'application/json')
    .send('{bad');

  expect(res.status).toBe(400);
  expect(res.headers['content-type']).toMatch(/json/);
  expect(res.body).toEqual({ error: 'Invalid JSON' });
});

test('an unknown API path is a JSON 404', async () => {
  const res = await request(app).get('/api/nope');
  expect(res.status).toBe(404);
  expect(res.body).toEqual({ error: 'Not found' });
});

describe('headers', () => {
  test('API responses carry security headers, same-origin resource policy and no X-Powered-By', async () => {
    const res = await request(app).get('/api/traditions');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

test.each([
  ['missing', ''],
  ['shorter than 32 characters', 'x'.repeat(31)],
])('the app refuses to start when JWT_SECRET is %s', (_, value) => {
  const secret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = value;
  try {
    jest.isolateModules(() => {
      expect(() => require('../src/app')).toThrow('JWT_SECRET must be set to at least 32 characters');
    });
  } finally {
    process.env.JWT_SECRET = secret;
  }
});

// Kept last: if this regresses, the exhausted sign-up limit would also fail every later sign-up in the file.
test('invalid sign-ups do not use up the limit for valid ones', async () => {
  for (let i = 0; i < 40; i++) {
    const res = await request(app).post('/api/auth/signup').send({ ...validSignup, password: 'short' });
    expect(res.status).toBe(400);
  }

  await signedUpAgent('patient');
});
