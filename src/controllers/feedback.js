const prisma = require('../config/database');

async function submitFeedback(req, res) {
  const feedback = await prisma.feedback.create({
    data: {
      user_id: req.userId,
      message: req.body.message,
    },
  });

  return res.status(201).json({ feedback });
}

async function getAllFeedback(req, res) {
  const feedback = await prisma.feedback.findMany({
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

  return res.json({ feedback });
}

async function updateFeedbackStatus(req, res) {
  const updatedFeedback = await prisma.feedback.update({
    where: { feedback_id: req.params.feedbackId },
    data: { status: req.body.status },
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

  return res.json({ feedback: updatedFeedback });
}

module.exports = {
  submitFeedback,
  getAllFeedback,
  updateFeedbackStatus,
};
