// Feedback Routes
// Defines all feedback API endpoints

const express = require('express');
const { z } = require('zod');
const router = express.Router();
const dbController = require('../controllers/traditionsDbController');
const { authenticate, requireRole } = require('../middleware/auth');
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

/**
 * POST /feedback
 * Submit feedback (students only)
 */
router.post('/', authenticate, (req, res, next) => {
  if (req.role === 'admin') {
    return res.status(403).json({ error: 'Admin users cannot submit feedback' });
  }
  next();
}, validate(feedbackSchema), dbController.submitFeedback);

/**
 * GET /feedback
 * Get all feedback (admin only)
 */
router.get('/', authenticate, requireRole('admin'), dbController.getAllFeedback);

/**
 * PATCH /feedback/:feedbackId/status
 * Update feedback status (admin only)
 */
router.patch('/:feedbackId/status', authenticate, requireRole('admin'), dbController.updateFeedbackStatus);

module.exports = router;