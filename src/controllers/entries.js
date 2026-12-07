// Every query is scoped to req.userId, so another student's entry is simply not found.

const prisma = require('../config/database');

const entryFields = {
  entry_id: true,
  tradition_id: true,
  photo: true,
  note: true,
  created_at: true,
  tradition: { select: { title: true, image: true } },
};

function photoPath(file) {
  return `/uploads/submissions/${file.filename}`;
}

async function listEntries(req, res) {
  const entries = await prisma.entry.findMany({
    where: { user_id: req.userId },
    select: entryFields,
    orderBy: { created_at: 'desc' },
  });

  return res.json({ entries });
}

async function createEntry(req, res) {
  const { tradition_id, note } = req.body;

  if (!req.file) {
    return res.status(400).json({ error: 'Photo is required' });
  }

  const tradition = await prisma.tradition.findFirst({
    where: { tradition_id, is_active: true },
    select: { tradition_id: true },
  });

  if (!tradition) {
    return res.status(404).json({ error: 'Tradition not found' });
  }

  // The unique constraint, not a prior check, is what stops a second entry for the same tradition.
  try {
    const entry = await prisma.entry.create({
      data: { user_id: req.userId, tradition_id, photo: photoPath(req.file), note },
      select: entryFields,
    });
    return res.status(201).json({ entry });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Already logged.' });
    }
    throw err;
  }
}

async function updateEntry(req, res) {
  const { note } = req.body;

  if (!req.file && note === undefined) {
    return res.status(400).json({ error: 'No changes provided' });
  }

  const entry = await prisma.entry.update({
    where: { entry_id: req.params.entryId, user_id: req.userId },
    data: { note, ...(req.file && { photo: photoPath(req.file) }) },
    select: entryFields,
  });

  return res.json({ entry });
}

async function deleteEntry(req, res) {
  await prisma.entry.delete({
    where: { entry_id: req.params.entryId, user_id: req.userId },
  });

  return res.status(204).end();
}

module.exports = {
  listEntries,
  createEntry,
  updateEntry,
  deleteEntry,
};
