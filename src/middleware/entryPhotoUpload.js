const fs = require('fs');
const path = require('path');
const multer = require('multer');

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

const uploadDir = path.join(__dirname, '../../uploads/submissions');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const sanitizedBase = file.originalname
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '-');
    const extension = path.extname(file.originalname) || '.jpg';
    cb(null, `${Date.now()}-${sanitizedBase}${extension}`);
  },
});

const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
    return cb(new Error('Unsupported image type. Use JPG, PNG, WEBP, GIF, or HEIC.'));
  }

  return cb(null, true);
};

const uploadEntryPhoto = multer({
  storage,
  fileFilter,
  // The form is tradition_id, note and one photo; anything bigger is refused before it is buffered.
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
    fields: 5,
    fieldSize: 2 * 1024,
    parts: 6,
  },
});

module.exports = uploadEntryPhoto;
