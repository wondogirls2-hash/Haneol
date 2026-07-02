const express = require('express');
const {
  createUser,
  loginUser,
  autoLoginUser,
  getMe,
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
} = require('../controllers/userController');
const {
  findEmail,
  requestPasswordReset,
  resetPassword,
} = require('../controllers/accountRecoveryController');
const { kakaoLogin } = require('../controllers/socialAuthController');
const { protect } = require('../middleware/jwtAuth');

const router = express.Router();

router.post('/login', loginUser);
router.post('/auto-login', autoLoginUser);
router.get('/me', protect, getMe);

router.post('/register', createUser);
router.post('/', createUser);

router.post('/find-id', findEmail);
router.post('/password-reset/request', requestPasswordReset);
router.post('/password-reset/confirm', resetPassword);

router.post('/social/kakao', kakaoLogin);

router.get('/', getUsers);
router.get('/:id', getUserById);

router.put('/:id', updateUser);
router.delete('/:id', deleteUser);

module.exports = router;
