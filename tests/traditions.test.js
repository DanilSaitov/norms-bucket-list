const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { resetDb } = require('./helpers');

function tradition(title, is_active) {
  return { title, description: 'A campus tradition.', category: 'social', image: '/uploads/x.jpg', is_active };
}

beforeAll(async () => {
  await resetDb();
  await prisma.traditions.createMany({
    data: [
      tradition('Touch the Norm statue', true),
      tradition('Attend a football game', true),
      tradition('Retired tradition', false),
    ],
  });
});

afterAll(() => prisma.$disconnect());

test('GET /api/traditions returns active traditions only', async () => {
  const res = await request(app).get('/api/traditions');
  expect(res.status).toBe(200);
  expect(res.body.map((t) => t.title).sort()).toEqual(['Attend a football game', 'Touch the Norm statue']);
});

test('?search= matches the title case-insensitively', async () => {
  const res = await request(app).get('/api/traditions').query({ search: 'NORM' });
  expect(res.status).toBe(200);
  expect(res.body.map((t) => t.title)).toEqual(['Touch the Norm statue']);
});

test('?tags= with an unknown tag returns 400', async () => {
  const res = await request(app).get('/api/traditions').query({ tags: 'notatag' });
  expect(res.status).toBe(400);
});
