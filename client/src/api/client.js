const TOKEN_KEY = 'authToken';
const USER_KEY = 'authUser';

export async function fetchAPI(endpoint, options = {}) {
  const token = getToken();
  const apiBase = import.meta.env.VITE_API_URL || '/api';
  let response;

  try {
    response = await fetch(`${apiBase}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
      ...options,
    });
  } catch {
    throw new Error('서버에 연결할 수 없습니다. sever에서 npm run dev를 실행해 주세요.');
  }

  let data;
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    data = await response.json();
  } else {
    const text = await response.text();
    throw new Error(
      text.includes('Cannot GET') || text.includes('Cannot POST')
        ? `API 경로를 찾을 수 없습니다 (${response.status}). 서버를 재시작해 주세요.`
        : `서버 응답을 처리할 수 없습니다. (${response.status})`
    );
  }

  if (!response.ok) {
    const err = new Error(data.message || `요청 실패 (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export function saveToken(token, autoLogin = false) {
  if (autoLogin) {
    localStorage.setItem(TOKEN_KEY, token);
    sessionStorage.removeItem(TOKEN_KEY);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

export function normalizeUser(user) {
  if (!user) return null;

  const normalized = { ...user };
  normalized.user_type = normalized.user_type || normalized.role || 'customer';
  delete normalized.role;

  return normalized;
}

export function saveUser(user) {
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(normalizeUser(user)));
  }
}

export function getStoredUser() {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearUser() {
  localStorage.removeItem(USER_KEY);
}

export async function checkServerHealth() {
  return fetchAPI('/health');
}

export async function registerUser(userData) {
  return fetchAPI('/users/register', {
    method: 'POST',
    body: JSON.stringify(userData),
  });
}

export async function loginUser({ email, password, autoLogin = false }) {
  return fetchAPI('/users/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, autoLogin }),
  });
}

export async function autoLoginUser() {
  const token = getToken();
  if (!token) {
    throw new Error('저장된 로그인 정보가 없습니다.');
  }

  return fetchAPI('/users/auto-login', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export async function getMe() {
  return fetchAPI('/users/me');
}

export async function fetchAdminDashboard() {
  return fetchAPI('/admin/dashboard');
}

/** GET /api/admin/products — 관리자 상품 목록 (페이지당 3개) */
export async function fetchAdminProducts({ category, search, page = 1, limit = 3 } = {}) {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (search) params.set('search', search);
  params.set('page', String(page));
  params.set('limit', String(limit));
  return fetchAPI(`/admin/products?${params.toString()}`);
}

export async function fetchProductCategories() {
  return fetchAPI('/products/categories');
}

/** GET /api/products/elements — 오행(목/화/토/금/수) 목록 */
export async function fetchProductElements() {
  return fetchAPI('/products/elements');
}

/**
 * 사주 분석 (로그인 불필요)
 * POST /api/saju/analyze
 * body: { name?, birthYear, birthMonth, birthDay }
 */
export async function requestSajuAnalysis({ name, birthYear, birthMonth, birthDay }) {
  return fetchAPI('/saju/analyze', {
    method: 'POST',
    body: JSON.stringify({ name, birthYear, birthMonth, birthDay }),
  });
}

/** GET /api/products — 공개 상품 목록 (all=true 시 전체) */
export async function fetchProducts(options) {
  const opts = typeof options === 'string' ? { category: options } : options || {};
  const params = new URLSearchParams();

  if (opts.category) params.set('category', opts.category);
  if (opts.search) params.set('search', opts.search);
  if (opts.all) params.set('all', 'true');
  else {
    if (opts.page) params.set('page', String(opts.page));
    if (opts.limit) params.set('limit', String(opts.limit));
  }

  const query = params.toString();
  return fetchAPI(`/products${query ? `?${query}` : ''}`);
}

/** GET /api/products?all=true — 메인 페이지용 전체 상품 */
export async function fetchAllProducts(category) {
  return fetchProducts({ category, all: true });
}

/** GET /api/products/:id — 상품 상세 */
export async function fetchProductById(id) {
  return fetchAPI(`/products/${id}`);
}

/** GET /api/cart — 내 장바구니 */
export async function fetchCart() {
  return fetchAPI('/cart');
}

/** POST /api/cart/items — 장바구니 담기 */
export async function addCartItemApi(productId, quantity = 1) {
  return fetchAPI('/cart/items', {
    method: 'POST',
    body: JSON.stringify({ productId, quantity }),
  });
}

/** PATCH /api/cart/items/:productId — 수량 변경 */
export async function updateCartItemApi(productId, quantity) {
  return fetchAPI(`/cart/items/${productId}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
}

/** DELETE /api/cart/items/:productId — 상품 삭제 */
export async function removeCartItemApi(productId) {
  return fetchAPI(`/cart/items/${productId}`, {
    method: 'DELETE',
  });
}

/** DELETE /api/cart — 장바구니 비우기 */
export async function clearCartApi() {
  return fetchAPI('/cart', {
    method: 'DELETE',
  });
}

/** POST /api/orders — 주문 생성 */
export async function createOrder(orderData) {
  return fetchAPI('/orders', {
    method: 'POST',
    body: JSON.stringify(orderData),
  });
}

/** POST /api/orders/sync-cart — 장바구니 → 결제 대기 주문 동기화 */
export async function syncCartPendingOrder() {
  return fetchAPI('/orders/sync-cart', {
    method: 'POST',
  });
}

/** GET /api/orders — 내 주문 목록 */
export async function fetchMyOrders({ page = 1, limit = 20, orderStatus, syncCart = true } = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (orderStatus) {
    params.set('orderStatus', orderStatus);
  }
  if (syncCart === false) {
    params.set('syncCart', 'false');
  }
  return fetchAPI(`/orders?${params.toString()}`);
}

/** GET /api/orders/:id — 주문 상세 */
export async function fetchOrderById(id) {
  return fetchAPI(`/orders/${id}`);
}

/** PUT /api/orders/:id — 주문 배송 정보 수정 */
export async function updateOrder(id, orderData) {
  return fetchAPI(`/orders/${id}`, {
    method: 'PUT',
    body: JSON.stringify(orderData),
  });
}

/** PATCH /api/orders/:id/payment — 결제 대기 주문 결제 완료 */
export async function completeOrderPayment(id, paymentData) {
  return fetchAPI(`/orders/${id}/payment`, {
    method: 'PATCH',
    body: JSON.stringify(paymentData),
  });
}

/** PATCH /api/orders/:id/cancel — 주문 취소 */
export async function cancelOrder(id, reason = '') {
  return fetchAPI(`/orders/${id}/cancel`, {
    method: 'PATCH',
    body: JSON.stringify({ reason }),
  });
}

/** GET /api/admin/orders — 관리자 주문 목록 */
export async function fetchAdminOrders({ page = 1, limit = 10, orderStatus } = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (orderStatus) {
    params.set('orderStatus', orderStatus);
  }
  return fetchAPI(`/admin/orders?${params.toString()}`);
}

/** GET /api/admin/orders/status-counts — 상태별 주문 건수 */
export async function fetchAdminOrderStatusCounts() {
  return fetchAPI('/admin/orders/status-counts');
}

/** GET /api/admin/orders/:id — 관리자 주문 상세 */
export async function fetchAdminOrderById(id) {
  return fetchAPI(`/admin/orders/${id}`);
}

/** PUT /api/admin/orders/:id — 관리자 주문 수정 */
export async function updateAdminOrder(id, orderData) {
  return fetchAPI(`/admin/orders/${id}`, {
    method: 'PUT',
    body: JSON.stringify(orderData),
  });
}

/** PATCH /api/admin/orders/:id/status — 관리자 주문 상태 변경 */
export async function updateAdminOrderStatus(id, orderStatus, cancelReason = '') {
  return fetchAPI(`/admin/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ orderStatus, cancelReason }),
  });
}

/** DELETE /api/admin/orders/:id — 관리자 주문 삭제 */
export async function deleteAdminOrder(id) {
  return fetchAPI(`/admin/orders/${id}`, {
    method: 'DELETE',
  });
}

/** GET /api/admin/sales/analytics — 매출 분석 */
export async function fetchAdminSalesAnalytics(range = 'month') {
  const params = new URLSearchParams();
  params.set('range', range);
  return fetchAPI(`/admin/sales/analytics?${params.toString()}`);
}

/** DELETE /api/products/:id — 상품 삭제 (관리자) */
export async function deleteProduct(id) {
  return fetchAPI(`/products/${id}`, { method: 'DELETE' });
}

/** PUT /api/products/:id — 상품 수정 (관리자) */
export async function updateProduct(id, productData) {
  return fetchAPI(`/products/${id}`, {
    method: 'PUT',
    body: JSON.stringify(productData),
  });
}

/**
 * 상품 등록 (관리자)
 * POST /api/products
 * body: { sku, name, price, category, image, description, element? }
 * element: '목' | '화' | '토' | '금' | '수' (선택, 사주 분석 추천에 사용)
 */
export async function createProduct({ sku, name, price, category, image, description, element }) {
  const token = getToken();

  if (!token) {
    throw new Error('로그인이 필요합니다. 관리자 계정으로 다시 로그인해 주세요.');
  }

  let response;

  try {
    const apiBase = import.meta.env.VITE_API_URL || '/api';
    response = await fetch(`${apiBase}/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ sku, name, price, category, image, description, element }),
    });
  } catch {
    throw new Error('서버에 연결할 수 없습니다. sever에서 npm run dev를 실행해 주세요.');
  }

  let data;
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    data = await response.json();
  } else {
    const text = await response.text();
    throw new Error(
      text.includes('Cannot GET') || text.includes('Cannot POST')
        ? `API 경로를 찾을 수 없습니다 (${response.status}). 서버를 재시작해 주세요.`
        : `서버 응답을 처리할 수 없습니다. (${response.status})`
    );
  }

  if (!response.ok) {
    throw new Error(data.message || `요청 실패 (${response.status})`);
  }

  return data;
}

export async function findEmail({ name, phone }) {
  return fetchAPI('/users/find-id', {
    method: 'POST',
    body: JSON.stringify({ name, phone }),
  });
}

export async function requestPasswordReset({ email, name, phone }) {
  return fetchAPI('/users/password-reset/request', {
    method: 'POST',
    body: JSON.stringify({ email, name, phone }),
  });
}

export async function resetPassword({ email, code, newPassword }) {
  return fetchAPI('/users/password-reset/confirm', {
    method: 'POST',
    body: JSON.stringify({ email, code, newPassword }),
  });
}

export async function loginWithKakaoToken({ accessToken, autoLogin = false }) {
  return fetchAPI('/users/social/kakao', {
    method: 'POST',
    body: JSON.stringify({ accessToken, autoLogin }),
  });
}

export async function getNaverLoginUrl(autoLogin = false) {
  return fetchAPI(`/auth/naver/url?autoLogin=${autoLogin ? 'true' : 'false'}`);
}
