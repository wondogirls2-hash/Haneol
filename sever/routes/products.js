const express = require('express');
const {
  createProduct,
  getProducts,
  getProductById,
  getProductCategories,
  getProductElements,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');
const { protect } = require('../middleware/jwtAuth');
const { adminOnly } = require('../middleware/admin');
const { handleProductImageUpload } = require('../middleware/upload');

const router = express.Router();

/**
 * GET  /api/products?all=true — 전체 상품 (메인 페이지)
 * GET  /api/products?page=1&limit=10&category=&search=
 * POST /api/products (관리자, JWT) — MongoDB 저장
 */
const optionalImageUpload = (req, res, next) => {
  if (req.headers['content-type']?.includes('multipart/form-data')) {
    return handleProductImageUpload(req, res, next);
  }

  return next();
};

router.get('/categories', getProductCategories);
router.get('/elements', getProductElements);
router.get('/', getProducts);
router.get('/:id', getProductById);

router.post('/', protect, adminOnly, optionalImageUpload, createProduct);
router.put('/:id', protect, adminOnly, optionalImageUpload, updateProduct);
router.delete('/:id', protect, adminOnly, deleteProduct);

module.exports = router;
