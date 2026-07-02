const PORTONE_API_URL = 'https://api.iamport.kr';

let cachedToken = null;
let tokenExpiresAt = 0;

const createHttpError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const isPortOneConfigured = () =>
  Boolean(process.env.PORTONE_IMP_KEY && process.env.PORTONE_IMP_SECRET);

async function getAccessToken() {
  if (!isPortOneConfigured()) {
    return null;
  }

  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  const response = await fetch(`${PORTONE_API_URL}/users/getToken`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imp_key: process.env.PORTONE_IMP_KEY,
      imp_secret: process.env.PORTONE_IMP_SECRET,
    }),
  });

  const data = await response.json();

  if (data.code !== 0 || !data.response?.access_token) {
    throw createHttpError(data.message || '포트원 인증 토큰 발급에 실패했습니다.', 502);
  }

  cachedToken = data.response.access_token;
  tokenExpiresAt = data.response.expired_at * 1000 - 60_000;

  return cachedToken;
}

async function fetchPaymentByImpUid(impUid) {
  const token = await getAccessToken();

  if (!token) {
    return null;
  }

  const response = await fetch(`${PORTONE_API_URL}/payments/${encodeURIComponent(impUid)}`, {
    headers: { Authorization: token },
  });

  const data = await response.json();

  if (data.code !== 0 || !data.response) {
    throw createHttpError(data.message || '포트원 결제 정보 조회에 실패했습니다.', 400);
  }

  return data.response;
}

/**
 * 포트원 REST API로 결제 검증
 * @returns {{ verified: boolean, skipped?: boolean, payment?: object }}
 */
async function verifyPortOnePayment({ impUid, expectedAmount, expectedMerchantUid }) {
  if (!impUid) {
    throw createHttpError('결제 정보(imp_uid)가 필요합니다.');
  }

  if (!isPortOneConfigured()) {
    return { verified: false, skipped: true };
  }

  const payment = await fetchPaymentByImpUid(impUid);

  if (payment.status !== 'paid') {
    throw createHttpError('결제가 완료되지 않았습니다.');
  }

  if (Number(payment.amount) !== Number(expectedAmount)) {
    throw createHttpError('포트원 결제 금액이 주문 금액과 일치하지 않습니다.');
  }

  if (expectedMerchantUid && payment.merchant_uid !== expectedMerchantUid) {
    throw createHttpError('주문번호가 결제 정보와 일치하지 않습니다.');
  }

  return { verified: true, payment };
}

module.exports = {
  verifyPortOnePayment,
  fetchPaymentByImpUid,
  isPortOneConfigured,
};
