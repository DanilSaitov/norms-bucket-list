const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { resetDb, loginAs } = require('./helpers');

const adminOnly = [
  ['post', '/api/traditions'],
  ['get', '/api/traditions/suggestions'],
  ['get', '/api/feedback'],
  ['get', '/api/traditions/review/pending-traditions'],
];

const removed = [
  ['get', '/api/notifications'],
  ['get', '/api/auth/staff'],
  ['patch', '/api/feedback/1/respond'],
  ['get', '/db'],
];

let student;
let staff;
let admin;

beforeAll(async () => {
  await resetDb();
  student = await loginAs('student');
  staff = await loginAs('staff');
  admin = await loginAs('admin');
});

afterAll(() => prisma.$disconnect());

test.each(adminOnly)('%s %s without a session returns 401', async (method, path) => {
  const res = await request(app)[method](path);
  expect(res.status).toBe(401);
});

test.each(adminOnly)('%s %s as a student returns 403', async (method, path) => {
  const res = await student[method](path);
  expect(res.status).toBe(403);
});

test.each([
  ['get', '/api/feedback'],
  ['post', '/api/traditions'],
])('%s %s as staff returns 403', async (method, path) => {
  const res = await staff[method](path);
  expect(res.status).toBe(403);
});

test.each(removed)('%s %s is gone', async (method, path) => {
  const res = await admin[method](path);
  expect(res.status).toBe(404);
});

test('feedback status accepts read and rejects responded', async () => {
  const created = await student.post('/api/feedback').send({ subject: 'Map', message: 'Add a campus map.' });
  expect(created.status).toBe(201);
  const id = created.body.feedback.feedback_id;

  const read = await admin.patch(`/api/feedback/${id}/status`).send({ status: 'read' });
  expect(read.status).toBe(200);
  expect(read.body.feedback.status).toBe('read');

  const responded = await admin.patch(`/api/feedback/${id}/status`).send({ status: 'responded' });
  expect(responded.status).toBe(400);
});
