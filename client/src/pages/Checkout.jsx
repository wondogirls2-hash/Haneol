import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { createOrder, completeOrderPayment } from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import { formatPrice, getProductImageUrl } from '../utils/product'
import {
  buildPaymentName,
  loadPortOneScript,
  mapPortOnePayMethod,
  normalizePaymentError,
  requestPortOnePayment,
} from '../utils/portone'

const FIELD_CLASS =
  'rounded border border-outline-variant bg-surface-container-lowest px-4 py-3 font-body-md text-body-md text-on-surface outline-none focus:border-primary'

function Checkout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, isLoggedIn, initializing } = useAuth()
  const { items: cartItems, totalPrice: cartTotalPrice, clearCart } = useCart()
  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    memo: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [paymentReady, setPaymentReady] = useState(false)
  const [completedOrder, setCompletedOrder] = useState(null)

  const directItems = location.state?.items
  const isDirectCheckout = Array.isArray(directItems) && directItems.length > 0

  const orderItems = useMemo(() => {
    if (isDirectCheckout) return directItems
    return cartItems
  }, [cartItems, directItems, isDirectCheckout])

  const orderTotal = useMemo(
    () => orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [orderItems]
  )

  useEffect(() => {
    let mounted = true

    loadPortOneScript()
      .then(() => {
        if (mounted) setPaymentReady(true)
      })
      .catch((err) => {
        if (mounted) {
          setPaymentReady(false)
          setError(err.message || '포트원 결제 모듈을 불러오지 못했습니다.')
        }
      })

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (initializing) return

    if (!isLoggedIn) {
      navigate('/login', { state: { from: '/checkout', checkoutState: location.state } })
    }
  }, [initializing, isLoggedIn, navigate, location.state])

  const [prevUser, setPrevUser] = useState(null)

  // user 정보가 새로 도착할 때만 비어있는 입력 필드를 채운다 (렌더링 중 처리로 effect 없이 동기화)
  if (user !== prevUser) {
    setPrevUser(user)

    if (user) {
      setForm((current) => ({
        ...current,
        name: current.name || user.name || '',
        phone: current.phone || user.phone || '',
        address: current.address || user.address || '',
      }))
    }
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (orderItems.length === 0) {
      window.alert('주문할 상품이 없습니다.')
      navigate('/')
      return
    }

    if (!paymentReady || typeof window.IMP === 'undefined') {
      setError('결제 모듈을 불러오는 중입니다. 잠시 후 다시 시도해 주세요.')
      return
    }

    setSubmitting(true)
    setError('')

    try {
      let pendingOrder

      try {
        const pendingResult = await createOrder({
          orderType: isDirectCheckout ? 'direct' : 'cart',
          awaitPayment: true,
          items: isDirectCheckout
            ? orderItems.map((item) => ({
                productId: item.productId,
                quantity: item.quantity,
              }))
            : undefined,
          shipping: {
            recipientName: form.name,
            phone: form.phone,
            address: form.address,
            deliveryMemo: form.memo,
          },
          memo: form.memo,
        })

        pendingOrder = pendingResult.data
      } catch (err) {
        if (err.status === 409 && err.data?.data) {
          pendingOrder = err.data.data
        } else {
          throw err
        }
      }

      const paymentResponse = await requestPortOnePayment({
        merchantUid: pendingOrder.orderNumber,
        name: buildPaymentName(orderItems),
        amount: pendingOrder.amounts.finalTotal,
        buyerEmail: user?.email || '',
        buyerName: form.name,
        buyerTel: form.phone.replace(/\D/g, ''),
        buyerAddr: form.address,
        buyerPostcode: user?.postalCode || '',
        payMethod: 'card',
        redirectPath: '/orders',
      })

      const result = await completeOrderPayment(pendingOrder._id, {
        payment: {
          method: mapPortOnePayMethod(paymentResponse.pay_method),
          provider: 'portone',
          transactionId: paymentResponse.imp_uid,
          merchantUid: paymentResponse.merchant_uid,
          paidAmount: paymentResponse.paid_amount,
        },
      })

      setCompletedOrder(result.data)

      if (!isDirectCheckout) {
        await clearCart()
      }
    } catch (err) {
      setError(normalizePaymentError(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (initializing || !isLoggedIn) {
    return (
      <div className="flex min-h-screen flex-col bg-surface">
        <Header />
        <main className="flex-1">
          <p className="mx-auto max-w-container-max px-margin-mobile py-section-gap font-body-md text-body-md text-on-surface-variant md:px-margin-desktop">
            로그인 확인 중...
          </p>
        </main>
        <Footer />
      </div>
    )
  }

  if (orderItems.length === 0 && !completedOrder) {
    return (
      <div className="flex min-h-screen flex-col bg-surface">
        <Header />
        <main className="flex-1">
          <div className="mx-auto flex max-w-container-max flex-col items-center gap-4 px-margin-mobile py-section-gap text-center md:px-margin-desktop">
            <p className="font-body-md text-body-md text-on-surface-variant">주문할 상품이 없습니다.</p>
            <Link
              to="/"
              className="rounded bg-primary px-6 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90"
            >
              홈으로 이동
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  if (completedOrder) {
    return (
      <div className="flex min-h-screen flex-col bg-surface">
        <Header />
        <main className="flex-1">
          <div className="mx-auto flex max-w-container-max flex-col items-center gap-3 px-margin-mobile py-section-gap text-center md:px-margin-desktop">
            <span className="material-symbols-outlined text-4xl text-primary">check_circle</span>
            <h1 className="font-headline-lg text-headline-lg text-on-surface">
              주문이 완료되었습니다
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              {completedOrder.shipping.recipientName}님, 주문해 주셔서 감사합니다.
            </p>
            <p className="font-label-md text-label-md text-on-surface-variant">
              주문번호 {completedOrder.orderNumber}
            </p>
            <p className="font-headline-md text-headline-md text-on-surface">
              결제 금액 {formatPrice(completedOrder.amounts.finalTotal)}
            </p>
            <div className="mt-4 flex gap-3">
              <Link
                to="/orders"
                state={{ tab: 'paid' }}
                className="rounded border border-outline px-6 py-3 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
              >
                주문 내역 보기
              </Link>
              <Link
                to="/"
                className="rounded bg-primary px-6 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90"
              >
                홈으로 이동
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            {isDirectCheckout ? '바로 구매' : '주문/결제'}
          </h1>

          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_360px]">
            <section>
              <h2 className="font-headline-md text-headline-md text-on-surface">주문 상품</h2>
              <ul className="mt-4 flex flex-col divide-y divide-outline-variant/60">
                {orderItems.map((item) => (
                  <li key={item.productId} className="flex items-center gap-4 py-4">
                    <img
                      src={getProductImageUrl(item.image)}
                      alt={item.name}
                      className="h-16 w-16 rounded-lg object-cover"
                    />
                    <div className="flex-1">
                      <strong className="font-body-lg text-body-lg text-on-surface">
                        {item.name}
                      </strong>
                      <p className="font-label-sm text-label-sm text-on-surface-variant">
                        {formatPrice(item.price)} · {item.quantity}개
                      </p>
                    </div>
                    <span className="font-label-md text-label-md text-on-surface">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t border-outline-variant/60 pt-4">
                <span className="font-label-md text-label-md text-on-surface-variant">총 결제 금액</span>
                <strong className="font-headline-md text-headline-md text-on-surface">
                  {formatPrice(isDirectCheckout ? orderTotal : cartTotalPrice || orderTotal)}
                </strong>
              </div>
            </section>

            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-4 rounded-xl bg-surface-container-low p-6"
            >
              <h2 className="font-headline-md text-headline-md text-on-surface">배송 정보</h2>
              <label className="flex flex-col gap-1">
                <span className="font-label-md text-label-md text-on-surface-variant">받는 분</span>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  required
                  placeholder="이름"
                  className={FIELD_CLASS}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label-md text-label-md text-on-surface-variant">연락처</span>
                <input
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  required
                  placeholder="010-0000-0000"
                  className={FIELD_CLASS}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label-md text-label-md text-on-surface-variant">배송 주소</span>
                <input
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  required
                  placeholder="주소를 입력해 주세요"
                  className={FIELD_CLASS}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label-md text-label-md text-on-surface-variant">배송 메모</span>
                <textarea
                  name="memo"
                  value={form.memo}
                  onChange={handleChange}
                  rows={3}
                  placeholder="요청사항이 있으면 입력해 주세요"
                  className={FIELD_CLASS}
                />
              </label>

              {error && <p className="font-body-md text-body-md text-error">{error}</p>}
              {!paymentReady && !error && (
                <p className="font-body-md text-body-md text-on-surface-variant">
                  결제 모듈을 불러오는 중...
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !paymentReady}
                className="mt-2 rounded bg-primary px-6 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {submitting
                  ? '결제 진행 중...'
                  : !paymentReady
                    ? '결제 모듈 로딩 중...'
                    : `${formatPrice(orderTotal)} 결제하기`}
              </button>
            </form>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default Checkout
