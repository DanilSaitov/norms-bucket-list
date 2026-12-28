const express = require('express');
const { z } = require('zod');
const { TagName } = require('@prisma/client');
const router = express.Router();
const traditionsController = require('../controllers/traditions');
const upload = require('../middleware/upload');
const { authenticate, requireRole } = require('../middleware/auth');
const idParam = require('../middleware/idParam');
const validate = require('../middleware/validate');
const { uploadLimiter } = require('../middleware/rateLimits');

const fields = {
  title: z.string({ error: 'Title is required' })
    .trim()
    .min(1, 'Title must be 1–120 characters')
    .max(120, 'Title must be 1–120 characters'),
  description: z.string({ error: 'Description is required' })
    .trim()
    .min(1, 'Description must be 1–2000 characters')
    .max(2000, 'Description must be 1–2000 characters'),
  image: z.string({ error: 'Image is required' })
    .regex(/^\/uploads\/traditions\/[\w-][\w.-]*$/, 'Image must be an uploaded tradition image'),
  tags: z.array(z.enum(TagName, { error: 'Unknown tag' }), { error: 'Tags must be a list' })
    .min(1, 'Choose at least one tag')
    .transform((tags) => [...new Set(tags)]),
  seasonal: z.boolean({ error: 'Seasonal must be true or false' }),
};

const createSchema = z.object({
  ...fields,
  seasonal: fields.seasonal.default(false),
  suggestion_id: z.int({ error: 'Invalid suggestion id' }).positive('Invalid suggestion id').max(idParam.MAX_ID, 'Invalid suggestion id').optional(),
});

const updateSchema = z.object({
  ...fields,
  is_active: z.boolean({ error: 'Active must be true or false' }),
}).partial().refine((body) => Object.keys(body).length > 0, 'No changes provided');

router.get('/', traditionsController.traditionsSearch);
router.get('/all', authenticate, requireRole('admin'), traditionsController.listAllTraditions);
router.get('/tags', traditionsController.getTraditionTags);
router.post('/', authenticate, requireRole('admin'), validate(createSchema), traditionsController.createTradition);
router.patch('/:traditionId', authenticate, requireRole('admin'), idParam('traditionId'), validate(updateSchema), traditionsController.updateTradition);
router.post('/upload-image', authenticate, requireRole('admin'), uploadLimiter, upload('image'), traditionsController.uploadTraditionImage);

module.exports = router;
