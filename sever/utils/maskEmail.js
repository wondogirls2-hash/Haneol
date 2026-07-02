const maskEmail = (email = '') => {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;

  if (local.length <= 2) {
    return `${local[0] || '*'}***@${domain}`;
  }

  const visible = local.slice(0, 2);
  const hiddenLength = Math.min(local.length - 2, 4);
  return `${visible}${'*'.repeat(hiddenLength)}@${domain}`;
};

module.exports = maskEmail;
