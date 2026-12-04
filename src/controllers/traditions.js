const prisma = require('../config/database');
const { Tags_enum } = require('@prisma/client');

const VALID_TAGS = new Set(Object.values(Tags_enum));
const CATEGORY_TAGS = new Set(['sports', 'academic', 'social']);

const sortByTable = {
  azAsc: { title: 'asc' },
  azDesc: { title: 'desc' },
  createAsc: { created_at: 'asc' },
  createDesc: { created_at: 'desc' },
};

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

  const sortBy = req.query.sortBy;

  const { tags: tagFilters, invalid: invalidTagFilters } = parseTagsInput(req.query.tags);

  if (invalidTagFilters.length > 0) {
    return res.status(400).json({
      error: 'Invalid tags in query',
      invalid_tags: invalidTagFilters,
      allowed_tags: [...VALID_TAGS],
    });
  }

  let orderClause = { created_at: 'desc' };
  if (sortBy) {
    orderClause = sortByTable[sortBy];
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

  const traditions = await prisma.traditions.findMany({
    where: whereClause,
    include: { tags: { select: { tag: true } } },
    orderBy: orderClause,
  });

  res.json(traditions);
}

async function createTradition(req, res) {
  const {
    title,
    description,
    category,
    image,
    intermittent = false,
    is_active = true,
    tags,
  } = req.body;

  if (!title || !description || !image) {
    return res.status(400).json({ error: 'title, description, and image are required' });
  }

  const { tags: parsedTags, invalid: invalidTags } = parseTagsInput(tags);

  if (invalidTags.length > 0) {
    return res.status(400).json({
      error: 'Invalid tags in request body',
      invalid_tags: invalidTags,
      allowed_tags: [...VALID_TAGS],
    });
  }

  const normalizedCategoryInput = normalizeTagValue(category);
  const resolvedCategory = CATEGORY_TAGS.has(normalizedCategoryInput)
    ? normalizedCategoryInput
    : (parsedTags.find((tag) => CATEGORY_TAGS.has(tag)) || 'social');

  const created = await prisma.traditions.create({
    data: {
      title,
      description,
      category: resolvedCategory,
      image,
      intermittent: Boolean(intermittent),
      is_active: Boolean(is_active),
      ...(parsedTags.length > 0
        ? { tags: { create: parsedTags.map((tag) => ({ tag })) } }
        : {}),
    },
    include: { tags: { select: { tag: true } } },
  });

  return res.status(201).json(created);
}

function getTraditionTags(req, res) {
  return res.json({ tags: [...VALID_TAGS] });
}

async function updateTradition(req, res) {
  const { title, description, image, tags } = req.body;

  if (!title || !description || !image) {
    return res.status(400).json({ error: 'title, description, and image are required' });
  }

  const { tags: parsedTags, invalid: invalidTags } = parseTagsInput(tags);

  if (invalidTags.length > 0) {
    return res.status(400).json({
      error: 'Invalid tags in request body',
      invalid_tags: invalidTags,
      allowed_tags: [...VALID_TAGS],
    });
  }

  const updated = await prisma.traditions.update({
    where: { tradition_id: req.params.traditionId },
    data: {
      title,
      description,
      image,
      tags: {
        deleteMany: {},
        ...(parsedTags.length > 0
          ? { create: parsedTags.map((tag) => ({ tag })) }
          : {}),
      },
    },
    include: { tags: { select: { tag: true } } },
  });

  return res.json({ tradition: updated });
}

async function deleteTradition(req, res) {
  const where = { tradition_id: req.params.traditionId };

  await prisma.tradition_Submissions.deleteMany({ where });
  await prisma.tag.deleteMany({ where });
  await prisma.traditions.delete({ where });

  return res.json({ success: true });
}

function uploadTraditionImage(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'Image file is required' });
  }

  return res.status(201).json({ image: `/uploads/traditions/${req.file.filename}` });
}

module.exports = {
  traditionsSearch,
  getTraditionTags,
  createTradition,
  updateTradition,
  deleteTradition,
  uploadTraditionImage,
};
