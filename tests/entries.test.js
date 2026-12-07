const fs = require('fs');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { photoPath, PHOTOS_DIR } = require('../src/photos');
const { resetDb, loginAs } = require('./helpers');

// A 1x1 PNG.
const image = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let student;
let other;
let traditionId;
let retiredId;
let raceId;
let spareId;

function photoFiles(name) {
  return [photoPath(name), photoPath(name, 'thumb')].filter((file) => fs.existsSync(file));
}

function attachPhoto(req) {
  return req.attach('photo', image, { filename: 'norm-test-photo.png', contentType: 'image/png' });
}

function log(agent, id, note) {
  const req = attachPhoto(agent.post('/api/entries').field('tradition_id', String(id)));
  return note === undefined ? req : req.field('note', note);
}

async function createTradition(title, is_active = true) {
  const tradition = await prisma.tradition.create({
    data: { title, description: 'A campus tradition.', image: '/uploads/traditions/x.jpg', is_active },
  });
  return tradition.tradition_id;
}

beforeAll(async () => {
  await resetDb();
  student = await loginAs('student');
  other = request.agent(app);
  await other.post('/api/auth/signup').send({
    username: 'other',
    first_name: 'Other',
    last_name: 'Student',
    email: 'other@charlotte.edu',
    password: 'password123',
    graduation_year: new Date().getFullYear() + 2,
  }).expect(201);

  traditionId = await createTradition('Touch the Norm statue');
  retiredId = await createTradition('Retired tradition', false);
  raceId = await createTradition('Rub the gold nugget');
  spareId = await createTradition('Ride the light rail');
});

afterAll(() => prisma.$disconnect());

describe('logging', () => {
  test('without a photo returns 400', async () => {
    const res = await student.post('/api/entries').field('tradition_id', String(traditionId));
    expect(res.status).toBe(400);
  });

  test('a note over 500 characters returns 400', async () => {
    const res = await log(student, traditionId, 'x'.repeat(501));
    expect(res.status).toBe(400);
  });

  test('a tradition that does not exist returns 404', async () => {
    const res = await log(student, 999999);
    expect(res.status).toBe(404);
  });

  test('a retired tradition returns 404', async () => {
    const res = await log(student, retiredId);
    expect(res.status).toBe(404);
  });

  test.each([
    ['above the INT4 range', '99999999999'],
    ['in exponent form', '1e0'],
  ])('a tradition_id %s returns 400', async (_, id) => {
    const res = await log(student, id);
    expect(res.status).toBe(400);
  });

  test('a form field over 2 KB is refused by the upload limits', async () => {
    const res = await log(student, traditionId, 'x'.repeat(3000));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Field value too long');
  });

  test('a form with too many fields is refused by the upload limits', async () => {
    let req = log(student, traditionId);
    for (let i = 0; i < 6; i++) req = req.field(`extra${i}`, 'x');
    const res = await req;
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Too many fields');
  });

  test('a photo and an untrimmed note return 201, and the entry is in the list', async () => {
    const res = await log(student, traditionId, '  Did it.  ');
    expect(res.status).toBe(201);
    expect(res.body.entry).toMatchObject({
      tradition_id: traditionId,
      note: 'Did it.',
      tradition: { title: 'Touch the Norm statue', image: '/uploads/traditions/x.jpg' },
    });
    expect(res.body.entry.photo).toMatch(UUID);
    expect(photoFiles(res.body.entry.photo)).toHaveLength(2);

    const list = await student.get('/api/entries');
    expect(list.status).toBe(200);
    expect(list.body.entries.map((e) => e.entry_id)).toEqual([res.body.entry.entry_id]);
  });

  test('a second entry for the same tradition returns 409 and leaves no files', async () => {
    const before = fs.readdirSync(PHOTOS_DIR).length;
    const res = await log(student, traditionId);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Already logged.');
    expect(fs.readdirSync(PHOTOS_DIR)).toHaveLength(before);
  });

  test('user_id and entry_id in the form are ignored', async () => {
    const otherUser = await prisma.user.findUnique({ where: { username: 'other' } });
    const res = await log(student, spareId).field('user_id', String(otherUser.user_id)).field('entry_id', '12345');
    expect(res.status).toBe(201);
    expect(res.body.entry.entry_id).not.toBe(12345);

    const stored = await prisma.entry.findUnique({ where: { entry_id: res.body.entry.entry_id } });
    const studentUser = await prisma.user.findUnique({ where: { username: 'student' } });
    expect(stored.user_id).toBe(studentUser.user_id);
  });

  test('two simultaneous entries for one tradition give one 201 and one 409', async () => {
    const responses = await Promise.all([log(student, raceId), log(student, raceId)]);
    expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
  });
});

describe('editing and removing', () => {
  let entry;

  beforeAll(async () => {
    const res = await student.get('/api/entries');
    entry = res.body.entries.find((e) => e.tradition_id === traditionId);
  });

  test('the note can be changed, and an empty note clears it', async () => {
    const changed = await student.patch(`/api/entries/${entry.entry_id}`).field('note', 'Twice.');
    expect(changed.status).toBe(200);
    expect(changed.body.entry.note).toBe('Twice.');

    const cleared = await student.patch(`/api/entries/${entry.entry_id}`).field('note', '');
    expect(cleared.status).toBe(200);
    expect(cleared.body.entry.note).toBeNull();
  });

  test('the photo can be replaced, and the old files are removed', async () => {
    expect(photoFiles(entry.photo)).toHaveLength(2);

    const res = await attachPhoto(student.patch(`/api/entries/${entry.entry_id}`));
    expect(res.status).toBe(200);
    expect(res.body.entry.photo).toMatch(UUID);
    expect(res.body.entry.photo).not.toBe(entry.photo);
    expect(photoFiles(entry.photo)).toEqual([]);
    expect(photoFiles(res.body.entry.photo)).toHaveLength(2);
    entry = res.body.entry;
  });

  test('a PATCH with nothing returns 400', async () => {
    const res = await student.patch(`/api/entries/${entry.entry_id}`).send({});
    expect(res.status).toBe(400);
  });

  test("another student's PATCH and DELETE return 404 and change nothing", async () => {
    const before = await prisma.entry.findUnique({ where: { entry_id: entry.entry_id } });

    const patch = await other.patch(`/api/entries/${entry.entry_id}`).field('note', 'Mine now.');
    expect(patch.status).toBe(404);
    const photoPatch = await attachPhoto(other.patch(`/api/entries/${entry.entry_id}`));
    expect(photoPatch.status).toBe(404);
    const del = await other.delete(`/api/entries/${entry.entry_id}`);
    expect(del.status).toBe(404);

    expect(await prisma.entry.findUnique({ where: { entry_id: entry.entry_id } })).toEqual(before);
  });

  test("another student's list contains none of this student's entries or photos", async () => {
    await log(other, traditionId).expect(201);
    const res = await other.get('/api/entries');
    expect(res.body.entries).toHaveLength(1);
    expect(res.body.entries[0].entry_id).not.toBe(entry.entry_id);

    const mine = (await student.get('/api/entries')).body.entries.map((e) => e.photo);
    expect(mine).toContain(entry.photo);
    expect(mine).not.toContain(res.body.entries[0].photo);
  });

  test('DELETE returns 204, removes the files, and the tradition can be logged again', async () => {
    const res = await student.delete(`/api/entries/${entry.entry_id}`);
    expect(res.status).toBe(204);
    expect(photoFiles(entry.photo)).toEqual([]);

    const list = await student.get('/api/entries');
    expect(list.body.entries.map((e) => e.tradition_id)).not.toContain(traditionId);

    const again = await log(student, traditionId);
    expect(again.status).toBe(201);
  });
});

test.each([
  ['patch'],
  ['delete'],
])('%s with an id above the INT4 range returns 400', async (method) => {
  const res = await student[method]('/api/entries/99999999999');
  expect(res.status).toBe(400);
});

test.each([
  ['get', '/api/entries'],
  ['post', '/api/entries'],
  ['patch', '/api/entries/1'],
  ['delete', '/api/entries/1'],
])('%s %s without a session returns 401', async (method, url) => {
  const res = await request(app)[method](url);
  expect(res.status).toBe(401);
});

test('deleting a user deletes their entries, suggestions and feedback', async () => {
  const user = await prisma.user.findUnique({ where: { username: 'other' } });
  await prisma.suggestion.create({ data: { user_id: user.user_id, title: 'Idea', description: 'An idea.' } });
  await prisma.feedback.create({ data: { user_id: user.user_id, subject: 'Hi', message: 'Hello.' } });
  const where = { user_id: user.user_id };
  expect(await prisma.entry.count({ where })).toBe(1);

  await prisma.user.delete({ where: { user_id: user.user_id } });

  expect(await prisma.entry.count({ where })).toBe(0);
  expect(await prisma.suggestion.count({ where })).toBe(0);
  expect(await prisma.feedback.count({ where })).toBe(0);
});
