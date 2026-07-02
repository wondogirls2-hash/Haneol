const express = require('express');
const {
  getNaverAuthUrl,
  naverCallback,
} = require('../controllers/socialAuthController');

const router = express.Router();

router.get('/naver/url', getNaverAuthUrl);
router.get('/naver/callback', naverCallback);

module.exports = router;
