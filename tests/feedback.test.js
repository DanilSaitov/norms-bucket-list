const prisma = require('../src/config/database');
const { resetDb, loginAs } = require('./helpers');

let student;
let admin;

beforeAll(async () => {
  await resetDb();
  student = await loginAs('student');
  admin = await loginAs('admin');
});

afterAll(() => prisma.$disconnect());

test('a student sends feedback', async () => {
  const res = await student.post('/api/feedback').send({ subject: 'Map', message: 'Add a campus map.' });
  expect(res.status).toBe(201);
  expect(res.body.feedback).toMatchObject({ subject: 'Map', status: 'unread' });
});

test('the admin cannot send feedback', async () => {
  const res = await admin.post('/api/feedback').send({ subject: 'Map', message: 'Add a campus map.' });
  expect(res.status).toBe(403);
});

test('the admin lists feedback', async () => {
  const res = await admin.get('/api/feedback');
  expect(res.status).toBe(200);
  expect(res.body.feedback.map((f) => f.subject)).toEqual(['Map']);
});
