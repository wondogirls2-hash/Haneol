const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'secretkey';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
const JWT_AUTO_LOGIN_EXPIRES_IN = process.env.JWT_AUTO_LOGIN_EXPIRES_IN || '30d';

const generateToken = (user, autoLogin = false) => {
  const expiresIn = autoLogin ? JWT_AUTO_LOGIN_EXPIRES_IN : JWT_EXPIRES_IN;

  return jwt.sign(
    {
      id: user._id,
      email: user.email,
      user_type: user.user_type || user.role || 'customer',
    },
    JWT_SECRET,
    { expiresIn }
  );
};

const verifyToken = (token) => {
  return jwt.verify(token, JWT_SECRET);
};

module.exports = {
  generateToken,
  verifyToken,
  JWT_EXPIRES_IN,
  JWT_AUTO_LOGIN_EXPIRES_IN,
};
