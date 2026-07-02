const express = require('express');
const {
  createOrder,
  completeOrderPayment,
  getMyOrders,
  syncCartPendingOrder,
  getOrderById,
  updateOrder,
  cancelOrder,
} = require('../controllers/orderController');
const { protect } = require('../middleware/jwtAuth');

const router = express.Router();

/**
 * 고객 주문 CRUD (JWT 인증 필수)
 *
 * Create  POST   /api/orders
 * Read    GET    /api/orders
 * Read    GET    /api/orders/:id
 * Update  PUT    /api/orders/:id
 * Update  PATCH  /api/orders/:id/cancel
 * Update  PATCH  /api/orders/:id/payment
 */
router.use(protect);

router.post('/', createOrder);
router.post('/sync-cart', syncCartPendingOrder);
router.get('/', getMyOrders);
router.get('/:id', getOrderById);
router.put('/:id', updateOrder);
router.patch('/:id/payment', completeOrderPayment);
router.patch('/:id/cancel', cancelOrder);

module.exports = router;
