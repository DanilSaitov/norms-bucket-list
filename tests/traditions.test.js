const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { resetDb, loginAs } = require('./helpers');

function tradition(title, is_active = true) {
  return { title, description: 'A campus tradition.', image: '/uploads/traditions/x.jpg', is_active };
}

let retiredId;

beforeAll(async () => {
  await resetDb();
  await prisma.tradition.createMany({
    data: [
      tradition('Touch the Norm statue'),
      tradition('Attend a football game'),
    ],
  });
  retiredId = (await prisma.tradition.create({ data: tradition('Retired tradition', false) })).tradition_id;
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

test('GET /api/traditions/tags lists the tags', async () => {
  const res = await request(app).get('/api/traditions/tags');
  expect(res.status).toBe(200);
  expect(res.body.tags).toEqual(expect.arrayContaining(['sports', 'food', 'misc']));
});

describe('admin', () => {
  let admin;
  let id;

  const newTradition = {
    title: 'Climb the rock wall',
    description: 'At the rec center.',
    image: '/uploads/traditions/wall.jpg',
    tags: ['sports', 'oncampus'],
  };

  beforeAll(async () => {
    admin = await loginAs('admin');
  });

  test('GET /all includes retired traditions', async () => {
    const res = await admin.get('/api/traditions/all');
    expect(res.status).toBe(200);
    expect(res.body.map((t) => t.title)).toContain('Retired tradition');
  });

  test('create with tags returns 201 with the tags, not seasonal by default', async () => {
    const res = await admin.post('/api/traditions').send(newTradition);
    expect(res.status).toBe(201);
    expect(res.body.tags.map((t) => t.tag).sort()).toEqual(['oncampus', 'sports']);
    expect(res.body).toMatchObject({ seasonal: false, is_active: true });
    id = res.body.tradition_id;
  });

  test.each([
    ['no tags', { tags: undefined }],
    ['an empty tag list', { tags: [] }],
    ['an unknown tag', { tags: ['notatag'] }],
    ['tags as a comma-separated string', { tags: 'sports,oncampus' }],
    ['an image outside /uploads/traditions/', { image: 'https://example.com/wall.jpg' }],
    ['an image path that climbs out of the folder', { image: '/uploads/traditions/../submissions/x.png' }],
    ['an image path that is the parent folder', { image: '/uploads/traditions/..' }],
    ['a title over 120 characters', { title: 'x'.repeat(121) }],
  ])('create with %s returns 400', async (_, override) => {
    const res = await admin.post('/api/traditions').send({ ...newTradition, ...override });
    expect(res.status).toBe(400);
  });

  test('update replaces the tags', async () => {
    const res = await admin.patch(`/api/traditions/${id}`).send({ title: 'Climb the big rock wall', tags: ['food'] });
    expect(res.status).toBe(200);
    expect(res.body.tradition.title).toBe('Climb the big rock wall');
    expect(res.body.tradition.tags).toEqual([{ tag: 'food' }]);
  });

  test('update with nothing returns 400', async () => {
    const res = await admin.patch(`/api/traditions/${id}`).send({});
    expect(res.status).toBe(400);
  });

  test('update of an id above the INT4 range returns 400', async () => {
    const res = await admin.patch('/api/traditions/99999999999').send({ title: 'Ghost' });
    expect(res.status).toBe(400);
  });

  test('update of a missing id returns 404', async () => {
    const res = await admin.patch('/api/traditions/999999').send({ title: 'Ghost' });
    expect(res.status).toBe(404);
  });

  test('retire hides it from the public list, restore brings it back', async () => {
    const titles = async () => (await request(app).get('/api/traditions')).body.map((t) => t.title);

    const retired = await admin.patch(`/api/traditions/${id}`).send({ is_active: false });
    expect(retired.status).toBe(200);
    expect(await titles()).not.toContain('Climb the big rock wall');

    const restored = await admin.patch(`/api/traditions/${id}`).send({ is_active: true });
    expect(restored.status).toBe(200);
    expect(await titles()).toContain('Climb the big rock wall');
  });

  test('DELETE is gone', async () => {
    const res = await admin.delete(`/api/traditions/${retiredId}`);
    expect(res.status).toBe(404);
    expect(await prisma.tradition.findUnique({ where: { tradition_id: retiredId } })).not.toBeNull();
  });
});
