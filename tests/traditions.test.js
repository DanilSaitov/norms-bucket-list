const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { resetDb, loginAs } = require('./helpers');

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

describe('admin', () => {
  let admin;
  let id;

  beforeAll(async () => {
    admin = await loginAs('admin');
  });

  test('create with tags returns 201 with the tags', async () => {
    const res = await admin.post('/api/traditions')
      .send({ ...tradition('Climb the rock wall', true), tags: ['sports', 'oncampus'] });
    expect(res.status).toBe(201);
    expect(res.body.tags.map((t) => t.tag).sort()).toEqual(['oncampus', 'sports']);
    id = res.body.tradition_id;
  });

  test('create with an unknown tag returns 400', async () => {
    const res = await admin.post('/api/traditions')
      .send({ ...tradition('Bad tags', true), tags: ['notatag'] });
    expect(res.status).toBe(400);
  });

  test('update replaces the tags', async () => {
    const res = await admin.patch(`/api/traditions/${id}`)
      .send({ title: 'Climb the big rock wall', description: 'Higher.', image: '/uploads/y.jpg', tags: 'food' });
    expect(res.status).toBe(200);
    expect(res.body.tradition.title).toBe('Climb the big rock wall');
    expect(res.body.tradition.tags).toEqual([{ tag: 'food' }]);
  });

  test('update of a missing id returns 404', async () => {
    const res = await admin.patch('/api/traditions/999999')
      .send({ title: 'Ghost', description: 'Nothing.', image: '/uploads/z.jpg' });
    expect(res.status).toBe(404);
  });

  test('delete removes it', async () => {
    const res = await admin.delete(`/api/traditions/${id}`);
    expect(res.status).toBe(200);
    expect(await prisma.traditions.findUnique({ where: { tradition_id: id } })).toBeNull();
  });

  test('GET /api/traditions/tags lists the tags', async () => {
    const res = await request(app).get('/api/traditions/tags');
    expect(res.status).toBe(200);
    expect(res.body.tags).toEqual(expect.arrayContaining(['sports', 'food', 'misc']));
  });
});
