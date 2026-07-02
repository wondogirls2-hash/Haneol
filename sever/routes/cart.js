const express = require('express');
const {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
} = require('../controllers/cartController');
const { cartAuth } = require('../middleware/cartAuth');

const router = express.Router();

/**
 * 장바구니 API (JWT 인증 필수, 유저별 1개)
 *
 * GET    /api/cart
 * POST   /api/cart/items          body: { productId, quantity? }
 * PATCH  /api/cart/items/:productId body: { quantity }
 * DELETE /api/cart/items/:productId
 * DELETE /api/cart
 */
router.use(cartAuth);

router.get('/', getCart);
router.post('/items', addCartItem);
router.patch('/items/:productId', updateCartItem);
router.delete('/items/:productId', removeCartItem);
router.delete('/', clearCart);

module.exports = router;
