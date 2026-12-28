// The only code that reads, writes, deletes or locates image files. Every upload is decoded and
// re-encoded here, so what is stored is always a WebP without the original's metadata.

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require('sharp');

// Tests write real files; keep them out of the project folder.
const UPLOADS_DIR = process.env.NODE_ENV === 'test'
  ? path.join(os.tmpdir(), 'norms-bucket-list-test-uploads')
  : path.join(__dirname, '../uploads');
const PHOTOS_DIR = path.join(UPLOADS_DIR, 'photos');
const BANNERS_DIR = path.join(UPLOADS_DIR, 'traditions');
const THUMB_SIZE = 400;

// Covers a 48-megapixel phone photo. Decoding costs memory per pixel, whatever the file size.
const MAX_INPUT_PIXELS = 50_000_000;

// libvips also reads SVG, TIFF and HEIF; SVG can reference other files, and none of them is a phone photo.
const FORMATS = new Set(['jpeg', 'png', 'webp', 'gif']);

fs.mkdirSync(PHOTOS_DIR, { recursive: true });
fs.mkdirSync(BANNERS_DIR, { recursive: true });

function resize(input, size) {
  return input.resize(size, size, { fit: 'inside', withoutEnlargement: true }).webp().toBuffer();
}

// Resolves to null for anything that is not a readable photo in an accepted format.
async function reencode(buffer, size) {
  const input = sharp(buffer, { autoOrient: true, limitInputPixels: MAX_INPUT_PIXELS });
  const { format } = await input.metadata();
  return FORMATS.has(format) ? resize(input, size) : null;
}

async function savePhoto(buffer, { maxSize, banner = false }) {
  const image = await reencode(buffer, maxSize).catch(() => null);
  if (!image) {
    throw Object.assign(new Error('That file is not a photo we can read. Use a JPEG or PNG.'), { status: 400, expose: true });
  }

  const name = crypto.randomUUID();
  if (banner) {
    await fs.promises.writeFile(path.join(BANNERS_DIR, `${name}.webp`), image);
    return name;
  }

  const thumb = await resize(sharp(image), THUMB_SIZE);
  await fs.promises.writeFile(photoPath(name), image);
  await fs.promises.writeFile(photoPath(name, 'thumb'), thumb);
  return name;
}

function photoPath(name, size) {
  return path.join(PHOTOS_DIR, size === 'thumb' ? `${name}-thumb.webp` : `${name}.webp`);
}

async function deletePhoto(name) {
  await Promise.all([
    fs.promises.rm(photoPath(name), { force: true }),
    fs.promises.rm(photoPath(name, 'thumb'), { force: true }),
  ]);
}

// The seeded banners have other names; they are the owner's files and are never deleted.
const SAVED_BANNER = /^\/uploads\/traditions\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

async function deleteBanner(image) {
  if (SAVED_BANNER.test(image)) {
    await fs.promises.rm(path.join(BANNERS_DIR, path.basename(image)), { force: true });
  }
}

module.exports = { savePhoto, deletePhoto, deleteBanner, photoPath, PHOTOS_DIR, BANNERS_DIR };
