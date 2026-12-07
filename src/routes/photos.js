const express = require('express');
const router = express.Router();
const photosController = require('../controllers/photos');
const { authenticate } = require('../middleware/auth');

router.get('/:name', authenticate, photosController.getPhoto);

module.exports = router;
