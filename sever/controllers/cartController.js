const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { syncPendingOrdersFromCart } = require('./orderController');

const findOrCreateByUser = async (userId) => {
  let cart = await Cart.findOne({ user: userId });

  if (!cart) {
    cart = await Cart.create({ user: userId, items: [] });
  }

  return cart;
};

const belongsToUser = (cart, userId) => String(cart.user) === String(userId);

const formatCartResponse = (cart) => {
  const items = cart.items.map((item) => ({
    productId: String(item.product),
    sku: item.sku,
    name: item.name,
    price: item.price,
    image: item.image,
    category: item.category,
    quantity: item.quantity,
  }));

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return {
    _id: cart._id,
    user: cart.user,
    items,
    totalCount,
    totalPrice,
  };
};

const buildProductSnapshot = (product) => ({
  product: product._id,
  sku: product.sku,
  name: product.name,
  price: product.price,
  image: product.image,
  category: product.category,
});

const ensureCartOwner = (req, res) => {
  if (!req.cart || !belongsToUser(req.cart, req.user._id)) {
    res.status(403).json({
      success: false,
      message: '본인 장바구니만 접근할 수 있습니다.',
    });
    return false;
  }

  return true;
};

const syncCartToPendingOrder = async (userId) => {
  try {
    await syncPendingOrdersFromCart(userId);
  } catch (error) {
    console.error('장바구니 결제 대기 주문 동기화 실패:', error.message);
  }
};

const getCart = async (req, res) => {
  try {
    if (!ensureCartOwner(req, res)) return;

    return res.json({
      success: true,
      data: formatCartResponse(req.cart),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '장바구니 조회에 실패했습니다.',
    });
  }
};

const addCartItem = async (req, res) => {
  try {
    if (!ensureCartOwner(req, res)) return;

    const { productId, quantity = 1 } = req.body;
    const parsedQuantity = Math.max(1, parseInt(quantity, 10) || 1);

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: '상품 ID는 필수입니다.',
      });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: '상품을 찾을 수 없습니다.',
      });
    }

    const cart = req.cart;
    const existingIndex = cart.items.findIndex(
      (item) => String(item.product) === String(product._id)
    );

    if (existingIndex === -1) {
      cart.items.push({
        ...buildProductSnapshot(product),
        quantity: parsedQuantity,
      });
    } else {
      cart.items[existingIndex].quantity += parsedQuantity;
      cart.items[existingIndex].price = product.price;
      cart.items[existingIndex].name = product.name;
      cart.items[existingIndex].image = product.image;
      cart.items[existingIndex].category = product.category;
      cart.items[existingIndex].sku = product.sku;
    }

    await cart.save();
    await syncCartToPendingOrder(req.user._id);

    return res.status(201).json({
      success: true,
      message: '장바구니에 담았습니다.',
      data: formatCartResponse(cart),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '장바구니 담기에 실패했습니다.',
    });
  }
};

const updateCartItem = async (req, res) => {
  try {
    if (!ensureCartOwner(req, res)) return;

    const { productId } = req.params;
    const { quantity } = req.body;
    const parsedQuantity = parseInt(quantity, 10);

    if (!Number.isFinite(parsedQuantity)) {
      return res.status(400).json({
        success: false,
        message: '유효한 수량을 입력해 주세요.',
      });
    }

    const cart = req.cart;
    const itemIndex = cart.items.findIndex(
      (item) => String(item.product) === String(productId)
    );

    if (itemIndex === -1) {
      return res.status(404).json({
        success: false,
        message: '장바구니에 해당 상품이 없습니다.',
      });
    }

    if (parsedQuantity <= 0) {
      cart.items.splice(itemIndex, 1);
    } else {
      cart.items[itemIndex].quantity = parsedQuantity;
    }

    await cart.save();
    await syncCartToPendingOrder(req.user._id);

    return res.json({
      success: true,
      data: formatCartResponse(cart),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '장바구니 수정에 실패했습니다.',
    });
  }
};

const removeCartItem = async (req, res) => {
  try {
    if (!ensureCartOwner(req, res)) return;

    const { productId } = req.params;
    const cart = req.cart;
    const beforeCount = cart.items.length;

    cart.items = cart.items.filter((item) => String(item.product) !== String(productId));

    if (cart.items.length === beforeCount) {
      return res.status(404).json({
        success: false,
        message: '장바구니에 해당 상품이 없습니다.',
      });
    }

    await cart.save();
    await syncCartToPendingOrder(req.user._id);

    return res.json({
      success: true,
      message: '상품을 삭제했습니다.',
      data: formatCartResponse(cart),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '장바구니 삭제에 실패했습니다.',
    });
  }
};

const clearCart = async (req, res) => {
  try {
    if (!ensureCartOwner(req, res)) return;

    const cart = req.cart;
    cart.items = [];
    await cart.save();
    await syncCartToPendingOrder(req.user._id);

    return res.json({
      success: true,
      message: '장바구니를 비웠습니다.',
      data: formatCartResponse(cart),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '장바구니 비우기에 실패했습니다.',
    });
  }
};

module.exports = {
  findOrCreateByUser,
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
};
