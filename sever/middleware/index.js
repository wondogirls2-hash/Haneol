const jwtAuth = require('./jwtAuth');
const { adminOnly } = require('./admin');
const { cartAuth, attachUserCart } = require('./cartAuth');

module.exports = {
  ...jwtAuth,
  adminOnly,
  cartAuth,
  attachUserCart,
};
