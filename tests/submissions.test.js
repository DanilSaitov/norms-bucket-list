const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { resetDb, loginAs } = require('./helpers');

// A 1x1 PNG.
const image = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const uploadDir = path.join(__dirname, '..', 'uploads', 'submissions');
// Rejected uploads are still written to disk, so cleanup goes by file name, not by response.
const testFile = /-norm-test-proof\.png$/;

let student;
let other;
let admin;
let traditionId;
let submissionId;

function submit(agent, id, note = 'Did it.') {
  const req = agent.post(`/api/traditions/${id}/submissions`)
    .attach('image_submission', image, { filename: 'norm-test-proof.png', contentType: 'image/png' });
  return note === null ? req : req.field('text_submission', note);
}

beforeAll(async () => {
  await resetDb();
  student = await loginAs('student');
  admin = await loginAs('admin');
  other = request.agent(app);
  await other.post('/api/auth/signup').send({
    username: 'other',
    first_name: 'Other',
    last_name: 'Student',
    email: 'other@charlotte.edu',
    password: 'password123',
    graduation_year: new Date().getFullYear() + 2,
  }).expect(201);

  const tradition = await prisma.traditions.create({
    data: { title: 'Touch the Norm statue', description: 'A campus tradition.', category: 'social', image: '/uploads/x.jpg', is_active: true },
  });
  traditionId = tradition.tradition_id;
});

afterAll(async () => {
  for (const file of fs.readdirSync(uploadDir)) {
    if (testFile.test(file)) fs.unlinkSync(path.join(uploadDir, file));
  }
  await prisma.$disconnect();
});

describe('student', () => {
  test('missing image returns 400', async () => {
    const res = await student.post(`/api/traditions/${traditionId}/submissions`).field('text_submission', 'Did it.');
    expect(res.status).toBe(400);
  });

  test('missing note returns 400', async () => {
    const res = await submit(student, traditionId, null);
    expect(res.status).toBe(400);
  });

  test('a tradition that does not exist returns 404', async () => {
    const res = await submit(student, 999999);
    expect(res.status).toBe(404);
  });

  test('submitting an image and a note returns 201 with status pending', async () => {
    const res = await submit(student, traditionId);
    expect(res.status).toBe(201);
    expect(res.body.submission).toMatchObject({ status: 'pending', text_submission: 'Did it.' });
    expect(res.body.submission.image_submission).toMatch(/^\/uploads\/submissions\//);
    submissionId = res.body.submission.submission_id;
  });

  test('a second submission while one is pending returns 409', async () => {
    const res = await submit(student, traditionId);
    expect(res.status).toBe(409);
  });

  test('GET /:traditionId/submissions/me returns the latest', async () => {
    const res = await student.get(`/api/traditions/${traditionId}/submissions/me`);
    expect(res.status).toBe(200);
    expect(res.body.submission.submission_id).toBe(submissionId);
  });

  test('the pending list contains it', async () => {
    const res = await student.get('/api/traditions/submissions/me/pending');
    expect(res.status).toBe(200);
    expect(res.body.submissions.map((s) => s.submission_id)).toEqual([submissionId]);
  });

  test("another student's lists do not", async () => {
    const latest = await other.get(`/api/traditions/${traditionId}/submissions/me`);
    expect(latest.body.submission).toBeNull();

    const pending = await other.get('/api/traditions/submissions/me/pending');
    expect(pending.status).toBe(200);
    expect(pending.body.submissions).toEqual([]);
  });
});

describe('review', () => {
  test('the pending-traditions list shows the tradition with a count of 1', async () => {
    const res = await admin.get('/api/traditions/review/pending-traditions');
    expect(res.status).toBe(200);
    expect(res.body.traditions).toHaveLength(1);
    expect(res.body.traditions[0]).toMatchObject({ tradition_id: traditionId, pending_submission_count: 1 });
  });

  test('the tradition queue lists the submission', async () => {
    const res = await admin.get(`/api/traditions/review/traditions/${traditionId}/submissions`);
    expect(res.status).toBe(200);
    expect(res.body.submissions.map((s) => s.submission_id)).toEqual([submissionId]);
  });

  test('an action other than approve or deny returns 400', async () => {
    const res = await admin.patch(`/api/traditions/review/submissions/${submissionId}`).send({ action: 'maybe' });
    expect(res.status).toBe(400);
  });

  test('approve sets status approved', async () => {
    const res = await admin.patch(`/api/traditions/review/submissions/${submissionId}`).send({ action: 'approve' });
    expect(res.status).toBe(200);
    expect(res.body.submission).toMatchObject({ status: 'approved', approved: true });
  });

  test('reviewing the same submission again returns 400', async () => {
    const res = await admin.patch(`/api/traditions/review/submissions/${submissionId}`).send({ action: 'deny' });
    expect(res.status).toBe(400);
  });

  test("after approval the student's completed list contains it", async () => {
    const res = await student.get('/api/traditions/submissions/me/completed');
    expect(res.status).toBe(200);
    expect(res.body.submissions.map((s) => s.submission_id)).toEqual([submissionId]);
  });
});
