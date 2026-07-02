const mongoose = require('mongoose');

const PRODUCT_CATEGORIES = ['부적', '세라믹', '인테리어소품'];
const PRODUCT_ELEMENTS = ['목', '화', '토', '금', '수'];

const productSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: [true, 'SKU는 필수입니다'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, '상품이름은 필수입니다'],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, '상품가격은 필수입니다'],
      min: [0, '상품가격은 0 이상이어야 합니다'],
    },
    category: {
      type: String,
      required: [true, '카테고리는 필수입니다'],
      enum: {
        values: PRODUCT_CATEGORIES,
        message: '카테고리는 부적, 세라믹, 인테리어소품 중 하나여야 합니다',
      },
    },
    image: {
      type: String,
      required: [true, '이미지 URL은 필수입니다'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, '설명은 필수입니다'],
      trim: true,
    },
    element: {
      type: String,
      required: false,
      enum: {
        values: PRODUCT_ELEMENTS,
        message: '오행은 목, 화, 토, 금, 수 중 하나여야 합니다',
      },
    },
  },
  {
    timestamps: true,
  }
);

productSchema.pre('validate', function () {
  if (this.sku) {
    this.sku = this.sku.trim().toUpperCase();
  }
});

module.exports = mongoose.model('Product', productSchema);
module.exports.PRODUCT_CATEGORIES = PRODUCT_CATEGORIES;
module.exports.PRODUCT_ELEMENTS = PRODUCT_ELEMENTS;
