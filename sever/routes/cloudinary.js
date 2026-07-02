const express = require('express');
const { signCloudinaryParams } = require('../controllers/cloudinaryController');
const { protect } = require('../middleware/jwtAuth');
const { adminOnly } = require('../middleware/admin');

const router = express.Router();

router.post('/sign', protect, adminOnly, signCloudinaryParams);

module.exports = router;
