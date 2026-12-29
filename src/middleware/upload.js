const multer = require('multer');

// A 48 or 50 megapixel phone photo is often 10 to 20 MB.
const MAX_FILE_MB = 20;

// Files stay in memory until src/photos.js has re-encoded them, so a refused request leaves nothing on disk.
// The largest form is tradition_id, note and one photo; anything bigger is refused before it is buffered.
const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_MB * 1024 * 1024,
    files: 1,
    fields: 5,
    fieldSize: 2 * 1024,
    parts: 6,
  },
});

// upload('photo') reads one file from that form field into req.file. With memory storage every
// error multer raises (a limit, an unexpected field, a malformed form) is the client's.
function upload(field) {
  const single = multerUpload.single(field);
  return (req, res, next) => single(req, res, (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: `That photo is too large. The limit is ${MAX_FILE_MB} MB.` });
    }
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    next();
  });
}

module.exports = upload;
