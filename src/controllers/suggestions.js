const prisma = require('../config/database');

async function submitTraditionSuggestion(req, res) {
  const { title, description } = req.body;

  const suggestion = await prisma.tradition_Suggestions.create({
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

  const suggestions = await prisma.tradition_Suggestions.findMany({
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

async function reviewTraditionSuggestion(req, res) {
  const suggestionId = req.params.suggestionId;
  const { action, admin_comment } = req.body;

  if (!['approve', 'deny'].includes(action)) {
    return res.status(400).json({ error: 'Action must be "approve" or "deny"' });
  }

  const suggestion = await prisma.tradition_Suggestions.findUnique({
    where: { suggestion_id: suggestionId },
  });

  if (!suggestion) {
    return res.status(404).json({ error: 'Suggestion not found' });
  }

  if (suggestion.status !== 'pending') {
    return res.status(400).json({ error: 'Suggestion has already been reviewed' });
  }

  const updatedSuggestion = await prisma.tradition_Suggestions.update({
    where: { suggestion_id: suggestionId },
    data: {
      status: action === 'approve' ? 'approved' : 'denied',
      admin_comment: admin_comment || null,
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

  return res.json({ suggestion: updatedSuggestion });
}

module.exports = {
  submitTraditionSuggestion,
  getTraditionSuggestions,
  reviewTraditionSuggestion,
};
