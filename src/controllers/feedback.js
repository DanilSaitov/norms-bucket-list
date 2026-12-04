const prisma = require('../config/database');

async function submitFeedback(req, res) {
  const { subject, message } = req.body;

  const feedback = await prisma.feedback.create({
    data: {
      user_id: req.userId,
      subject,
      message,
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
  const { status } = req.body;

  const validStatuses = ['unread', 'read'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid status. Must be one of: unread, read' });
  }

  const updatedFeedback = await prisma.feedback.update({
    where: { feedback_id: req.params.feedbackId },
    data: { status },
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
