const express = require('express');
const {
  getAdminOrders,
  getAdminOrderStatusCounts,
  getAdminOrderById,
  updateAdminOrder,
  updateAdminOrderStatus,
  deleteAdminOrder,
} = require('../controllers/orderController');
const { protect } = require('../middleware/jwtAuth');
const { adminOnly } = require('../middleware/admin');

const router = express.Router();

/**
 * 관리자 주문 CRUD (JWT + admin)
 *
 * Read    GET    /api/admin/orders?page=1&limit=10&orderStatus=
 * Read    GET    /api/admin/orders/:id
 * Update  PUT    /api/admin/orders/:id
 * Update  PATCH  /api/admin/orders/:id/status
 * Delete  DELETE /api/admin/orders/:id
 */
router.use(protect, adminOnly);

router.get('/', getAdminOrders);
router.get('/status-counts', getAdminOrderStatusCounts);
router.get('/:id', getAdminOrderById);
router.put('/:id', updateAdminOrder);
router.patch('/:id/status', updateAdminOrderStatus);
router.delete('/:id', deleteAdminOrder);

module.exports = router;
