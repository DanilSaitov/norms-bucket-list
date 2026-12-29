// The website is served from tests/site, the stand-in for frontend/dist.
const request = require('supertest');
const sharp = require('sharp');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { resetDb, loginAs } = require('./helpers');

beforeAll(resetDb);
afterAll(() => prisma.$disconnect());

describe('the website', () => {
  test.each(['/', '/profile/photos', '/admin/inbox/feedback/3'])('%s is the page, revalidated before every use', async (address) => {
    const res = await request(app).get(address);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/html/);
    expect(res.headers['cache-control']).toBe('no-cache');
    expect(res.text).toContain('/assets/index-abc123.js');
  });

  test('HEAD of a screen is 200', async () => {
    expect((await request(app).head('/profile')).status).toBe(200);
  });

  test('a malformed escape is the page, not a server error', async () => {
    expect((await request(app).get('/%E0%A4%A')).status).toBe(200);
  });

  test('a built asset is cached for a year', async () => {
    const res = await request(app).get('/assets/index-abc123.js');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  test.each([
    '/assets/index-gone.js',
    '/uploads/traditions/gone.webp',
    '/uploads/photos/gone.webp',
    '/api/nope',
    '/robots.txt',
    '/.env',
    '/nothing.js',
    '/favicon.ico',
  ])('a missing %s is a 404, not the page', async (address) => {
    const res = await request(app).get(address);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });

  test('a POST to a screen is a 404', async () => {
    const res = await request(app).post('/profile');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });

  test('chosen photos can be previewed from blob: addresses, and scripts come only from the site', async () => {
    const policy = (await request(app).get('/')).headers['content-security-policy'];
    expect(policy).toContain("img-src 'self' data: blob:");
    expect(policy).toContain("script-src 'self';");
  });
});

describe('another origin', () => {
  test.each(['http://192.168.1.5:5173', 'https://elsewhere.example'])('%s is served a GET, with no permission to read it', async (origin) => {
    const res = await request(app).get('/api/traditions').set('Origin', origin);
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('gets no permission from a preflight', async () => {
    const res = await request(app).options('/api/entries')
      .set('Origin', 'https://elsewhere.example')
      .set('Access-Control-Request-Method', 'POST');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
    expect(res.headers['access-control-allow-credentials']).toBeUndefined();
  });
});

describe('a request that changes something', () => {
  let student;
  let traditionId;

  beforeAll(async () => {
    student = await loginAs('student');
    const tradition = await prisma.tradition.create({
      data: { title: 'Tradition', description: 'A campus tradition.', image: '/uploads/traditions/x.jpg' },
    });
    traditionId = tradition.tradition_id;
  });

  async function logEntry(origin) {
    const photo = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#046a38' } }).jpeg().toBuffer();
    return student.post('/api/entries')
      .set('Host', 'bucket.example')
      .set('Origin', origin)
      .field('tradition_id', String(traditionId))
      .attach('photo', photo, 'photo.jpg');
  }

  test.each([
    'https://elsewhere.example',
    'https://pages.bucket.example',
    'http://bucket.example:8080',
    'null',
  ])('from %s is refused and changes nothing', async (origin) => {
    const entry = await logEntry(origin);
    expect(entry.status).toBe(403);
    expect(entry.body).toEqual({ error: 'Origin not allowed' });
    expect(await prisma.entry.count()).toBe(0);

    const sessionVersion = async () => (await prisma.user.findUnique({ where: { username: 'student' } })).session_version;
    const before = await sessionVersion();
    const logout = await student.post('/api/auth/logout').set('Host', 'bucket.example').set('Origin', origin);
    expect(logout.status).toBe(403);
    expect(logout.headers['set-cookie']).toBeUndefined();
    expect(await sessionVersion()).toBe(before);
  });

  test.each([
    ['bucket.example', 'https://bucket.example'],
    ['localhost:5173', 'http://localhost:5173'],
    ['192.168.1.5:5173', 'http://192.168.1.5:5173'],
  ])('with Host %s, from %s is served', async (host, origin) => {
    const res = await request(app).post('/api/auth/logout').set('Host', host).set('Origin', origin);
    expect(res.status).toBe(200);
  });

  test('from this host, a logged entry is created', async () => {
    expect((await logEntry('https://bucket.example')).status).toBe(201);
  });
});
