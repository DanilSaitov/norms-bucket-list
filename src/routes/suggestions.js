const express = require('express');
const { z } = require('zod');
const router = express.Router();
const suggestionsController = require('../controllers/suggestions');
const { authenticate, requireRole } = require('../middleware/auth');
const idParam = require('../middleware/idParam');
const validate = require('../middleware/validate');

const suggestionSchema = z.object({
  title: z.string({ error: 'Title is required' })
    .trim()
    .min(1, 'Title is required')
    // A tradition's title, which this becomes, is at most 120.
    .max(120, 'Title must be 120 characters or less'),
  description: z.string({ error: 'Description is required' })
    .trim()
    .min(1, 'Description is required')
    .max(1000, 'Description must be 1000 characters or less'),
});

const reviewSchema = z.object({
  action: z.literal('deny', { error: 'Action must be deny' }),
});

router.post('/suggestions', authenticate, validate(suggestionSchema), suggestionsController.submitTraditionSuggestion);
router.get('/suggestions', authenticate, requireRole('admin'), suggestionsController.getTraditionSuggestions);
router.patch(
  '/suggestions/:suggestionId/review',
  authenticate,
  requireRole('admin'),
  idParam('suggestionId'),
  validate(reviewSchema),
  suggestionsController.reviewTraditionSuggestion,
);

module.exports = router;
