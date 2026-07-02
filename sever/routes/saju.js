const express = require('express');
const { analyzeSajuHandler } = require('../controllers/sajuController');

const router = express.Router();

/** POST /api/saju/analyze — 로그인 불필요, 누구나 사용 가능 */
router.post('/analyze', analyzeSajuHandler);

module.exports = router;
