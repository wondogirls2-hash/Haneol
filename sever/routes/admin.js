const express = require('express');
const { getAdminDashboard } = require('../controllers/userController');
const { getAdminProducts } = require('../controllers/productController');
const { getAdminSalesAnalytics } = require('../controllers/salesController');
const adminOrderRoutes = require('./adminOrders');
const { protect } = require('../middleware/jwtAuth');
const { adminOnly } = require('../middleware/admin');

const router = express.Router();

router.use(protect, adminOnly);

router.get('/dashboard', getAdminDashboard);

/** GET /api/admin/products?page=1&limit=3&category=&search= — 페이지당 3개 */
router.get('/products', getAdminProducts);

/** GET /api/admin/sales/analytics?range=day|month|year */
router.get('/sales/analytics', getAdminSalesAnalytics);

/** /api/admin/orders — 관리자 주문 CRUD */
router.use('/orders', adminOrderRoutes);

module.exports = router;
