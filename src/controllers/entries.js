// Every query is scoped to req.userId, so another student's entry is simply not found.

const prisma = require('../config/database');
const { savePhoto, deletePhoto } = require('../photos');

const PHOTO_SIZE = 1600;

const entryFields = {
  entry_id: true,
  tradition_id: true,
  photo: true,
  note: true,
  created_at: true,
  tradition: { select: { title: true, image: true } },
};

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

  const photo = await savePhoto(req.file.buffer, { maxSize: PHOTO_SIZE });

  // The unique constraint, not a prior check, is what stops a second entry for the same tradition.
  try {
    const entry = await prisma.entry.create({
      data: { user_id: req.userId, tradition_id, photo, note },
      select: entryFields,
    });
    return res.status(201).json({ entry });
  } catch (err) {
    await deletePhoto(photo);
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Already logged.' });
    }
    throw err;
  }
}

async function updateEntry(req, res) {
  const { note } = req.body;
  const where = { entry_id: req.params.entryId, user_id: req.userId };

  if (!req.file && note === undefined) {
    return res.status(400).json({ error: 'No changes provided' });
  }

  if (!req.file) {
    const entry = await prisma.entry.update({ where, data: { note }, select: entryFields });
    return res.json({ entry });
  }

  const old = await prisma.entry.findUniqueOrThrow({ where, select: { photo: true } });
  const photo = await savePhoto(req.file.buffer, { maxSize: PHOTO_SIZE });

  // Only if the photo is still the one read above: of two racing replacements, the loser gets P2025
  // and removes its own files, so no pair is left without a row.
  let entry;
  try {
    entry = await prisma.entry.update({ where: { ...where, photo: old.photo }, data: { note, photo }, select: entryFields });
  } catch (err) {
    await deletePhoto(photo);
    throw err;
  }

  await deletePhoto(old.photo);
  return res.json({ entry });
}

async function deleteEntry(req, res) {
  const { photo } = await prisma.entry.delete({
    where: { entry_id: req.params.entryId, user_id: req.userId },
  });
  await deletePhoto(photo);

  return res.status(204).end();
}

module.exports = {
  listEntries,
  createEntry,
  updateEntry,
  deleteEntry,
};
