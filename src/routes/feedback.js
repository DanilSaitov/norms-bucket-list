const express = require('express');
const { z } = require('zod');
const router = express.Router();
const feedbackController = require('../controllers/feedback');
const { authenticate, requireRole } = require('../middleware/auth');
const idParam = require('../middleware/idParam');
const validate = require('../middleware/validate');

const feedbackSchema = z.object({
  message: z.string({ error: 'Message is required' })
    .trim()
    .min(1, 'Message is required')
    .max(1000, 'Message must be 1000 characters or less'),
});

const statusSchema = z.object({
  status: z.enum(['unread', 'read'], { error: 'Status must be unread or read' }),
});

router.post('/', authenticate, (req, res, next) => {
  if (req.role === 'admin') {
    return res.status(403).json({ error: 'Admin users cannot submit feedback' });
  }
  next();
}, validate(feedbackSchema), feedbackController.submitFeedback);
router.get('/', authenticate, requireRole('admin'), feedbackController.getAllFeedback);
router.patch('/:feedbackId/status', authenticate, requireRole('admin'), idParam('feedbackId'), validate(statusSchema), feedbackController.updateFeedbackStatus);

module.exports = router;
