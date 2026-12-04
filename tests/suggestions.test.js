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

test('approve sets status and reviewed_by', async () => {
  const res = await admin.patch(`/api/traditions/suggestions/${suggestionId}/review`).send({ action: 'approve' });
  expect(res.status).toBe(200);
  expect(res.body.suggestion).toMatchObject({ status: 'approved', reviewed_by: adminId });
});

test('reviewing twice returns 400', async () => {
  const res = await admin.patch(`/api/traditions/suggestions/${suggestionId}/review`).send({ action: 'deny' });
  expect(res.status).toBe(400);
});
