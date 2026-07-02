const mongoose = require('mongoose');

const ORDER_TYPES = ['cart', 'direct'];
const ORDER_STATUSES = [
  'pending',
  'paid',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'cancelled', 'refunded'];
const PAYMENT_METHODS = ['mock', 'card', 'bank_transfer', 'kakao_pay', 'naver_pay'];

const orderItemSchema = new mongoose.Schema(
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
    quantity: {
      type: Number,
      required: [true, '수량은 필수입니다'],
      min: [1, '수량은 1 이상이어야 합니다'],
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
    lineTotal: {
      type: Number,
      required: [true, '소계는 필수입니다'],
      min: [0, '소계는 0 이상이어야 합니다'],
    },
  },
  {
    _id: true,
  }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: [true, '주문번호는 필수입니다'],
      unique: true,
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, '사용자는 필수입니다'],
      index: true,
    },
    orderType: {
      type: String,
      required: [true, '주문 유형은 필수입니다'],
      enum: {
        values: ORDER_TYPES,
        message: 'orderType은 cart 또는 direct만 가능합니다',
      },
    },
    orderStatus: {
      type: String,
      enum: {
        values: ORDER_STATUSES,
        message: '유효하지 않은 주문 상태입니다',
      },
      default: 'pending',
    },
    paymentStatus: {
      type: String,
      enum: {
        values: PAYMENT_STATUSES,
        message: '유효하지 않은 결제 상태입니다',
      },
      default: 'pending',
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: '주문 상품은 1개 이상이어야 합니다',
      },
    },
    shipping: {
      recipientName: {
        type: String,
        required: [true, '받는 분 이름은 필수입니다'],
        trim: true,
      },
      phone: {
        type: String,
        required: [true, '연락처는 필수입니다'],
        trim: true,
      },
      address: {
        type: String,
        required: [true, '배송 주소는 필수입니다'],
        trim: true,
      },
      addressDetail: {
        type: String,
        default: '',
        trim: true,
      },
      postalCode: {
        type: String,
        default: '',
        trim: true,
      },
      deliveryMemo: {
        type: String,
        default: '',
        trim: true,
      },
    },
    payment: {
      method: {
        type: String,
        required: [true, '결제 수단은 필수입니다'],
        enum: {
          values: PAYMENT_METHODS,
          message: '유효하지 않은 결제 수단입니다',
        },
        default: 'mock',
      },
      provider: {
        type: String,
        default: '',
        trim: true,
      },
      transactionId: {
        type: String,
        default: '',
        trim: true,
      },
      receiptUrl: {
        type: String,
        default: '',
        trim: true,
      },
      paidAmount: {
        type: Number,
        default: 0,
        min: 0,
      },
    },
    amounts: {
      itemsTotal: {
        type: Number,
        required: [true, '상품 합계는 필수입니다'],
        min: 0,
      },
      shippingFee: {
        type: Number,
        default: 0,
        min: 0,
      },
      discountTotal: {
        type: Number,
        default: 0,
        min: 0,
      },
      finalTotal: {
        type: Number,
        required: [true, '최종 결제 금액은 필수입니다'],
        min: 0,
      },
    },
    memo: {
      type: String,
      default: '',
      trim: true,
    },
    paidAt: Date,
    shippedAt: Date,
    deliveredAt: Date,
    cancelledAt: Date,
    cancelReason: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Order', orderSchema);
module.exports.ORDER_TYPES = ORDER_TYPES;
module.exports.ORDER_STATUSES = ORDER_STATUSES;
module.exports.PAYMENT_STATUSES = PAYMENT_STATUSES;
module.exports.PAYMENT_METHODS = PAYMENT_METHODS;
