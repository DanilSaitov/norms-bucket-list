const prisma = require('../src/config/database');
const { resetDb, loginAs } = require('./helpers');

let student;
let admin;
let feedbackId;

beforeAll(async () => {
  await resetDb();
  student = await loginAs('student');
  admin = await loginAs('admin');
});

afterAll(() => prisma.$disconnect());

test('a student sends feedback as a message alone', async () => {
  const res = await student.post('/api/feedback').send({ message: '  Add a campus map.  ' });
  expect(res.status).toBe(201);
  expect(res.body.feedback).toMatchObject({ message: 'Add a campus map.', status: 'unread' });
  expect(res.body.feedback).not.toHaveProperty('subject');
  feedbackId = res.body.feedback.feedback_id;
});

test.each([
  ['no message', {}],
  ['an empty message', { message: '   ' }],
  ['a message over 1000 characters', { message: 'x'.repeat(1001) }],
])('feedback with %s returns 400', async (_, body) => {
  const res = await student.post('/api/feedback').send(body);
  expect(res.status).toBe(400);
});

test('the admin cannot send feedback', async () => {
  const res = await admin.post('/api/feedback').send({ message: 'Add a campus map.' });
  expect(res.status).toBe(403);
});

test('the admin lists feedback', async () => {
  const res = await admin.get('/api/feedback');
  expect(res.status).toBe(200);
  expect(res.body.feedback.map((f) => f.message)).toEqual(['Add a campus map.']);
});

test('the admin marks feedback read and unread again', async () => {
  const read = await admin.patch(`/api/feedback/${feedbackId}/status`).send({ status: 'read' });
  expect(read.status).toBe(200);
  expect(read.body.feedback.status).toBe('read');

  const unread = await admin.patch(`/api/feedback/${feedbackId}/status`).send({ status: 'unread' });
  expect(unread.body.feedback.status).toBe('unread');
});

test('a status change without a status returns 400', async () => {
  const res = await admin.patch(`/api/feedback/${feedbackId}/status`).send({});
  expect(res.status).toBe(400);
});

test('a status change for missing feedback returns 404', async () => {
  const res = await admin.patch('/api/feedback/999999/status').send({ status: 'read' });
  expect(res.status).toBe(404);
});

test('a student cannot change the status', async () => {
  const res = await student.patch(`/api/feedback/${feedbackId}/status`).send({ status: 'read' });
  expect(res.status).toBe(403);
  expect((await prisma.feedback.findUnique({ where: { feedback_id: feedbackId } })).status).toBe('unread');
});
