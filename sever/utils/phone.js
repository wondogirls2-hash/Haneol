const normalizePhone = (phone = '') => phone.replace(/\D/g, '');

module.exports = { normalizePhone };
