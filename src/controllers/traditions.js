// Admin request bodies are validated by the schemas in routes/traditions.js.

const prisma = require('../config/database');
const { TagName } = require('@prisma/client');
const { savePhoto, deleteBanner } = require('../photos');

const VALID_TAGS = new Set(Object.values(TagName));
const withTags = { tags: { select: { tag: true } } };

function normalizeTagValue(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function parseTagsInput(input) {
  if (input == null) return { tags: [], invalid: [] };

  const rawValues = Array.isArray(input)
    ? input
    : String(input).split(',').map((value) => value.trim());

  const normalized = rawValues.map(normalizeTagValue).filter(Boolean);

  const uniqueTags = [...new Set(normalized)];
  const tags = [];
  const invalid = [];

  uniqueTags.forEach((tag) => {
    if (VALID_TAGS.has(tag)) {
      tags.push(tag);
    } else {
      invalid.push(tag);
    }
  });

  return { tags, invalid };
}

async function traditionsSearch(req, res) {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const normalizedSearch = normalizeTagValue(search);
  const searchAsTag = VALID_TAGS.has(normalizedSearch) ? normalizedSearch : null;

  const { tags: tagFilters, invalid: invalidTagFilters } = parseTagsInput(req.query.tags);

  if (invalidTagFilters.length > 0) {
    return res.status(400).json({
      error: 'Invalid tags in query',
      invalid_tags: invalidTagFilters,
      allowed_tags: [...VALID_TAGS],
    });
  }

  const whereClause = { is_active: true };

  if (search) {
    whereClause.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];

    if (searchAsTag) {
      whereClause.OR.push({ tags: { some: { tag: searchAsTag } } });
    }
  }

  if (tagFilters.length > 0) {
    whereClause.tags = { some: { tag: { in: tagFilters } } };
  }

  const traditions = await prisma.tradition.findMany({
    where: whereClause,
    include: withTags,
    orderBy: { created_at: 'desc' },
  });

  res.json(traditions);
}

async function listAllTraditions(req, res) {
  const traditions = await prisma.tradition.findMany({
    include: withTags,
    orderBy: { created_at: 'desc' },
  });

  res.json(traditions);
}

// With a suggestion_id, the suggestion is approved in the same transaction. If it is gone or no longer
// pending, the update finds nothing (P2025, a 404) and the tradition is rolled back.
async function createTradition(req, res) {
  const { tags, suggestion_id, ...fields } = req.body;

  const created = await prisma.$transaction(async (tx) => {
    const tradition = await tx.tradition.create({
      data: { ...fields, tags: { create: tags.map((tag) => ({ tag })) } },
      include: withTags,
    });
    if (suggestion_id) {
      await tx.suggestion.update({
        where: { suggestion_id, status: 'pending' },
        data: { status: 'approved', reviewed_at: new Date(), reviewed_by: req.userId },
      });
    }
    return tradition;
  });

  return res.status(201).json(created);
}

function getTraditionTags(req, res) {
  return res.json({ tags: [...VALID_TAGS] });
}

async function updateTradition(req, res) {
  const { tags, ...fields } = req.body;
  const where = { tradition_id: req.params.traditionId };
  const before = fields.image && await prisma.tradition.findUnique({ where, select: { image: true } });

  const updated = await prisma.tradition.update({
    where,
    data: {
      ...fields,
      ...(tags && { tags: { deleteMany: {}, create: tags.map((tag) => ({ tag })) } }),
    },
    include: withTags,
  });

  if (before && before.image !== updated.image && await prisma.tradition.count({ where: { image: before.image } }) === 0) {
    await deleteBanner(before.image);
  }

  return res.json({ tradition: updated });
}

async function uploadTraditionImage(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'Image file is required' });
  }

  const name = await savePhoto(req.file.buffer, { maxSize: 1600, banner: true });
  return res.status(201).json({ image: `/uploads/traditions/${name}.webp` });
}

module.exports = {
  traditionsSearch,
  listAllTraditions,
  getTraditionTags,
  createTradition,
  updateTradition,
  uploadTraditionImage,
};
