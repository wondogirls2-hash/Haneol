function readEnv(key, fallback = '') {
  const value = import.meta.env[key]
  if (value === undefined || value === null) return fallback
  const trimmed = String(value).trim()
  return trimmed || fallback
}

export const PORTONE_STORE_ID = readEnv('VITE_PORTONE_STORE_ID', 'imp76257666')
export const PORTONE_CHANNEL_KEY = readEnv('VITE_PORTONE_CHANNEL_KEY', '')
export const PORTONE_PG = readEnv('VITE_PORTONE_PG', 'html5_inicis')
export const PORTONE_PG_MID = readEnv('VITE_PORTONE_PG_MID', 'INIpayTest')
/** channel | pg | auto — auto는 channelKey가 있으면 channel, 없으면 pg */
export const PORTONE_PAYMENT_MODE = readEnv('VITE_PORTONE_PAYMENT_MODE', 'auto')

const PORTONE_SCRIPT_URL = 'https://cdn.iamport.kr/v1/iamport.js'
const PORTONE_SCRIPT_SELECTOR = 'script[data-portone-sdk="v1"]'

let scriptLoadPromise = null

function isPortOneReady() {
  return typeof window !== 'undefined' && typeof window.IMP !== 'undefined'
}

export function getPortOnePg() {
  return PORTONE_PG
}

export function resolvePortOnePg() {
  const pg = getPortOnePg()
  if (pg.includes('.')) return pg
  const mid = PORTONE_PG_MID || 'INIpayTest'
  return `${pg}.${mid}`
}

export function resolvePortOnePaymentTarget() {
  const mode = PORTONE_PAYMENT_MODE
  const channelKey = PORTONE_CHANNEL_KEY

  if (mode === 'pg') {
    return { type: 'pg', pg: resolvePortOnePg() }
  }

  if (mode === 'channel') {
    if (!channelKey) {
      throw new Error(
        'VITE_PORTONE_PAYMENT_MODE=channel 이지만 VITE_PORTONE_CHANNEL_KEY가 비어 있습니다. 포트원 콘솔에서 채널 키를 확인하세요.'
      )
    }
    return { type: 'channel', channelKey }
  }

  if (channelKey) {
    return { type: 'channel', channelKey }
  }

  return { type: 'pg', pg: resolvePortOnePg() }
}

export function initPortOne() {
  if (!isPortOneReady()) {
    return false
  }

  window.IMP.init(PORTONE_STORE_ID)
  return true
}

export function loadPortOneScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('브라우저 환경에서만 결제를 진행할 수 있습니다.'))
  }

  if (isPortOneReady()) {
    initPortOne()
    return Promise.resolve(window.IMP)
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise
  }

  scriptLoadPromise = new Promise((resolve, reject) => {
    const handleReady = () => {
      if (!isPortOneReady()) {
        reject(new Error('포트원 결제 모듈을 초기화하지 못했습니다.'))
        return
      }

      initPortOne()
      resolve(window.IMP)
    }

    const existingScript = document.querySelector(PORTONE_SCRIPT_SELECTOR)

    if (existingScript) {
      if (existingScript.dataset.loaded === 'true' || isPortOneReady()) {
        existingScript.dataset.loaded = 'true'
        handleReady()
        return
      }

      existingScript.addEventListener(
        'load',
        () => {
          existingScript.dataset.loaded = 'true'
          handleReady()
        },
        { once: true }
      )
      existingScript.addEventListener(
        'error',
        () => {
          scriptLoadPromise = null
          reject(new Error('포트원 결제 스크립트 로드에 실패했습니다.'))
        },
        { once: true }
      )

      if (isPortOneReady()) {
        handleReady()
      }
      return
    }

    const script = document.createElement('script')
    script.src = PORTONE_SCRIPT_URL
    script.async = true
    script.dataset.portoneSdk = 'v1'
    script.onload = () => {
      script.dataset.loaded = 'true'
      handleReady()
    }
    script.onerror = () => {
      scriptLoadPromise = null
      reject(
        new Error(
          '포트원 결제 스크립트를 불러오지 못했습니다. 네트워크 또는 광고 차단 설정을 확인해 주세요.'
        )
      )
    }

    document.head.appendChild(script)
  })

  return scriptLoadPromise
}

export function waitForPortOne(timeoutMs = 15000) {
  return Promise.race([
    loadPortOneScript(),
    new Promise((_, reject) => {
      window.setTimeout(() => {
        reject(
          new Error(
            '포트원 결제 모듈을 불러오지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.'
          )
        )
      }, timeoutMs)
    }),
  ])
}

export function buildPortOnePayParams({
  merchantUid,
  name,
  amount,
  buyerEmail,
  buyerName,
  buyerTel,
  buyerAddr,
  buyerPostcode,
  payMethod = 'card',
  redirectPath = '/orders',
}) {
  const params = {
    pay_method: payMethod,
    merchant_uid: merchantUid,
    name,
    amount,
    buyer_email: buyerEmail || undefined,
    buyer_name: buyerName,
    buyer_tel: buyerTel,
    buyer_addr: buyerAddr,
    buyer_postcode: buyerPostcode || undefined,
    m_redirect_url: getPaymentRedirectUrl(redirectPath),
  }

  const target = resolvePortOnePaymentTarget()

  if (target.type === 'channel') {
    params.channelKey = target.channelKey
  } else {
    params.pg = target.pg
  }

  return params
}

export function getPaymentRedirectUrl(path = '/orders') {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const { origin, pathname } = window.location
  const basePath = pathname.endsWith('/') ? pathname : `${pathname}/`
  return `${origin}${basePath}#${normalizedPath}`
}

export function buildPaymentName(orderItems) {
  if (!orderItems?.length) return '한얼 상품 주문'

  if (orderItems.length === 1) {
    return orderItems[0].name
  }

  return `${orderItems[0].name} 외 ${orderItems.length - 1}건`
}

export function mapPortOnePayMethod(payMethod) {
  const normalized = String(payMethod || '').toLowerCase()

  if (normalized.includes('card')) return 'card'
  if (normalized.includes('trans') || normalized.includes('bank')) return 'bank_transfer'
  if (normalized.includes('vbank')) return 'virtual_account'
  if (normalized.includes('phone')) return 'mobile'
  if (normalized.includes('kakaopay') || normalized.includes('kakao')) return 'kakao_pay'
  if (normalized.includes('naver')) return 'naver_pay'
  if (normalized.includes('payco')) return 'payco'

  return 'card'
}

export function normalizePaymentError(error) {
  const message = error?.message || String(error || '')

  if (message.includes('channelKey')) {
    return '결제 채널 설정이 올바르지 않습니다. .env에서 VITE_PORTONE_PAYMENT_MODE=pg 로 설정하거나, 포트원 콘솔의 채널 키를 VITE_PORTONE_CHANNEL_KEY에 입력하세요.'
  }

  if (message.includes('pg 파라미터')) {
    return `PG 설정 오류입니다. VITE_PORTONE_PG(현재: ${PORTONE_PG || '미설정'})와 VITE_PORTONE_PG_MID(기본 INIpayTest)를 확인하세요.`
  }

  return message || '결제에 실패했습니다.'
}

export function requestPortOnePayment(options) {
  let requestParams

  try {
    requestParams = buildPortOnePayParams(options)
  } catch (err) {
    return Promise.reject(err)
  }

  return waitForPortOne().then(
    () =>
      new Promise((resolve, reject) => {
        window.IMP.request_pay(requestParams, (response) => {
          if (response.error_code || response.error_msg) {
            reject(new Error(normalizePaymentError(response.error_msg)))
            return
          }

          if (!response?.imp_uid) {
            reject(new Error('결제 정보를 확인하지 못했습니다.'))
            return
          }

          resolve(response)
        })
      })
  )
}
