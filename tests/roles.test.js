const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { resetDb, loginAs } = require('./helpers');

const staffOnly = [
  ['get', '/api/auth/staff'],
  ['post', '/api/traditions'],
  ['get', '/api/traditions/suggestions'],
  ['get', '/api/feedback'],
  ['get', '/api/traditions/review/pending-traditions'],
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

test.each(staffOnly)('%s %s without a session returns 401', async (method, path) => {
  const res = await request(app)[method](path);
  expect(res.status).toBe(401);
});

test.each(staffOnly)('%s %s as a student returns 403', async (method, path) => {
  const res = await student[method](path);
  expect(res.status).toBe(403);
});

test('staff cannot list staff accounts', async () => {
  const res = await staff.get('/api/auth/staff');
  expect(res.status).toBe(403);
});

test('staff can read feedback', async () => {
  const res = await staff.get('/api/feedback');
  expect(res.status).toBe(200);
});

test('admin can list staff accounts', async () => {
  const res = await admin.get('/api/auth/staff');
  expect(res.status).toBe(200);
});
