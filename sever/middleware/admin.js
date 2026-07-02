const adminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: '로그인이 필요합니다.',
    });
  }

  const userType = req.user.user_type || req.user.role;

  if (userType !== 'admin') {
    return res.status(403).json({
      success: false,
      message: '관리자만 접근할 수 있습니다.',
    });
  }

  next();
};

module.exports = { adminOnly };
