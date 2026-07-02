const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, '상품 ID는 필수입니다'],
    },
    sku: {
      type: String,
      required: [true, 'SKU는 필수입니다'],
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, '상품명은 필수입니다'],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, '가격은 필수입니다'],
      min: [0, '가격은 0 이상이어야 합니다'],
    },
    image: {
      type: String,
      default: '',
      trim: true,
    },
    category: {
      type: String,
      default: '',
      trim: true,
    },
    quantity: {
      type: Number,
      required: [true, '수량은 필수입니다'],
      min: [1, '수량은 1 이상이어야 합니다'],
      default: 1,
    },
  },
  {
    _id: true,
  }
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, '사용자는 필수입니다'],
      unique: true,
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Cart', cartSchema);
