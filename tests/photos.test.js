const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const sharp = require('sharp');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { photoPath, PHOTOS_DIR, BANNERS_DIR } = require('../src/photos');
const { resetDb, loginAs } = require('./helpers');

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const MB = 1024 * 1024;
const overLimit = Buffer.alloc(20 * MB + 1);

let student;
let other;
let traditionIds;

async function signUp(username) {
  const agent = request.agent(app);
  await agent.post('/api/auth/signup').send({
    username,
    first_name: 'Test',
    last_name: 'Student',
    email: `${username}@charlotte.edu`,
    password: 'password123',
    graduation_year: new Date().getFullYear() + 2,
  }).expect(201);
  return agent;
}

function picture(width, height) {
  return sharp({ create: { width, height, channels: 3, background: '#046a38' } });
}

// Read through a buffer: sharp keeps files it opened locked on Windows, and the app has to delete them.
function metadata(file) {
  return sharp(fs.readFileSync(file)).metadata();
}

function photoFiles(name) {
  return [photoPath(name), photoPath(name, 'thumb')].filter((file) => fs.existsSync(file));
}

async function logEntry(agent, file, options = { filename: 'photo.jpg', contentType: 'image/jpeg' }) {
  return agent.post('/api/entries')
    .field('tradition_id', String(traditionIds.pop()))
    .attach('photo', file, options);
}

beforeAll(async () => {
  await resetDb();
  student = await loginAs('student');
  other = await signUp('other');

  traditionIds = [];
  for (let i = 0; i < 20; i++) {
    const tradition = await prisma.tradition.create({
      data: { title: `Tradition ${i}`, description: 'A campus tradition.', image: '/uploads/traditions/x.jpg' },
    });
    traditionIds.push(tradition.tradition_id);
  }
});

afterAll(() => prisma.$disconnect());

describe('uploads', () => {
  test('an HTML file sent as image/png is refused, and nothing is written', async () => {
    const before = fs.readdirSync(PHOTOS_DIR).length;
    const res = await logEntry(student, Buffer.from('<html><script>alert(document.cookie)</script></html>'), {
      filename: 'proof.html',
      contentType: 'image/png',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('That file is not a photo we can read. Use a JPEG or PNG.');
    expect(fs.readdirSync(PHOTOS_DIR)).toHaveLength(before);
  });

  test('a JPEG with GPS data, an ICC profile and XMP is stored as WebP with none of them', async () => {
    const jpeg = await picture(64, 48)
      .jpeg()
      .withExif({ IFD0: { Make: 'NormCam' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '35/1 18/1 23/1' } })
      .withIccProfile('p3')
      .withXmp('<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"/></x:xmpmeta>')
      .toBuffer();
    const input = await sharp(jpeg).metadata();
    expect([input.exif, input.icc, input.xmp].every(Boolean)).toBe(true);

    const res = await logEntry(student, jpeg);
    expect(res.status).toBe(201);

    const files = photoFiles(res.body.entry.photo);
    expect(files).toHaveLength(2);
    for (const file of files) {
      const stored = await metadata(file);
      expect(stored.format).toBe('webp');
      expect(stored.exif).toBeUndefined();
      expect(stored.icc).toBeUndefined();
      expect(stored.xmp).toBeUndefined();
    }
  });

  test('the EXIF orientation is applied', async () => {
    const jpeg = await picture(80, 40).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    const res = await logEntry(student, jpeg);
    expect(res.status).toBe(201);

    const stored = await metadata(photoPath(res.body.entry.photo));
    expect([stored.width, stored.height]).toEqual([40, 80]);
  });

  test('an animated GIF is stored as a single frame', async () => {
    const frames = await Promise.all(['#046a38', '#a49665'].map((background) =>
      sharp({ create: { width: 20, height: 20, channels: 3, background } }).png().toBuffer()));
    const gif = await sharp(frames, { join: { animated: true } }).gif().toBuffer();
    expect((await sharp(gif).metadata()).pages).toBe(2);

    const res = await logEntry(student, gif, { filename: 'loop.gif', contentType: 'image/gif' });
    expect(res.status).toBe(201);
    expect((await metadata(photoPath(res.body.entry.photo))).pages ?? 1).toBe(1);
  });

  test('a TIFF is refused', async () => {
    const res = await logEntry(student, await picture(20, 20).tiff().toBuffer(), { filename: 'scan.tif', contentType: 'image/tiff' });
    expect(res.status).toBe(400);
  });

  test('an image over 50 megapixels is refused, and nothing is written', async () => {
    const huge = await picture(8000, 8000).png().toBuffer();
    const before = fs.readdirSync(PHOTOS_DIR).length;
    const res = await logEntry(student, huge, { filename: 'huge.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('That file is not a photo we can read. Use a JPEG or PNG.');
    expect(fs.readdirSync(PHOTOS_DIR)).toHaveLength(before);
  });

  test('a 3000-pixel image is stored at 1600 on its long edge, with a thumbnail of at most 400', async () => {
    const res = await logEntry(student, await picture(3000, 2000).png().toBuffer(), { filename: 'big.png' });
    expect(res.status).toBe(201);

    const full = await metadata(photoPath(res.body.entry.photo));
    expect([full.width, full.height]).toEqual([1600, 1067]);
    const thumb = await metadata(photoPath(res.body.entry.photo, 'thumb'));
    expect(Math.max(thumb.width, thumb.height)).toBe(400);
  });

  test('a file over 20 MB is refused with 400 and the limit', async () => {
    const res = await logEntry(student, overLimit);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('That photo is too large. The limit is 20 MB.');
  });

  test('a photo between 10 and 20 MB is accepted', async () => {
    // Noise does not compress, so an uncompressed 2000 x 2000 PNG is about 12 MB.
    const noise = await sharp(crypto.randomBytes(2000 * 2000 * 3), { raw: { width: 2000, height: 2000, channels: 3 } })
      .png({ compressionLevel: 0 })
      .toBuffer();
    expect(noise.length).toBeGreaterThan(10 * MB);
    expect(noise.length).toBeLessThan(20 * MB);

    const res = await logEntry(student, noise, { filename: 'noise.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
  });

  test('an SVG is refused', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>');
    const res = await logEntry(student, svg, { filename: 'photo.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/photos/:name', () => {
  let name;

  beforeAll(async () => {
    const res = await logEntry(other, await picture(1200, 900).jpeg().toBuffer());
    name = res.body.entry.photo;
  });

  test('serves the owner a private WebP that the browser must revalidate', async () => {
    const res = await other.get(`/api/photos/${name}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/webp');
    expect(res.headers['cache-control']).toBe('private, no-cache');
    expect(res.headers['cross-origin-resource-policy']).toBe('same-origin');
  });

  test('a revalidation is 304 for the owner only: 404 for another student, 401 signed out', async () => {
    const { etag } = (await other.get(`/api/photos/${name}`)).headers;
    const ask = (agent) => agent.get(`/api/photos/${name}`).set('If-None-Match', etag);

    expect((await ask(other)).status).toBe(304);
    expect((await ask(student)).status).toBe(404);
    expect((await ask(request(app))).status).toBe(401);
  });

  test('?size=thumb returns a smaller file', async () => {
    const full = await other.get(`/api/photos/${name}`);
    const thumb = await other.get(`/api/photos/${name}?size=thumb`);
    expect(thumb.status).toBe(200);
    expect(thumb.body.length).toBeLessThan(full.body.length);
  });

  test("another student's photo is not found", async () => {
    const res = await student.get(`/api/photos/${name}`);
    expect(res.status).toBe(404);
  });

  test('a photo that does not exist is not found', async () => {
    const res = await other.get('/api/photos/00000000-0000-4000-8000-000000000000');
    expect(res.status).toBe(404);
  });

  test('requires a session', async () => {
    const res = await request(app).get(`/api/photos/${name}`);
    expect(res.status).toBe(401);
  });

  test.each([
    ['not a UUID', 'photo'],
    ['an encoded path', '..%2F..%2Fpackage.json'],
    ['a UUID with a path after it', `${name}%2F..%2F..%2Fpackage.json`],
  ])('a name that is %s is not found', async (_, value) => {
    const res = await other.get(`/api/photos/${value}`);
    expect(res.status).toBe(404);
  });

  test('a ../ path does not reach a file', async () => {
    const res = await other.get('/api/photos/../../package.json');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/json/);
  });

  test("the owner's photo whose file is gone is the same 404", async () => {
    fs.rmSync(photoPath(name));
    const res = await other.get(`/api/photos/${name}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });
});

describe('avatar', () => {
  let first;

  test('PUT stores it, and only its owner can fetch it', async () => {
    const res = await student.put('/api/auth/me/avatar').attach('photo', await picture(1000, 1000).png().toBuffer(), 'me.png');
    expect(res.status).toBe(200);
    first = res.body.user.avatar;
    expect(first).toMatch(new RegExp(`^${UUID}$`));

    const full = await metadata(photoPath(first));
    expect([full.width, full.height]).toEqual([512, 512]);
    expect((await student.get('/api/auth/me')).body.user.avatar).toBe(first);
    expect((await student.get(`/api/photos/${first}`)).status).toBe(200);
    expect((await other.get(`/api/photos/${first}`)).status).toBe(404);
  });

  test('PUT again replaces it and removes the old files', async () => {
    const res = await student.put('/api/auth/me/avatar').attach('photo', await picture(300, 300).jpeg().toBuffer(), 'me.jpg');
    expect(res.status).toBe(200);
    expect(res.body.user.avatar).not.toBe(first);
    expect(photoFiles(first)).toEqual([]);
    expect(photoFiles(res.body.user.avatar)).toHaveLength(2);
    first = res.body.user.avatar;
  });

  test('PUT with a file that is not an image is refused and keeps the current one', async () => {
    const res = await student.put('/api/auth/me/avatar').attach('photo', Buffer.from('GIF89a not really'), 'me.gif');
    expect(res.status).toBe(400);
    expect((await student.get('/api/auth/me')).body.user.avatar).toBe(first);
  });

  test('DELETE clears it and removes the files', async () => {
    const res = await student.delete('/api/auth/me/avatar');
    expect(res.status).toBe(200);
    expect(res.body.user.avatar).toBeNull();
    expect(photoFiles(first)).toEqual([]);
    expect((await student.get(`/api/photos/${first}`)).status).toBe(404);
  });

  test('PATCH /api/auth/me ignores image fields', async () => {
    const res = await student.patch('/api/auth/me').send({
      first_name: 'Norma',
      avatar: '00000000-0000-4000-8000-000000000000',
      profile_image_url: 'data:image/png;base64,iVBORw0KGgo=',
    });
    expect(res.status).toBe(200);
    expect(res.body.user.avatar).toBeNull();
    expect(res.body.user.profile_image_url).toBeUndefined();
  });

  test('both routes require a session', async () => {
    expect((await request(app).put('/api/auth/me/avatar')).status).toBe(401);
    expect((await request(app).delete('/api/auth/me/avatar')).status).toBe(401);
  });

});

test('the photo budget counts only requests that carry a photo, refused ones too, and never blocks a note edit', async () => {
  const agent = await signUp('limited');
  const entryId = (await logEntry(agent, await picture(40, 30).jpeg().toBuffer())).body.entry.entry_id;
  const editNote = (note) => agent.patch(`/api/entries/${entryId}`).field('note', note);

  for (let i = 0; i < 30; i++) {
    expect((await editNote(`Note ${i}`)).status).toBe(200);
  }
  expect((await agent.put('/api/auth/me/avatar')).status).toBe(400);
  expect((await agent.put('/api/auth/me/avatar').attach('photo', overLimit, 'me.jpg')).status).toBe(400);

  // The logged photo was the 1st; a replacement and 28 unreadable files make 30.
  const replaced = await agent.patch(`/api/entries/${entryId}`).attach('photo', await picture(40, 30).png().toBuffer(), 'again.png');
  expect(replaced.status).toBe(200);
  for (let i = 0; i < 28; i++) {
    expect((await agent.put('/api/auth/me/avatar').attach('photo', Buffer.from('GIF89a not really'), 'me.gif')).status).toBe(400);
  }

  const blocked = await agent.put('/api/auth/me/avatar').attach('photo', await picture(40, 30).png().toBuffer(), 'me.png');
  expect(blocked.status).toBe(429);
  expect(blocked.body.error).toBe('Too many photos this hour. Try again later.');

  expect((await editNote('Still here')).status).toBe(200);
});

describe('racing replacements', () => {
  let racer;

  beforeAll(async () => {
    racer = await signUp('racer');
  });

  test('parallel photo replacements of one entry leave exactly one pair, the one the row names', async () => {
    const created = await logEntry(racer, await picture(100, 100).png().toBuffer());
    const id = created.body.entry.entry_id;
    const before = fs.readdirSync(PHOTOS_DIR).length;

    const responses = await Promise.all(Array.from({ length: 5 }, async (_, i) =>
      racer.patch(`/api/entries/${id}`).attach('photo', await picture(100 + i, 100).png().toBuffer(), 'again.png')));
    expect(responses.map((res) => res.status)).toContain(200);
    responses.forEach((res) => expect([200, 404]).toContain(res.status));

    const { photo } = await prisma.entry.findUnique({ where: { entry_id: id } });
    expect(photoFiles(photo)).toHaveLength(2);
    expect(fs.readdirSync(PHOTOS_DIR)).toHaveLength(before);
  });

  test('parallel avatar uploads leave exactly one pair, the one the row names', async () => {
    const before = fs.readdirSync(PHOTOS_DIR).length;

    const responses = await Promise.all(Array.from({ length: 5 }, async (_, i) =>
      racer.put('/api/auth/me/avatar').attach('photo', await picture(100 + i, 100).png().toBuffer(), 'me.png')));
    expect(responses.map((res) => res.status)).toContain(200);
    responses.forEach((res) => expect([200, 409]).toContain(res.status));
    responses.filter((res) => res.status === 409).forEach((res) => expect(res.body).toEqual({ error: 'Try again.' }));

    const { avatar } = await prisma.user.findUnique({ where: { username: 'racer' } });
    expect(photoFiles(avatar)).toHaveLength(2);
    expect(fs.readdirSync(PHOTOS_DIR)).toHaveLength(before + 2);
  });
});

describe('tradition banners', () => {
  let admin;

  beforeAll(async () => {
    admin = await loginAs('admin');
  });

  test('an SVG is refused', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>');
    const res = await admin.post('/api/traditions/upload-image').attach('image', svg, { filename: 'banner.svg', contentType: 'image/svg+xml' });
    expect(res.status).toBe(400);
  });

  test('a PNG becomes one public WebP under /uploads/traditions/, for this origin only', async () => {
    const before = fs.readdirSync(BANNERS_DIR).length;
    const res = await admin.post('/api/traditions/upload-image').attach('image', await picture(2400, 1200).png().toBuffer(), 'banner.png');
    expect(res.status).toBe(201);
    expect(res.body.image).toMatch(new RegExp(`^/uploads/traditions/${UUID}\\.webp$`));
    expect(fs.readdirSync(BANNERS_DIR)).toHaveLength(before + 1);

    const served = await request(app).get(res.body.image);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toBe('image/webp');
    expect(served.headers['cross-origin-resource-policy']).toBe('same-origin');
    expect((await metadata(path.join(BANNERS_DIR, path.basename(res.body.image)))).width).toBe(1600);
  });

  describe('replaced', () => {
    const bannerFile = (image) => path.join(BANNERS_DIR, path.basename(image));

    async function uploadBanner() {
      const res = await admin.post('/api/traditions/upload-image').attach('image', await picture(200, 100).png().toBuffer(), 'banner.png');
      return res.body.image;
    }

    async function withBanner(image) {
      const tradition = await prisma.tradition.create({ data: { title: 'Banner test', description: 'Test, ignore.', image } });
      return tradition.tradition_id;
    }

    const replace = async (id) => admin.patch(`/api/traditions/${id}`).send({ image: await uploadBanner() });

    test('an uploaded banner is deleted', async () => {
      const old = await uploadBanner();
      const res = await replace(await withBanner(old));
      expect(res.status).toBe(200);
      expect(fs.existsSync(bannerFile(old))).toBe(false);
      expect(fs.existsSync(bannerFile(res.body.tradition.image))).toBe(true);
    });

    test('a banner another tradition still uses stays', async () => {
      const shared = await uploadBanner();
      await withBanner(shared);
      expect((await replace(await withBanner(shared))).status).toBe(200);
      expect(fs.existsSync(bannerFile(shared))).toBe(true);
    });

    test('a seeded banner stays, unchanged', async () => {
      const seeded = '/uploads/traditions/1776912984704-grad.jpg';
      const bytes = await picture(20, 20).jpeg().toBuffer();
      fs.writeFileSync(bannerFile(seeded), bytes);

      expect((await replace(await withBanner(seeded))).status).toBe(200);
      expect(fs.readFileSync(bannerFile(seeded))).toEqual(bytes);
    });
  });
});

test.each([
  ['/uploads/submissions/1776750736639-clubFair.jpg'],
  ['/uploads/photos/anything.webp'],
])('the old public address %s is gone', async (url) => {
  const res = await request(app).get(url);
  expect(res.status).toBe(404);
});
