const express = require('express');
const { z } = require('zod');
const router = express.Router();
const entriesController = require('../controllers/entries');
const upload = require('../middleware/upload');
const { authenticate } = require('../middleware/auth');
const idParam = require('../middleware/idParam');
const validate = require('../middleware/validate');
const { uploadLimiter } = require('../middleware/rateLimits');

const note = z.string({ error: 'Note must be text' })
  .trim()
  .max(500, 'Note must be 500 characters or less')
  .transform((value) => value || null)
  .optional();

const createSchema = z.object({
  tradition_id: z.string({ error: 'Invalid tradition id' })
    .regex(/^\d+$/, 'Invalid tradition id')
    .transform(Number)
    .pipe(z.number().positive('Invalid tradition id').max(idParam.MAX_ID, 'Invalid tradition id')),
  note,
});

const updateSchema = z.object({ note });

router.use(authenticate);

router.get('/', entriesController.listEntries);
router.post('/', uploadLimiter, upload('photo'), validate(createSchema), entriesController.createEntry);
router.patch('/:entryId', idParam('entryId'), uploadLimiter, upload('photo'), validate(updateSchema), entriesController.updateEntry);
router.delete('/:entryId', idParam('entryId'), entriesController.deleteEntry);

module.exports = router;
