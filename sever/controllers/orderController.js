const Cart = require('../models/Cart');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { verifyPortOnePayment } = require('../utils/portonePayment');
const {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
} = require('../models/Order');

const SHIPPING_FEE = 0;
const DUPLICATE_PENDING_WINDOW_MS = 30 * 60 * 1000;

const buildStatusCounts = async () => {
  const [all, grouped] = await Promise.all([
    Order.countDocuments(),
    Order.aggregate([
      {
        $group: {
          _id: '$orderStatus',
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const statusCounts = { all };

  ORDER_STATUSES.forEach((status) => {
    statusCounts[status] = 0;
  });

  grouped.forEach(({ _id, count }) => {
    if (_id && ORDER_STATUSES.includes(_id)) {
      statusCounts[_id] = count;
    }
  });

  return statusCounts;
};

const getAdminOrderStatusCounts = async (req, res) => {
  try {
    const statusCounts = await buildStatusCounts();

    return res.json({
      success: true,
      data: statusCounts,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '주문 상태 집계 조회에 실패했습니다.',
    });
  }
};

const generateOrderNumber = async () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const prefix = `KJ${y}${m}${d}`;

  const latest = await Order.findOne({
    orderNumber: new RegExp(`^${prefix}`),
  })
    .sort({ orderNumber: -1 })
    .select('orderNumber');

  let seq = 1;
  if (latest?.orderNumber) {
    const parts = latest.orderNumber.split('-');
    seq = (parseInt(parts[1], 10) || 0) + 1;
  }

  return `${prefix}-${String(seq).padStart(4, '0')}`;
};

const formatOrderResponse = (order) => ({
  _id: order._id,
  orderNumber: order.orderNumber,
  user: order.user,
  orderType: order.orderType,
  orderStatus: order.orderStatus,
  paymentStatus: order.paymentStatus,
  items: order.items.map((item) => ({
    productId: String(item.product),
    sku: item.sku,
    name: item.name,
    price: item.price,
    quantity: item.quantity,
    image: item.image,
    category: item.category,
    lineTotal: item.lineTotal,
  })),
  shipping: order.shipping,
  payment: order.payment,
  amounts: order.amounts,
  memo: order.memo,
  paidAt: order.paidAt,
  shippedAt: order.shippedAt,
  deliveredAt: order.deliveredAt,
  cancelledAt: order.cancelledAt,
  cancelReason: order.cancelReason,
  createdAt: order.createdAt,
  updatedAt: order.updatedAt,
});

const buildOrderItemFromProduct = (product, quantity) => {
  const parsedQuantity = Math.max(1, parseInt(quantity, 10) || 1);

  return {
    product: product._id,
    sku: product.sku,
    name: product.name,
    price: product.price,
    quantity: parsedQuantity,
    image: product.image,
    category: product.category,
    lineTotal: product.price * parsedQuantity,
  };
};

const resolveOrderItems = async (orderType, userId, rawItems = []) => {
  if (orderType === 'cart') {
    const cart = await Cart.findOne({ user: userId });

    if (!cart || cart.items.length === 0) {
      const error = new Error('장바구니에 주문할 상품이 없습니다.');
      error.statusCode = 400;
      throw error;
    }

    const items = [];

    for (const cartItem of cart.items) {
      const product = await Product.findById(cartItem.product);

      if (!product) {
        const error = new Error('장바구니에 존재하지 않는 상품이 있습니다.');
        error.statusCode = 400;
        throw error;
      }

      items.push(buildOrderItemFromProduct(product, cartItem.quantity));
    }

    return items;
  }

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    const error = new Error('주문할 상품을 선택해 주세요.');
    error.statusCode = 400;
    throw error;
  }

  const items = [];

  for (const rawItem of rawItems) {
    if (!rawItem?.productId) {
      const error = new Error('상품 ID가 필요합니다.');
      error.statusCode = 400;
      throw error;
    }

    const product = await Product.findById(rawItem.productId);

    if (!product) {
      const error = new Error('상품을 찾을 수 없습니다.');
      error.statusCode = 404;
      throw error;
    }

    items.push(buildOrderItemFromProduct(product, rawItem.quantity));
  }

  return items;
};

const calculateAmounts = (items) => {
  const itemsTotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const shippingFee = SHIPPING_FEE;
  const discountTotal = 0;
  const finalTotal = itemsTotal + shippingFee - discountTotal;

  return {
    itemsTotal,
    shippingFee,
    discountTotal,
    finalTotal,
  };
};

const applyShippingUpdate = (order, shipping = {}) => {
  if (shipping.recipientName !== undefined) {
    order.shipping.recipientName = String(shipping.recipientName).trim();
  }
  if (shipping.phone !== undefined) {
    order.shipping.phone = String(shipping.phone).trim();
  }
  if (shipping.address !== undefined) {
    order.shipping.address = String(shipping.address).trim();
  }
  if (shipping.addressDetail !== undefined) {
    order.shipping.addressDetail = String(shipping.addressDetail).trim();
  }
  if (shipping.postalCode !== undefined) {
    order.shipping.postalCode = String(shipping.postalCode).trim();
  }
  if (shipping.deliveryMemo !== undefined) {
    order.shipping.deliveryMemo = String(shipping.deliveryMemo).trim();
  }
};

const resolvePaymentMethod = (method) => {
  const allowed = ['mock', 'card', 'bank_transfer', 'kakao_pay', 'naver_pay'];
  return allowed.includes(method) ? method : 'card';
};

const buildOrderFingerprint = (items = []) =>
  items
    .map((item) => `${String(item.product)}:${item.quantity}`)
    .sort()
    .join('|');

const findDuplicatePendingOrder = async (userId, orderItems, finalTotal) => {
  const fingerprint = buildOrderFingerprint(orderItems);
  const since = new Date(Date.now() - DUPLICATE_PENDING_WINDOW_MS);

  const pendingOrders = await Order.find({
    user: userId,
    orderStatus: 'pending',
    paymentStatus: 'pending',
    'amounts.finalTotal': finalTotal,
    createdAt: { $gte: since },
  }).sort({ createdAt: -1 });

  return pendingOrders.find(
    (order) => buildOrderFingerprint(order.items) === fingerprint
  );
};

const buildDefaultShipping = (user) => ({
  recipientName: user?.name || '구매자',
  phone: user?.phone || '010-0000-0000',
  address: user?.address || '결제 전 배송지를 입력해 주세요',
  addressDetail: '',
  postalCode: '',
  deliveryMemo: '',
});

const createPendingCartOrder = async (userId, orderItems, amounts) => {
  const user = await User.findById(userId).select('name phone address');
  const orderNumber = await generateOrderNumber();
  const shipping = buildDefaultShipping(user);

  return Order.create({
    orderNumber,
    user: userId,
    orderType: 'cart',
    orderStatus: 'pending',
    paymentStatus: 'pending',
    items: orderItems,
    shipping,
    payment: {
      method: 'card',
      provider: 'portone',
      transactionId: '',
      receiptUrl: orderNumber,
      paidAmount: 0,
    },
    amounts,
    memo: '',
  });
};

const syncPendingOrdersFromCart = async (userId) => {
  const [cart, pendingCartOrders] = await Promise.all([
    Cart.findOne({ user: userId }),
    Order.find({
      user: userId,
      orderType: 'cart',
      orderStatus: 'pending',
      paymentStatus: 'pending',
    }).sort({ createdAt: -1 }),
  ]);

  if (!cart || cart.items.length === 0) {
    if (pendingCartOrders.length === 0) {
      return null;
    }

    await Promise.all(
      pendingCartOrders.map(async (order) => {
        order.orderStatus = 'cancelled';
        order.paymentStatus = 'cancelled';
        order.cancelledAt = new Date();
        order.cancelReason = '장바구니가 비어 자동 취소되었습니다.';
        await order.save();
      })
    );

    return null;
  }

  let orderItems;

  try {
    orderItems = await resolveOrderItems('cart', userId);
  } catch {
    return pendingCartOrders[0] || null;
  }

  const amounts = calculateAmounts(orderItems);

  if (pendingCartOrders.length === 0) {
    return createPendingCartOrder(userId, orderItems, amounts);
  }

  const [latest, ...olderOrders] = pendingCartOrders;

  latest.items = orderItems;
  latest.amounts = amounts;
  await latest.save();

  if (olderOrders.length > 0) {
    await Promise.all(
      olderOrders.map(async (order) => {
        order.orderStatus = 'cancelled';
        order.paymentStatus = 'cancelled';
        order.cancelledAt = new Date();
        order.cancelReason = '장바구니 변경으로 이전 결제 대기 주문이 취소되었습니다.';
        await order.save();
      })
    );
  }

  return latest;
};

const syncCartPendingOrder = async (req, res) => {
  try {
    const order = await syncPendingOrdersFromCart(req.user._id);

    return res.json({
      success: true,
      message: order
        ? '장바구니 기준 결제 대기 주문이 갱신되었습니다.'
        : '결제 대기 주문이 없습니다.',
      data: order ? formatOrderResponse(order) : null,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '장바구니 주문 동기화에 실패했습니다.',
    });
  }
};

const findOrderByTransactionId = async (transactionId, excludeOrderId = null) => {
  if (!transactionId) return null;

  const filter = {
    'payment.transactionId': String(transactionId).trim(),
    paymentStatus: { $in: ['paid', 'pending'] },
  };

  if (excludeOrderId) {
    filter._id = { $ne: excludeOrderId };
  }

  return Order.findOne(filter);
};

const findPaidOrderByMerchantUid = async (merchantUid) => {
  if (!merchantUid) return null;

  const normalized = String(merchantUid).trim();

  return Order.findOne({
    paymentStatus: 'paid',
    $or: [{ orderNumber: normalized }, { 'payment.receiptUrl': normalized }],
  });
};

const assertNoDuplicatePayment = async ({
  transactionId,
  merchantUid,
  excludeOrderId = null,
}) => {
  const duplicateByTransaction = await findOrderByTransactionId(
    transactionId,
    excludeOrderId
  );

  if (duplicateByTransaction) {
    const error = new Error('이미 처리된 결제입니다.');
    error.statusCode = 409;
    throw error;
  }

  const duplicateByMerchant = await findPaidOrderByMerchantUid(merchantUid);

  if (
    duplicateByMerchant &&
    (!excludeOrderId || String(duplicateByMerchant._id) !== String(excludeOrderId))
  ) {
    const error = new Error('이미 결제 완료된 주문번호입니다.');
    error.statusCode = 409;
    throw error;
  }
};

const validatePortOnePayment = async ({
  transactionId,
  paidAmount,
  expectedAmount,
  merchantUid,
  excludeOrderId = null,
}) => {
  if (!transactionId) {
    const error = new Error('결제 정보(imp_uid)가 필요합니다.');
    error.statusCode = 400;
    throw error;
  }

  const normalizedPaidAmount = Number(paidAmount);

  if (expectedAmount !== undefined) {
    if (!Number.isFinite(normalizedPaidAmount) || normalizedPaidAmount !== expectedAmount) {
      const error = new Error('결제 금액이 주문 금액과 일치하지 않습니다.');
      error.statusCode = 400;
      throw error;
    }
  }

  await assertNoDuplicatePayment({ transactionId, merchantUid, excludeOrderId });

  const verification = await verifyPortOnePayment({
    impUid: transactionId,
    expectedAmount: normalizedPaidAmount,
    expectedMerchantUid: merchantUid,
  });

  if (verification.skipped) {
    return verification;
  }

  if (!verification.verified) {
    const error = new Error('결제 검증에 실패했습니다.');
    error.statusCode = 400;
    throw error;
  }

  return verification;
};

const applyOrderStatusSideEffects = (order, orderStatus) => {
  order.orderStatus = orderStatus;

  if (orderStatus === 'paid' && !order.paidAt) {
    order.paidAt = new Date();
    order.paymentStatus = 'paid';
  }

  if (orderStatus === 'shipped') {
    order.shippedAt = new Date();
  }

  if (orderStatus === 'delivered') {
    order.deliveredAt = new Date();
  }

  if (orderStatus === 'cancelled') {
    order.cancelledAt = new Date();
    order.paymentStatus = 'cancelled';
  }

  if (orderStatus === 'refunded') {
    order.paymentStatus = 'refunded';
  }
};

const createOrder = async (req, res) => {
  try {
    const { orderType, items, shipping, payment, memo, awaitPayment } = req.body;
    const isAwaitPayment = awaitPayment === true;

    if (!orderType || !['cart', 'direct'].includes(orderType)) {
      return res.status(400).json({
        success: false,
        message: 'orderType은 cart 또는 direct여야 합니다.',
      });
    }

    if (!shipping?.recipientName || !shipping?.phone || !shipping?.address) {
      return res.status(400).json({
        success: false,
        message: '받는 분, 연락처, 배송 주소는 필수입니다.',
      });
    }

    const orderItems = await resolveOrderItems(orderType, req.user._id, items);
    const amounts = calculateAmounts(orderItems);

    const duplicatePending = await findDuplicatePendingOrder(
      req.user._id,
      orderItems,
      amounts.finalTotal
    );

    if (duplicatePending) {
      return res.status(409).json({
        success: false,
        message: '동일한 결제 대기 주문이 이미 존재합니다. 기존 주문으로 결제를 진행해 주세요.',
        data: formatOrderResponse(duplicatePending),
      });
    }

    const orderNumber = await generateOrderNumber();

    if (isAwaitPayment) {
      const order = await Order.create({
        orderNumber,
        user: req.user._id,
        orderType,
        orderStatus: 'pending',
        paymentStatus: 'pending',
        items: orderItems,
        shipping: {
          recipientName: String(shipping.recipientName).trim(),
          phone: String(shipping.phone).trim(),
          address: String(shipping.address).trim(),
          addressDetail: shipping.addressDetail ? String(shipping.addressDetail).trim() : '',
          postalCode: shipping.postalCode ? String(shipping.postalCode).trim() : '',
          deliveryMemo: shipping.deliveryMemo ? String(shipping.deliveryMemo).trim() : '',
        },
        payment: {
          method: 'card',
          provider: 'portone',
          transactionId: '',
          receiptUrl: orderNumber,
          paidAmount: 0,
        },
        amounts,
        memo: memo ? String(memo).trim() : shipping.deliveryMemo || '',
      });

      return res.status(201).json({
        success: true,
        message: '주문이 생성되었습니다. 결제를 진행해 주세요.',
        data: formatOrderResponse(order),
      });
    }

    const paymentMethod = resolvePaymentMethod(payment?.method || 'mock');
    const now = new Date();

    if (paymentMethod !== 'mock') {
      const merchantUid = payment?.merchantUid
        ? String(payment.merchantUid).trim()
        : orderNumber;

      await validatePortOnePayment({
        transactionId: payment.transactionId,
        paidAmount: Number(payment.paidAmount),
        expectedAmount: amounts.finalTotal,
        merchantUid,
      });
    }

    const order = await Order.create({
      orderNumber,
      user: req.user._id,
      orderType,
      orderStatus: 'paid',
      paymentStatus: 'paid',
      items: orderItems,
      shipping: {
        recipientName: String(shipping.recipientName).trim(),
        phone: String(shipping.phone).trim(),
        address: String(shipping.address).trim(),
        addressDetail: shipping.addressDetail ? String(shipping.addressDetail).trim() : '',
        postalCode: shipping.postalCode ? String(shipping.postalCode).trim() : '',
        deliveryMemo: shipping.deliveryMemo ? String(shipping.deliveryMemo).trim() : '',
      },
      payment: {
        method: paymentMethod,
        provider: paymentMethod === 'mock' ? 'mock' : payment?.provider || 'portone',
        transactionId:
          paymentMethod === 'mock'
            ? `MOCK-${orderNumber}`
            : String(payment.transactionId).trim(),
        receiptUrl: payment?.merchantUid
          ? String(payment.merchantUid).trim()
          : payment?.receiptUrl || '',
        paidAmount:
          paymentMethod === 'mock'
            ? amounts.finalTotal
            : Number(payment.paidAmount),
      },
      amounts,
      memo: memo ? String(memo).trim() : shipping.deliveryMemo || '',
      paidAt: now,
    });

    if (orderType === 'cart') {
      await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] });
    }

    return res.status(201).json({
      success: true,
      message: '주문이 완료되었습니다.',
      data: formatOrderResponse(order),
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || '주문 생성에 실패했습니다.',
    });
  }
};

const completeOrderPayment = async (req, res) => {
  try {
    const { payment } = req.body;

    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: '주문을 찾을 수 없습니다.',
      });
    }

    if (order.orderStatus !== 'pending' || order.paymentStatus !== 'pending') {
      return res.status(400).json({
        success: false,
        message: '결제 대기 상태의 주문만 결제할 수 있습니다.',
      });
    }

    if (!payment?.transactionId) {
      return res.status(400).json({
        success: false,
        message: '결제 정보(imp_uid)가 필요합니다.',
      });
    }

    const paidAmount = Number(payment.paidAmount);
    const merchantUid = payment?.merchantUid
      ? String(payment.merchantUid).trim()
      : order.orderNumber;

    await validatePortOnePayment({
      transactionId: payment.transactionId,
      paidAmount,
      expectedAmount: order.amounts.finalTotal,
      merchantUid,
      excludeOrderId: order._id,
    });

    const paymentMethod = resolvePaymentMethod(payment?.method || 'card');

    order.orderStatus = 'paid';
    order.paymentStatus = 'paid';
    order.payment.method = paymentMethod;
    order.payment.provider = payment?.provider || 'portone';
    order.payment.transactionId = String(payment.transactionId).trim();
    order.payment.receiptUrl = payment?.merchantUid
      ? String(payment.merchantUid).trim()
      : order.payment.receiptUrl;
    order.payment.paidAmount = paidAmount;
    order.paidAt = new Date();

    await order.save();

    if (order.orderType === 'cart') {
      await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] });
    }

    return res.json({
      success: true,
      message: '결제가 완료되었습니다.',
      data: formatOrderResponse(order),
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || '결제 완료 처리에 실패했습니다.',
    });
  }
};

const getMyOrders = async (req, res) => {
  try {
    const shouldSyncCart = req.query.syncCart !== 'false';

    if (shouldSyncCart) {
      await syncPendingOrdersFromCart(req.user._id);
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;
    const filter = { user: req.user._id };

    if (req.query.orderStatus && ORDER_STATUSES.includes(req.query.orderStatus)) {
      filter.orderStatus = req.query.orderStatus;
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Order.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: {
        orders: orders.map(formatOrderResponse),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '주문 목록 조회에 실패했습니다.',
    });
  }
};

const getOrderById = async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: '주문을 찾을 수 없습니다.',
      });
    }

    return res.json({
      success: true,
      data: formatOrderResponse(order),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '주문 조회에 실패했습니다.',
    });
  }
};

const updateOrder = async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: '주문을 찾을 수 없습니다.',
      });
    }

    if (!['pending', 'paid'].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: '배송 준비 이후에는 주문 정보를 수정할 수 없습니다.',
      });
    }

    const { shipping, memo } = req.body;

    if (shipping) {
      if (!shipping.recipientName || !shipping.phone || !shipping.address) {
        return res.status(400).json({
          success: false,
          message: '받는 분, 연락처, 배송 주소는 필수입니다.',
        });
      }

      applyShippingUpdate(order, shipping);
    }

    if (memo !== undefined) {
      order.memo = String(memo).trim();
    }

    await order.save();

    return res.json({
      success: true,
      message: '주문 정보가 수정되었습니다.',
      data: formatOrderResponse(order),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '주문 수정에 실패했습니다.',
    });
  }
};

const cancelOrder = async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: '주문을 찾을 수 없습니다.',
      });
    }

    if (!['pending', 'paid'].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: '현재 상태에서는 주문을 취소할 수 없습니다.',
      });
    }

    order.orderStatus = 'cancelled';
    order.paymentStatus = 'cancelled';
    order.cancelledAt = new Date();
    order.cancelReason = req.body?.reason
      ? String(req.body.reason).trim()
      : '고객 요청 취소';

    await order.save();

    return res.json({
      success: true,
      message: '주문이 취소되었습니다.',
      data: formatOrderResponse(order),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '주문 취소에 실패했습니다.',
    });
  }
};

const getAdminOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('user', 'name email phone');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: '주문을 찾을 수 없습니다.',
      });
    }

    return res.json({
      success: true,
      data: {
        ...formatOrderResponse(order),
        user: order.user,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '주문 조회에 실패했습니다.',
    });
  }
};

const getAdminOrders = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;
    const filter = {};

    if (req.query.orderStatus && ORDER_STATUSES.includes(req.query.orderStatus)) {
      filter.orderStatus = req.query.orderStatus;
    }

    const [orders, total, statusCounts] = await Promise.all([
      Order.find(filter)
        .populate('user', 'name email phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Order.countDocuments(filter),
      buildStatusCounts(),
    ]);

    return res.json({
      success: true,
      data: {
        orders: orders.map((order) => ({
          ...formatOrderResponse(order),
          user: order.user,
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
        statusCounts,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '관리자 주문 목록 조회에 실패했습니다.',
    });
  }
};

const updateAdminOrderStatus = async (req, res) => {
  try {
    const { orderStatus } = req.body;

    if (!orderStatus || !ORDER_STATUSES.includes(orderStatus)) {
      return res.status(400).json({
        success: false,
        message: '유효한 orderStatus가 필요합니다.',
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: '주문을 찾을 수 없습니다.',
      });
    }

    applyOrderStatusSideEffects(order, orderStatus);

    if (req.body?.cancelReason) {
      order.cancelReason = String(req.body.cancelReason).trim();
    }

    await order.save();

    return res.json({
      success: true,
      message: '주문 상태가 변경되었습니다.',
      data: formatOrderResponse(order),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '주문 상태 변경에 실패했습니다.',
    });
  }
};

const updateAdminOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: '주문을 찾을 수 없습니다.',
      });
    }

    const { orderStatus, paymentStatus, shipping, memo, cancelReason } = req.body;

    if (orderStatus) {
      if (!ORDER_STATUSES.includes(orderStatus)) {
        return res.status(400).json({
          success: false,
          message: '유효하지 않은 orderStatus입니다.',
        });
      }

      applyOrderStatusSideEffects(order, orderStatus);
    }

    if (paymentStatus) {
      if (!PAYMENT_STATUSES.includes(paymentStatus)) {
        return res.status(400).json({
          success: false,
          message: '유효하지 않은 paymentStatus입니다.',
        });
      }

      order.paymentStatus = paymentStatus;
    }

    if (shipping) {
      applyShippingUpdate(order, shipping);
    }

    if (memo !== undefined) {
      order.memo = String(memo).trim();
    }

    if (cancelReason !== undefined) {
      order.cancelReason = String(cancelReason).trim();
    }

    await order.save();

    return res.json({
      success: true,
      message: '주문 정보가 수정되었습니다.',
      data: formatOrderResponse(order),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '주문 수정에 실패했습니다.',
    });
  }
};

const deleteAdminOrder = async (req, res) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: '주문을 찾을 수 없습니다.',
      });
    }

    return res.json({
      success: true,
      message: '주문이 삭제되었습니다.',
      data: formatOrderResponse(order),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '주문 삭제에 실패했습니다.',
    });
  }
};

module.exports = {
  createOrder,
  completeOrderPayment,
  getMyOrders,
  syncCartPendingOrder,
  syncPendingOrdersFromCart,
  getOrderById,
  updateOrder,
  cancelOrder,
  getAdminOrders,
  getAdminOrderStatusCounts,
  getAdminOrderById,
  updateAdminOrder,
  updateAdminOrderStatus,
  deleteAdminOrder,
};
