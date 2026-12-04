// Feedback Routes
// Defines all feedback API endpoints

const express = require('express');
const router = express.Router();
const dbController = require('../controllers/traditionsDbController');
const { authenticate, requireRole } = require('../middleware/auth');

/**
 * POST /feedback
 * Submit feedback (students only)
 */
router.post('/', authenticate, (req, res, next) => {
  if (req.role === 'admin') {
    return res.status(403).json({ error: 'Admin users cannot submit feedback' });
  }
  next();
}, dbController.submitFeedback);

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