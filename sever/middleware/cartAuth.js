const { protect, ensureSelfOnly } = require('./jwtAuth');
const { findOrCreateByUser } = require('../controllers/cartController');

/**
 * JWT 인증된 사용자의 장바구니를 req.cart에 연결합니다.
 */
const attachUserCart = async (req, res, next) => {
  try {
    req.cart = await findOrCreateByUser(req.user._id);
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '장바구니 정보를 불러오지 못했습니다.',
    });
  }
};

/** JWT 인증 + 본인 확인 + 장바구니 연결 */
const cartAuth = [
  protect,
  ensureSelfOnly({ message: '다른 사용자의 장바구니에 접근할 수 없습니다.' }),
  attachUserCart,
];

module.exports = {
  cartAuth,
  attachUserCart,
};
