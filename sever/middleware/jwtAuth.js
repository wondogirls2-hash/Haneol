const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  return authHeader.split(' ')[1];
};

/**
 * JWT Bearer 토큰 검증 후 req.user, req.token 설정
 */
const authenticateJWT = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: '로그인이 필요합니다.',
      });
    }

    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: '유효하지 않은 토큰입니다.',
      });
    }

    req.user = user;
    req.token = token;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message:
        error.name === 'TokenExpiredError'
          ? '로그인이 만료되었습니다. 다시 로그인해 주세요.'
          : '유효하지 않은 토큰입니다.',
    });
  }
};

/** authenticateJWT 별칭 (기존 코드 호환) */
const protect = authenticateJWT;

/**
 * body/query/params의 userId가 로그인 사용자와 다르면 403
 * @param {{ paramKey?: string, message?: string }} options
 */
const ensureSelfOnly =
  (options = {}) =>
  (req, res, next) => {
    const { paramKey = 'userId', message = '본인만 접근할 수 있습니다.' } = options;

    const requestedUserId =
      req.body?.[paramKey] || req.query?.[paramKey] || req.params?.[paramKey];

    if (requestedUserId && String(requestedUserId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message,
      });
    }

    next();
  };

module.exports = {
  authenticateJWT,
  protect,
  ensureSelfOnly,
  extractBearerToken,
};
