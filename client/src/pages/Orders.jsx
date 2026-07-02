import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { cancelOrder, completeOrderPayment, fetchMyOrders } from '../api/client'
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

const STATUS_LABELS = {
  pending: '결제 대기',
  paid: '결제 완료',
  preparing: '상품 준비 중',
  shipped: '배송 중',
  delivered: '배송 완료',
  cancelled: '주문 취소',
  refunded: '환불 완료',
}

const STATUS_BADGE_CLASS = {
  pending: 'bg-secondary/15 text-secondary',
  paid: 'bg-primary/10 text-primary',
  preparing: 'bg-tea-leaf/10 text-tea-leaf',
  shipped: 'bg-tea-leaf/15 text-tea-leaf',
  delivered: 'bg-primary/15 text-primary',
  cancelled: 'bg-error/10 text-error',
  refunded: 'bg-outline/15 text-on-surface-variant',
}

const ORDER_TABS = [
  { id: 'all', label: '전체' },
  { id: 'pending', label: '결제 대기' },
  { id: 'paid', label: '결제 완료' },
  { id: 'preparing', label: '상품 준비 중' },
  { id: 'shipped', label: '배송 중' },
  { id: 'delivered', label: '배송 완료' },
  { id: 'cancelled', label: '주문 취소' },
  { id: 'refunded', label: '환불 완료' },
]

function getRedirectPaymentParams(location) {
  const params = new URLSearchParams(location.search)

  if (!params.get('imp_uid') && typeof window !== 'undefined') {
    const hashQuery = window.location.hash.split('?')[1]
    if (hashQuery) {
      return new URLSearchParams(hashQuery)
    }
  }

  return params
}

function Orders() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, isLoggedIn, initializing } = useAuth()
  const { refreshCart, totalCount: cartTotalCount } = useCart()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [paymentReady, setPaymentReady] = useState(false)
  const [payingOrderId, setPayingOrderId] = useState('')
  const [processingRedirect, setProcessingRedirect] = useState(false)
  const [activeTab, setActiveTab] = useState(() => location.state?.tab || 'all')
  const [prevStateTab, setPrevStateTab] = useState(() => location.state?.tab)
  const skipCartSyncRef = useRef(true)

  // 결제 리다이렉트 등으로 location.state.tab이 바뀌면 렌더링 중에 즉시 탭을 반영한다
  if (location.state?.tab !== prevStateTab) {
    setPrevStateTab(location.state?.tab)
    if (location.state?.tab) {
      setActiveTab(location.state.tab)
    }
  }

  const loadOrders = useCallback(async () => {
    if (isLoggedIn) {
      try {
        await refreshCart()
      } catch {
        // 장바구니 동기화 실패 시에도 주문 목록은 조회
      }
    }

    const result = await fetchMyOrders({ limit: 50, syncCart: true })
    setOrders(result.data.orders || [])
    setError('')
    return result.data.orders || []
  }, [isLoggedIn, refreshCart])

  const tabCounts = useMemo(() => {
    const counts = { all: orders.length }

    ORDER_TABS.forEach((tab) => {
      if (tab.id !== 'all') {
        counts[tab.id] = orders.filter((order) => order.orderStatus === tab.id).length
      }
    })

    return counts
  }, [orders])

  const filteredOrders = useMemo(() => {
    if (activeTab === 'all') return orders
    return orders.filter((order) => order.orderStatus === activeTab)
  }, [orders, activeTab])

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
      navigate('/login', { state: { from: '/orders' } })
      return
    }

    let mounted = true

    const init = async () => {
      try {
        const redirectParams = getRedirectPaymentParams(location)
        const impUid = redirectParams.get('imp_uid')
        const merchantUid = redirectParams.get('merchant_uid')
        const impSuccess = redirectParams.get('imp_success')

        if (impUid && impSuccess !== 'false') {
          setProcessingRedirect(true)
          const list = await loadOrders()
          const targetOrder = list.find(
            (order) =>
              order.orderNumber === merchantUid && order.orderStatus === 'pending'
          )

          if (targetOrder) {
            await completeOrderPayment(targetOrder._id, {
              payment: {
                method: 'card',
                provider: 'portone',
                transactionId: impUid,
                merchantUid: merchantUid || targetOrder.orderNumber,
                paidAmount: targetOrder.amounts.finalTotal,
              },
            })
            await loadOrders()
            setActiveTab('paid')
          }

          navigate('/orders', { replace: true, state: { tab: 'paid' } })
        } else if (impSuccess === 'false') {
          setError(redirectParams.get('error_msg') || '결제에 실패했습니다.')
          navigate('/orders', { replace: true })
        } else {
          await loadOrders()
        }
      } catch (err) {
        if (mounted) {
          setOrders([])
          setError(err.message || '주문 내역을 불러오지 못했습니다.')
        }
      } finally {
        if (mounted) {
          setLoading(false)
          setProcessingRedirect(false)
        }
      }
    }

    init()

    return () => {
      mounted = false
    }
    // location.search 변경 시에만 재실행하도록 의도적으로 location 전체는 의존성에서 제외
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initializing, isLoggedIn, navigate, location.search, loadOrders])

  useEffect(() => {
    if (!isLoggedIn || initializing) return undefined

    const handleFocus = () => {
      loadOrders().catch(() => {})
    }

    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [initializing, isLoggedIn, loadOrders])

  useEffect(() => {
    if (initializing || !isLoggedIn) return

    if (skipCartSyncRef.current) {
      skipCartSyncRef.current = false
      return
    }

    loadOrders().catch(() => {})
  }, [cartTotalCount, initializing, isLoggedIn, loadOrders])

  const handleRefresh = async () => {
    setLoading(true)
    try {
      await loadOrders()
    } catch (err) {
      setError(err.message || '주문 내역을 불러오지 못했습니다.')
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = async (orderId) => {
    if (!window.confirm('주문을 취소하시겠습니까?')) return

    try {
      await cancelOrder(orderId)
      await loadOrders()
    } catch (err) {
      window.alert(err.message || '주문 취소에 실패했습니다.')
    }
  }

  const handlePayOrder = async (order) => {
    if (!paymentReady || typeof window.IMP === 'undefined') {
      window.alert('결제 모듈을 불러오는 중입니다. 잠시 후 다시 시도해 주세요.')
      return
    }

    setPayingOrderId(order._id)
    setError('')

    try {
      const paymentResponse = await requestPortOnePayment({
        merchantUid: order.orderNumber,
        name: buildPaymentName(order.items),
        amount: order.amounts.finalTotal,
        buyerEmail: user?.email || '',
        buyerName: order.shipping.recipientName,
        buyerTel: order.shipping.phone.replace(/\D/g, ''),
        buyerAddr: order.shipping.address,
        buyerPostcode: order.shipping.postalCode || '',
        payMethod: 'card',
        redirectPath: '/orders',
      })

      await completeOrderPayment(order._id, {
        payment: {
          method: mapPortOnePayMethod(paymentResponse.pay_method),
          provider: 'portone',
          transactionId: paymentResponse.imp_uid,
          merchantUid: paymentResponse.merchant_uid,
          paidAmount: paymentResponse.paid_amount,
        },
      })

      await loadOrders()
      setActiveTab('paid')
      window.alert('결제가 완료되었습니다.')
    } catch (err) {
      setError(normalizePaymentError(err))
    } finally {
      setPayingOrderId('')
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

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
          <div className="flex items-center justify-between">
            <h1 className="font-headline-lg text-headline-lg text-on-surface">내 주문 목록</h1>
            <button
              type="button"
              onClick={handleRefresh}
              className="rounded border border-outline px-4 py-2 font-label-sm text-label-sm text-on-surface transition-colors hover:bg-surface-container-low"
            >
              새로고침
            </button>
          </div>

          <div
            role="tablist"
            aria-label="주문 상태"
            className="mt-6 flex gap-2 overflow-x-auto pb-2"
          >
            {ORDER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 font-label-sm text-label-sm transition-colors ${
                  activeTab === tab.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-full px-1.5 text-[11px] ${
                    activeTab === tab.id ? 'bg-on-primary/20' : 'bg-outline-variant/60'
                  }`}
                >
                  {tabCounts[tab.id] ?? 0}
                </span>
              </button>
            ))}
          </div>

          {(loading || processingRedirect) && (
            <p className="mt-10 font-body-md text-body-md text-on-surface-variant">
              {processingRedirect ? '결제 결과를 확인하는 중...' : '주문 내역을 불러오는 중...'}
            </p>
          )}
          {error && <p className="mt-10 font-body-md text-body-md text-error">{error}</p>}

          {!loading && !processingRedirect && !error && orders.length === 0 && (
            <div className="mt-10 flex flex-col items-center gap-2 rounded-xl border border-outline-variant py-16 text-center">
              <p className="font-body-md text-body-md text-on-surface-variant">
                아직 주문 내역이 없습니다.
              </p>
              <p className="font-label-sm text-label-sm text-on-surface-variant">
                상품을 담고 결제하면 여기에서 확인할 수 있습니다.
              </p>
              <Link
                to="/"
                className="mt-2 rounded bg-primary px-6 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90"
              >
                쇼핑하러 가기
              </Link>
            </div>
          )}

          {!loading && !processingRedirect && orders.length > 0 && filteredOrders.length === 0 && (
            <div className="mt-10 flex flex-col items-center gap-3 rounded-xl border border-outline-variant py-16 text-center">
              <p className="font-body-md text-body-md text-on-surface-variant">
                {ORDER_TABS.find((tab) => tab.id === activeTab)?.label} 주문이 없습니다.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className="rounded border border-outline px-4 py-2 font-label-sm text-label-sm text-on-surface hover:bg-surface-container-low"
              >
                전체 보기
              </button>
            </div>
          )}

          {!loading && !processingRedirect && filteredOrders.length > 0 && (
            <ul className="mt-8 flex flex-col gap-6">
              {filteredOrders.map((order) => (
                <li
                  key={order._id}
                  className="flex flex-col gap-4 rounded-xl border border-outline-variant p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <strong className="font-body-lg text-body-lg text-on-surface">
                        {order.orderNumber}
                      </strong>
                      <p className="font-label-sm text-label-sm text-on-surface-variant">
                        {new Date(order.createdAt).toLocaleString('ko-KR')}
                      </p>
                      {order.orderType === 'cart' && order.orderStatus === 'pending' && (
                        <p className="font-label-sm text-label-sm text-tea-leaf">
                          장바구니 상품 기준 최신 주문
                        </p>
                      )}
                      {order.paidAt && order.orderStatus !== 'pending' && (
                        <p className="font-label-sm text-label-sm text-on-surface-variant">
                          결제일 {new Date(order.paidAt).toLocaleString('ko-KR')}
                        </p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 font-label-sm text-label-sm ${
                        STATUS_BADGE_CLASS[order.orderStatus] || 'bg-outline-variant/60 text-on-surface-variant'
                      }`}
                    >
                      {STATUS_LABELS[order.orderStatus] || order.orderStatus}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3 border-y border-outline-variant/60 py-3 font-label-sm text-label-sm text-on-surface-variant">
                    <span>{order.shipping.recipientName}</span>
                    <span>{order.shipping.phone}</span>
                    <span>{order.shipping.address}</span>
                  </div>

                  <ul className="flex flex-col divide-y divide-outline-variant/40">
                    {order.items.map((item) => (
                      <li
                        key={`${order._id}-${item.productId}`}
                        className="flex items-center gap-4 py-3"
                      >
                        <img
                          src={getProductImageUrl(item.image)}
                          alt={item.name}
                          className="h-14 w-14 rounded-lg object-cover"
                        />
                        <div className="flex-1">
                          <strong className="font-body-md text-body-md text-on-surface">
                            {item.name}
                          </strong>
                          <p className="font-label-sm text-label-sm text-on-surface-variant">
                            {formatPrice(item.price)} · {item.quantity}개
                          </p>
                        </div>
                        <span className="font-label-md text-label-md text-on-surface">
                          {formatPrice(item.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-baseline gap-2">
                      <span className="font-label-sm text-label-sm text-on-surface-variant">
                        결제 금액
                      </span>
                      <strong className="font-headline-md text-headline-md text-on-surface">
                        {formatPrice(order.amounts.finalTotal)}
                      </strong>
                    </div>
                    <div className="flex gap-2">
                      {order.orderStatus === 'pending' && (
                        <button
                          type="button"
                          disabled={!paymentReady || payingOrderId === order._id}
                          onClick={() => handlePayOrder(order)}
                          className="rounded bg-primary px-5 py-2 font-label-sm text-label-sm text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
                        >
                          {payingOrderId === order._id
                            ? '결제 진행 중...'
                            : !paymentReady
                              ? '결제 모듈 로딩 중...'
                              : '결제하기'}
                        </button>
                      )}
                      {['pending', 'paid'].includes(order.orderStatus) && (
                        <button
                          type="button"
                          onClick={() => handleCancel(order._id)}
                          className="rounded border border-outline px-5 py-2 font-label-sm text-label-sm text-on-surface transition-colors hover:bg-surface-container-low"
                        >
                          주문 취소
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default Orders
