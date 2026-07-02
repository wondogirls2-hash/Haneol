const express = require('express');
const userRoutes = require('./users');
const authRoutes = require('./auth');
const adminRoutes = require('./admin');
const productRoutes = require('./products');
const cartRoutes = require('./cart');
const orderRoutes = require('./orders');
const cloudinaryRoutes = require('./cloudinary');
const sajuRoutes = require('./saju');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

router.use('/users', userRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/products', productRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', orderRoutes);
router.use('/cloudinary', cloudinaryRoutes);
router.use('/saju', sajuRoutes);

module.exports = router;