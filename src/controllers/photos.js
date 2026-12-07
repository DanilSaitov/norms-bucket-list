const prisma = require('../config/database');
const { photoPath } = require('../photos');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function notFound(res) {
  return res.status(404).json({ error: 'Not found' });
}

// A photo is served only to the student whose entry or avatar it is; any other name is not found.
async function getPhoto(req, res, next) {
  const { name } = req.params;
  const owner = UUID.test(name) && await prisma.user.findFirst({
    where: {
      user_id: req.userId,
      OR: [{ avatar: name }, { entries: { some: { photo: name } } }],
    },
    select: { user_id: true },
  });

  if (!owner) {
    return notFound(res);
  }

  res.sendFile(photoPath(name, req.query.size), {
    headers: {
      // A replaced photo gets a new name, so a cached copy never goes stale.
      'Cache-Control': 'private, max-age=31536000, immutable',
      // The interface runs on another localhost port, which is the same site.
      'Cross-Origin-Resource-Policy': 'same-site',
    },
  }, (err) => {
    if (!err || res.headersSent) return;
    // Replaced or deleted between the query and the read.
    if (err.code === 'ENOENT') return notFound(res);
    next(err);
  });
}

module.exports = { getPhoto };
