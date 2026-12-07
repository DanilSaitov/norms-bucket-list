const express = require('express');
const { z } = require('zod');
const router = express.Router();
const entriesController = require('../controllers/entries');
const uploadEntryPhoto = require('../middleware/entryPhotoUpload');
const { authenticate } = require('../middleware/auth');
const idParam = require('../middleware/idParam');
const validate = require('../middleware/validate');
const { uploadLimiter } = require('../middleware/rateLimits');

const photoUploadMiddleware = uploadEntryPhoto.single('photo');

function handlePhotoUpload(req, res, next) {
  photoUploadMiddleware(req, res, (err) => {
    if (!err) return next();

    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Image is too large. Maximum size is 10MB.' });
    }

    return res.status(400).json({ error: err.message || 'Invalid image upload.' });
  });
}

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
router.post('/', uploadLimiter, handlePhotoUpload, validate(createSchema), entriesController.createEntry);
router.patch('/:entryId', idParam('entryId'), uploadLimiter, handlePhotoUpload, validate(updateSchema), entriesController.updateEntry);
router.delete('/:entryId', idParam('entryId'), entriesController.deleteEntry);

module.exports = router;
