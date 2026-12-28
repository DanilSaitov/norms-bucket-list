const prisma = require('../src/config/database');
const { resetDb, loginAs } = require('./helpers');

let student;
let admin;
let adminId;
let suggestionId;

beforeAll(async () => {
  await resetDb();
  student = await loginAs('student');
  admin = await loginAs('admin');
  adminId = (await prisma.user.findUnique({ where: { username: 'admin' } })).user_id;
});

afterAll(() => prisma.$disconnect());

async function suggest(title) {
  const res = await student.post('/api/traditions/suggestions').send({ title, description: 'Test, ignore.' });
  return res.body.suggestion.suggestion_id;
}

const review = (id, body) => admin.patch(`/api/traditions/suggestions/${id}/review`).send(body);

test('a student creates a suggestion', async () => {
  const res = await student.post('/api/traditions/suggestions')
    .send({ title: 'Night swim', description: 'Swim at the rec center after dark.' });
  expect(res.status).toBe(201);
  expect(res.body.suggestion).toMatchObject({ title: 'Night swim', status: 'pending' });
  suggestionId = res.body.suggestion.suggestion_id;
});

test('the admin lists suggestions filtered by status', async () => {
  const pending = await admin.get('/api/traditions/suggestions').query({ status: 'pending' });
  expect(pending.status).toBe(200);
  expect(pending.body.suggestions.map((s) => s.suggestion_id)).toEqual([suggestionId]);

  const approved = await admin.get('/api/traditions/suggestions').query({ status: 'approved' });
  expect(approved.body.suggestions).toEqual([]);
});

test.each([
  ['no action', {}],
  ['an unknown action', { action: 'dismiss' }],
  ['approve, which only creating the tradition does', { action: 'approve' }],
])('a review with %s returns 400 and changes nothing', async (_, body) => {
  const res = await review(suggestionId, body);
  expect(res.status).toBe(400);
  expect((await prisma.suggestion.findUnique({ where: { suggestion_id: suggestionId } })).status).toBe('pending');
});

test('a student cannot dismiss a suggestion', async () => {
  const res = await student.patch(`/api/traditions/suggestions/${suggestionId}/review`).send({ action: 'deny' });
  expect(res.status).toBe(403);
  expect((await prisma.suggestion.findUnique({ where: { suggestion_id: suggestionId } })).status).toBe('pending');
});

test('dismissing sets denied and who reviewed it, and ignores a comment', async () => {
  const res = await review(suggestionId, { action: 'deny', admin_comment: 'No.' });
  expect(res.status).toBe(200);
  expect(res.body.suggestion).toMatchObject({ status: 'denied', reviewed_by: adminId, admin_comment: null });
  expect(res.body.suggestion.reviewed_at).not.toBeNull();
});

test('dismissing twice returns 404', async () => {
  const res = await review(suggestionId, { action: 'deny' });
  expect(res.status).toBe(404);
  expect(res.body).toEqual({ error: 'Not found' });
});

test('dismissing a missing suggestion returns 404', async () => {
  const res = await review(999999, { action: 'deny' });
  expect(res.status).toBe(404);
});

describe('a tradition from a suggestion', () => {
  const tradition = (title, suggestion_id) => ({
    title,
    description: 'Test, ignore.',
    image: '/uploads/traditions/x.webp',
    tags: ['misc'],
    suggestion_id,
  });
  const titled = (title) => prisma.tradition.count({ where: { title } });

  test('is created and the suggestion approved together', async () => {
    const id = await suggest('Paint the rock');
    const res = await admin.post('/api/traditions').send(tradition('Paint the rock', id));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ title: 'Paint the rock', is_active: true });

    const suggestion = await prisma.suggestion.findUnique({ where: { suggestion_id: id } });
    expect(suggestion).toMatchObject({ status: 'approved', reviewed_by: adminId });
    expect(suggestion.reviewed_at).not.toBeNull();

    const again = await admin.post('/api/traditions').send(tradition('Paint the rock again', id));
    expect(again.status).toBe(404);
    expect(again.body).toEqual({ error: 'Not found' });
    expect(await titled('Paint the rock again')).toBe(0);
  });

  test('cannot be dismissed afterwards: 404, and it stays approved', async () => {
    const id = await suggest('Ring the bell');
    expect((await admin.post('/api/traditions').send(tradition('Ring the bell', id))).status).toBe(201);

    const res = await review(id, { action: 'deny' });
    expect(res.status).toBe(404);
    expect((await prisma.suggestion.findUnique({ where: { suggestion_id: id } })).status).toBe('approved');
  });

  test('is not created when the suggestion is missing', async () => {
    const res = await admin.post('/api/traditions').send(tradition('Ghost tradition', 999999));
    expect(res.status).toBe(404);
    expect(await titled('Ghost tradition')).toBe(0);
    expect(await prisma.tag.count({ where: { tradition: { title: 'Ghost tradition' } } })).toBe(0);
  });

  test('is not created when the suggestion was dismissed', async () => {
    const res = await admin.post('/api/traditions').send(tradition('Night swim', suggestionId));
    expect(res.status).toBe(404);
    expect(await titled('Night swim')).toBe(0);
    expect((await prisma.suggestion.findUnique({ where: { suggestion_id: suggestionId } })).status).toBe('denied');
  });

  test.each([
    ['a string', '5'],
    ['zero', 0],
    ['a fraction', 1.5],
    ['an id above the INT4 range', 2147483648],
  ])('with %s as suggestion_id returns 400', async (_, value) => {
    const res = await admin.post('/api/traditions').send(tradition('Bad id', value));
    expect(res.status).toBe(400);
    expect(await titled('Bad id')).toBe(0);
  });

  test('cannot be made by a student', async () => {
    const id = await suggest('Student-made');
    const res = await student.post('/api/traditions').send(tradition('Student-made', id));
    expect(res.status).toBe(403);
    expect(await titled('Student-made')).toBe(0);
    expect((await prisma.suggestion.findUnique({ where: { suggestion_id: id } })).status).toBe('pending');
  });
});
