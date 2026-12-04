const express = require('express');
const router = express.Router();
const traditionsController = require('../controllers/traditions');
const uploadTraditionImage = require('../middleware/traditionImageUpload');
const { authenticate, requireRole } = require('../middleware/auth');
const idParam = require('../middleware/idParam');
const { uploadLimiter } = require('../middleware/rateLimits');

router.get('/', traditionsController.traditionsSearch);
router.get('/tags', traditionsController.getTraditionTags);
router.post('/', authenticate, requireRole('admin'), traditionsController.createTradition);
router.patch('/:traditionId', authenticate, requireRole('admin'), idParam('traditionId'), traditionsController.updateTradition);
router.delete('/:traditionId', authenticate, requireRole('admin'), idParam('traditionId'), traditionsController.deleteTradition);
router.post('/upload-image', authenticate, requireRole('admin'), uploadLimiter, uploadTraditionImage.single('image'), traditionsController.uploadTraditionImage);

module.exports = router;
