const express = require('express');
const router = express.Router();
const submissionsController = require('../controllers/submissions');
const uploadSubmissionImage = require('../middleware/submissionImageUpload');
const { authenticate, requireRole } = require('../middleware/auth');
const idParam = require('../middleware/idParam');
const { uploadLimiter } = require('../middleware/rateLimits');

const submissionUploadMiddleware = uploadSubmissionImage.single('image_submission');

function handleSubmissionUpload(req, res, next) {
  submissionUploadMiddleware(req, res, (err) => {
    if (!err) return next();

    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Image is too large. Maximum size is 10MB.' });
    }

    return res.status(400).json({ error: err.message || 'Invalid image upload.' });
  });
}

router.get('/submissions/me', authenticate, submissionsController.getMySubmissions);
router.get('/submissions/me/pending', authenticate, submissionsController.getMyPendingSubmissions);
router.get('/submissions/me/completed', authenticate, submissionsController.getMyCompletedSubmissions);
router.get('/:traditionId/submissions/me', authenticate, idParam('traditionId'), submissionsController.getMyTraditionSubmission);
router.post(
  '/:traditionId/submissions',
  authenticate,
  idParam('traditionId'),
  uploadLimiter,
  handleSubmissionUpload,
  submissionsController.createTraditionSubmission,
);

router.get('/review/pending-traditions', authenticate, requireRole('admin'), submissionsController.getTraditionsAwaitingReview);
router.get('/review/traditions/:traditionId/submissions', authenticate, requireRole('admin'), idParam('traditionId'), submissionsController.getTraditionPendingSubmissions);
router.patch('/review/submissions/:submissionId', authenticate, requireRole('admin'), idParam('submissionId'), submissionsController.reviewTraditionSubmission);

module.exports = router;
