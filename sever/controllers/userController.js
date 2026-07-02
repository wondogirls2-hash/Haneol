const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const {
  verifyToken,
  JWT_EXPIRES_IN,
  JWT_AUTO_LOGIN_EXPIRES_IN,
} = require('../utils/jwt');

const createUser = async (req, res) => {
  try {
    const { email, name, password, address, phone } = req.body;

    if (req.body.user_type || req.body.role) {
      return res.status(400).json({
        success: false,
        message: 'user_type은 API로 변경할 수 없습니다. 회원가입 시 customer로 저장됩니다.',
      });
    }

    if (!email || !name || !password || !address || !phone) {
      return res.status(400).json({
        success: false,
        message: '이메일, 성명, 비밀번호, 주소, 휴대전화는 모두 필수입니다',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: '이미 사용 중인 이메일입니다',
      });
    }

    const user = await User.create({
      email: normalizedEmail,
      name: name.trim(),
      password,
      address: address.trim(),
      phone: phone.trim(),
      provider: 'local',
      user_type: 'customer',
    });

    console.log(`회원가입 정보 저장 완료: ${user.email} (${user._id}, ${user.user_type})`);

    res.status(201).json({
      success: true,
      message: '회원가입 성공',
      data: user,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

const loginUser = async (req, res) => {
  try {
    const { email, password, autoLogin = false } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: '이메일과 비밀번호는 필수입니다',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: '이메일 또는 비밀번호가 올바르지 않습니다',
      });
    }

    if (user.provider !== 'local' || !user.password) {
      return res.status(400).json({
        success: false,
        message: `${user.provider === 'naver' ? '네이버' : '카카오'} 소셜 로그인 계정입니다. 해당 버튼으로 로그인해 주세요.`,
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: '이메일 또는 비밀번호가 올바르지 않습니다',
      });
    }

    const expiresIn = autoLogin
      ? process.env.JWT_AUTO_LOGIN_EXPIRES_IN || JWT_AUTO_LOGIN_EXPIRES_IN
      : process.env.JWT_EXPIRES_IN || JWT_EXPIRES_IN;

    const userType = user.user_type || 'customer';

    const token = jwt.sign(
      { id: user._id, email: user.email, user_type: userType },
      process.env.JWT_SECRET || 'secretkey',
      { expiresIn }
    );

    console.log(
      `로그인 성공: ${user.email} (user_type: ${userType}, autoLogin: ${!!autoLogin}, expiresIn: ${expiresIn})`
    );

    res.json({
      success: true,
      message: autoLogin ? '로그인 성공 (자동 로그인 적용)' : '로그인 성공',
      data: user,
      token,
      autoLogin: !!autoLogin,
      expiresIn,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const autoLoginUser = async (req, res) => {
  try {
    const token =
      req.body.token ||
      (req.headers.authorization?.startsWith('Bearer ')
        ? req.headers.authorization.split(' ')[1]
        : null);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: '자동 로그인 토큰이 없습니다',
      });
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (error) {
      return res.status(401).json({
        success: false,
        message:
          error.name === 'TokenExpiredError'
            ? '자동 로그인이 만료되었습니다. 다시 로그인해 주세요.'
            : '유효하지 않은 자동 로그인 토큰입니다',
      });
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: '사용자를 찾을 수 없습니다',
      });
    }

    res.json({
      success: true,
      message: '자동 로그인 성공',
      data: user,
      token,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const getMe = async (req, res) => {
  res.json({
    success: true,
    message: '로그인 상태 확인 성공',
    data: req.user,
  });
};

const ORDER_STATUS_DISPLAY = {
  pending: { status: '결제 대기', statusType: 'processing' },
  paid: { status: '결제 완료', statusType: 'processing' },
  preparing: { status: '상품 준비 중', statusType: 'processing' },
  shipped: { status: '배송중', statusType: 'shipping' },
  delivered: { status: '완료', statusType: 'completed' },
  cancelled: { status: '주문 취소', statusType: 'cancelled' },
  refunded: { status: '환불 완료', statusType: 'cancelled' },
};

const getAdminDashboard = async (req, res) => {
  try {
    const [users, productCount, orderCount, salesAgg, recentOrderDocs] = await Promise.all([
      User.find().sort({ createdAt: -1 }),
      Product.countDocuments(),
      Order.countDocuments(),
      Order.aggregate([
        { $match: { paymentStatus: 'paid' } },
        { $group: { _id: null, total: { $sum: '$amounts.finalTotal' } } },
      ]),
      Order.find()
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    const members = users.map((user) => user.toJSON());
    const adminCount = members.filter((member) => member.user_type === 'admin').length;
    const customerCount = members.length - adminCount;
    const totalSales = salesAgg[0]?.total ?? 0;

    const recentOrders = recentOrderDocs.map((order) => {
      const display = ORDER_STATUS_DISPLAY[order.orderStatus] || {
        status: order.orderStatus,
        statusType: 'processing',
      };

      return {
        id: order.orderNumber,
        name: order.user?.name || '-',
        date: order.createdAt.toISOString().slice(0, 10),
        status: display.status,
        statusType: display.statusType,
        amount: order.amounts?.finalTotal ?? 0,
      };
    });

    res.json({
      success: true,
      message: '어드민 대시보드 조회 성공',
      data: {
        totalUsers: members.length,
        adminCount,
        customerCount,
        members,
        stats: {
          orders: { value: orderCount, change: '전체 주문 건수' },
          products: { value: productCount, change: '등록 상품 수' },
          customers: { value: customerCount, change: '일반 회원 수' },
          sales: { value: totalSales, change: '결제 완료 매출' },
        },
        recentOrders,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const getUsers = async (req, res) => {
  try {
    const users = await User.find();

    res.json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '사용자를 찾을 수 없습니다',
      });
    }

    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

const updateUser = async (req, res) => {
  try {
    const { email, name, password, address, phone } = req.body;

    if (req.body.user_type !== undefined || req.body.role !== undefined) {
      return res.status(400).json({
        success: false,
        message: 'user_type은 MongoDB에서만 변경할 수 있습니다. (customer 또는 admin)',
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '사용자를 찾을 수 없습니다',
      });
    }

    if (email && email !== user.email) {
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: '이미 사용 중인 email입니다',
        });
      }
      user.email = email;
    }

    if (name !== undefined) user.name = name;
    if (address !== undefined) user.address = address;
    if (phone !== undefined) user.phone = phone;
    if (password) user.password = password;

    await user.save();

    res.json({
      success: true,
      message: '사용자 수정 성공',
      data: user,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

const deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '사용자를 찾을 수 없습니다',
      });
    }

    res.json({
      success: true,
      message: '사용자 삭제 성공',
      data: user,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  createUser,
  loginUser,
  autoLoginUser,
  getMe,
  getAdminDashboard,
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
};


