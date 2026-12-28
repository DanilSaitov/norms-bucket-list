const prisma = require('../config/database');

async function submitTraditionSuggestion(req, res) {
  const { title, description } = req.body;

  const suggestion = await prisma.suggestion.create({
    data: {
      user_id: req.userId,
      title,
      description,
      status: 'pending',
    },
  });

  return res.status(201).json({ suggestion });
}

async function getTraditionSuggestions(req, res) {
  const { status } = req.query;
  const whereClause = {};

  if (status && ['pending', 'approved', 'denied'].includes(status)) {
    whereClause.status = status;
  }

  const suggestions = await prisma.suggestion.findMany({
    where: whereClause,
    include: {
      user: {
        select: {
          user_id: true,
          username: true,
          first_name: true,
          last_name: true,
        },
      },
    },
    orderBy: { submitted_at: 'desc' },
  });

  return res.json({ suggestions });
}

// Only dismisses: approving is creating the tradition. A suggestion that is gone or no longer pending,
// even one handled a moment ago elsewhere, matches nothing (P2025, a 404).
async function reviewTraditionSuggestion(req, res) {
  const suggestion = await prisma.suggestion.update({
    where: { suggestion_id: req.params.suggestionId, status: 'pending' },
    data: {
      status: 'denied',
      reviewed_at: new Date(),
      reviewed_by: req.userId,
    },
    include: {
      user: {
        select: {
          user_id: true,
          username: true,
          first_name: true,
          last_name: true,
        },
      },
    },
  });

  return res.json({ suggestion });
}

module.exports = {
  submitTraditionSuggestion,
  getTraditionSuggestions,
  reviewTraditionSuggestion,
};
