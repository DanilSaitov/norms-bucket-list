const express = require('express');
const { z } = require('zod');
const router = express.Router();
const feedbackController = require('../controllers/feedback');
const { authenticate, requireRole } = require('../middleware/auth');
const idParam = require('../middleware/idParam');
const validate = require('../middleware/validate');

const feedbackSchema = z.object({
  subject: z.string({ error: 'Subject is required' })
    .trim()
    .min(1, 'Subject is required')
    .max(100, 'Subject must be 100 characters or less'),
  message: z.string({ error: 'Message is required' })
    .trim()
    .min(1, 'Message is required')
    .max(1000, 'Message must be 1000 characters or less'),
});

router.post('/', authenticate, (req, res, next) => {
  if (req.role === 'admin') {
    return res.status(403).json({ error: 'Admin users cannot submit feedback' });
  }
  next();
}, validate(feedbackSchema), feedbackController.submitFeedback);
router.get('/', authenticate, requireRole('admin'), feedbackController.getAllFeedback);
router.patch('/:feedbackId/status', authenticate, requireRole('admin'), idParam('feedbackId'), feedbackController.updateFeedbackStatus);

module.exports = router;
