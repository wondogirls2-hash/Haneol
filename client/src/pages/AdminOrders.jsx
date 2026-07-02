import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import { useAsyncAction } from '../hooks/useAsyncAction'
import {
  deleteAdminOrder,
  fetchAdminOrderById,
  fetchAdminOrderStatusCounts,
  fetchAdminOrders,
  updateAdminOrderStatus,
} from '../api/client'

const PAGE_SIZE = 10

const STATUS_LABELS = {
  pending: '결제 대기',
  paid: '결제 완료',
  preparing: '배송 준비',
  shipped: '배송 중',
  delivered: '배송 완료',
  cancelled: '주문 취소',
  refunded: '환불',
}

const STATUS_TABS = [
  { id: '', label: '전체' },
  { id: 'pending', label: '결제 대기' },
  { id: 'paid', label: '결제 완료' },
  { id: 'preparing', label: '배송 준비' },
  { id: 'shipped', label: '배송 중' },
  { id: 'delivered', label: '배송 완료' },
  { id: 'cancelled', label: '주문 취소' },
  { id: 'refunded', label: '환불' },
]

const STATUS_OPTIONS = Object.entries(STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}))

function formatPrice(value) {
  return `${Number(value).toLocaleString('ko-KR')}원`
}

function formatDateTime(value) {
  if (!value) return '-'
  return new Date(value).toLocaleString('ko-KR')
}

function summarizeItems(items = []) {
  if (!items.length) return '-'
  if (items.length === 1) return `${items[0].name} (${items[0].quantity}개)`
  return `${items[0].name} 외 ${items.length - 1}건`
}

function buildFallbackStatusCounts(orders = [], total = 0) {
  const counts = {
    all: total || orders.length,
    pending: 0,
    paid: 0,
    preparing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    refunded: 0,
  }

  orders.forEach((order) => {
    if (counts[order.orderStatus] !== undefined) {
      counts[order.orderStatus] += 1
    }
  })

  return counts
}

function OrderTabBadge({ count, active }) {
  const hasCount = Number(count) > 0

  return (
    <span
      className={`ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold leading-none ${
        hasCount
          ? active
            ? 'bg-on-primary/25 text-on-primary'
            : 'bg-error text-white'
          : 'bg-outline-variant/60 text-on-surface-variant'
      }`}
    >
      {count}
    </span>
  )
}

function AdminOrders() {
  const { loading, error, setError, run } = useAsyncAction()
  const [orders, setOrders] = useState([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [statusFilter, setStatusFilter] = useState('')
  const [statusCounts, setStatusCounts] = useState({ all: 0 })
  const [successMessage, setSuccessMessage] = useState('')
  const [updatingId, setUpdatingId] = useState('')
  const [detailOrder, setDetailOrder] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const loadStatusCounts = useCallback(async () => {
    try {
      const result = await fetchAdminOrderStatusCounts()
      if (result?.data) {
        setStatusCounts(result.data)
      }
    } catch {
      // 목록 API fallback으로 보완
    }
  }, [])

  const loadOrders = useCallback(
    async (pageNum, status = statusFilter) => {
      const result = await fetchAdminOrders({
        page: pageNum,
        limit: PAGE_SIZE,
        orderStatus: status || undefined,
      })

      setOrders(result.data.orders || [])
      setPage(result.data.pagination?.page ?? pageNum)
      setTotalPages(result.data.pagination?.totalPages ?? 1)
      setTotal(result.data.pagination?.total ?? 0)

      if (result.data.statusCounts) {
        setStatusCounts(result.data.statusCounts)
      } else {
        setStatusCounts(buildFallbackStatusCounts(result.data.orders, result.data.pagination?.total))
      }
    },
    [statusFilter]
  )

  useEffect(() => {
    run(loadStatusCounts, '주문 상태 집계를 불러오지 못했습니다.')
  }, [run, loadStatusCounts])

  useEffect(() => {
    run(() => loadOrders(page, statusFilter), '주문 목록을 불러오지 못했습니다.')
  }, [run, loadOrders, page, statusFilter])

  const handleStatusFilter = (status) => {
    setStatusFilter(status)
    setPage(1)
    setSuccessMessage('')
  }

  const handleStatusChange = async (order, nextStatus) => {
    if (order.orderStatus === nextStatus) return

    setUpdatingId(order._id)
    setSuccessMessage('')
    setError('')

    try {
      await run(async () => {
        await updateAdminOrderStatus(order._id, nextStatus)
        setSuccessMessage(`주문 ${order.orderNumber} 상태가 변경되었습니다.`)
        await Promise.all([loadOrders(page, statusFilter), loadStatusCounts()])
      }, '주문 상태 변경에 실패했습니다.')
    } finally {
      setUpdatingId('')
    }
  }

  const handleDelete = async (order) => {
    if (!window.confirm(`주문 ${order.orderNumber}을(를) 삭제할까요?`)) return

    setSuccessMessage('')
    await run(async () => {
      await deleteAdminOrder(order._id)
      setSuccessMessage(`주문 ${order.orderNumber}이(가) 삭제되었습니다.`)
      const nextPage = orders.length === 1 && page > 1 ? page - 1 : page
      if (nextPage !== page) setPage(nextPage)
      else await Promise.all([loadOrders(nextPage, statusFilter), loadStatusCounts()])
    }, '주문 삭제에 실패했습니다.')
  }

  const goToPage = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return
    setPage(nextPage)
  }

  const openOrderDetail = async (order) => {
    setDetailLoading(true)
    setDetailOrder(null)

    try {
      const result = await fetchAdminOrderById(order._id)
      setDetailOrder(result.data)
    } catch (err) {
      setError(err.message || '주문 상세를 불러오지 못했습니다.')
    } finally {
      setDetailLoading(false)
    }
  }

  const closeOrderDetail = () => {
    setDetailOrder(null)
  }

  const getTabCount = (tabId) => {
    if (tabId === '') return statusCounts.all ?? 0
    return statusCounts[tabId] ?? 0
  }

  return (
    <div className="min-h-screen bg-surface">
      <Header />

      <main className="mx-auto max-w-container-max px-margin-mobile py-10 md:px-margin-desktop">
        <header className="mb-8">
          <Link
            to="/admin"
            className="font-label-sm text-label-sm text-on-surface-variant hover:text-primary"
          >
            ← 대시보드
          </Link>
          <h1 className="mt-2 font-headline-lg text-headline-lg text-on-surface">주문 관리</h1>
          <p className="mt-1 font-body-md text-body-md text-on-surface-variant">
            전체 주문 내역을 조회하고 상태를 변경할 수 있습니다.
          </p>
        </header>

        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6">
          <div
            className="mb-6 flex gap-2 overflow-x-auto pb-1"
            role="tablist"
            aria-label="주문 상태"
          >
            {STATUS_TABS.map((tab) => {
              const count = getTabCount(tab.id)
              const active = statusFilter === tab.id

              return (
                <button
                  key={tab.id || 'all'}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`${tab.label} ${count}건`}
                  onClick={() => handleStatusFilter(tab.id)}
                  className={`flex shrink-0 items-center rounded-full px-4 py-2 font-label-sm text-label-sm transition-colors ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                >
                  {tab.label}
                  <OrderTabBadge count={count} active={active} />
                </button>
              )
            })}
          </div>

          {error && <p className="mb-4 font-body-md text-body-md text-error">{error}</p>}
          {successMessage && (
            <p className="mb-4 font-body-md text-body-md text-primary">{successMessage}</p>
          )}

          <div>
            <p className="mb-4 font-label-sm text-label-sm text-on-surface-variant">
              총 {total}건 · {page} / {totalPages} 페이지
            </p>

            {loading && orders.length === 0 ? (
              <p className="font-body-md text-body-md text-on-surface-variant">
                주문 목록을 불러오는 중...
              </p>
            ) : orders.length === 0 ? (
              <p className="font-body-md text-body-md text-on-surface-variant">
                표시할 주문이 없습니다.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-outline-variant/60">
                      {['주문번호', '주문일', '고객', '상품', '금액', '상태', '액션'].map(
                        (label) => (
                          <th
                            key={label}
                            className="whitespace-nowrap py-3 font-label-sm text-label-sm uppercase tracking-[0.05em] text-on-surface-variant"
                          >
                            {label}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/40">
                    {orders.map((order) => (
                      <tr key={order._id}>
                        <td className="whitespace-nowrap py-3">
                          <strong className="block font-body-md text-body-md text-on-surface">
                            {order.orderNumber}
                          </strong>
                          <span className="font-label-sm text-label-sm text-on-surface-variant">
                            {order.orderType === 'cart' ? '장바구니' : '바로구매'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-3 font-body-md text-body-md text-on-surface">
                          {formatDateTime(order.createdAt)}
                        </td>
                        <td className="whitespace-nowrap py-3">
                          <strong className="block font-body-md text-body-md text-on-surface">
                            {order.user?.name || '-'}
                          </strong>
                          <span className="font-label-sm text-label-sm text-on-surface-variant">
                            {order.user?.email || '-'}
                          </span>
                        </td>
                        <td className="py-3 font-body-md text-body-md text-on-surface">
                          {summarizeItems(order.items)}
                        </td>
                        <td className="whitespace-nowrap py-3 font-body-md text-body-md text-on-surface">
                          {formatPrice(order.amounts?.finalTotal ?? 0)}
                        </td>
                        <td className="whitespace-nowrap py-3">
                          <select
                            value={order.orderStatus}
                            disabled={updatingId === order._id || loading}
                            onChange={(e) => handleStatusChange(order, e.target.value)}
                            className="rounded border border-outline-variant bg-surface-container-lowest px-2 py-2 font-label-sm text-label-sm text-on-surface outline-none focus:border-primary"
                          >
                            {STATUS_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="whitespace-nowrap py-3">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={loading || detailLoading}
                              onClick={() => openOrderDetail(order)}
                              className="rounded border border-outline-variant px-3 py-1.5 font-label-sm text-label-sm text-on-surface hover:bg-surface-container-low disabled:opacity-40"
                            >
                              상세
                            </button>
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => handleDelete(order)}
                              className="rounded border border-error/40 px-3 py-1.5 font-label-sm text-label-sm text-error hover:bg-error/10 disabled:opacity-40"
                            >
                              삭제
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {totalPages > 1 && (
              <nav
                className="mt-6 flex items-center justify-center gap-3"
                aria-label="주문 목록 페이지"
              >
                <button
                  type="button"
                  onClick={() => goToPage(page - 1)}
                  disabled={page <= 1 || loading}
                  className="rounded border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface disabled:opacity-40"
                >
                  ← 이전
                </button>
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => goToPage(page + 1)}
                  disabled={page >= totalPages || loading}
                  className="rounded border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface disabled:opacity-40"
                >
                  다음 →
                </button>
              </nav>
            )}
          </div>
        </div>
      </main>

      {(detailLoading || detailOrder) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="주문 상세"
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="닫기"
            onClick={closeOrderDetail}
          />
          <div className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-surface-container-lowest p-6">
            {detailLoading ? (
              <p className="font-body-md text-body-md text-on-surface-variant">
                주문 정보를 불러오는 중...
              </p>
            ) : (
              <>
                <header className="mb-6 flex items-center justify-between">
                  <div>
                    <h2 className="font-headline-md text-headline-md text-on-surface">
                      {detailOrder.orderNumber}
                    </h2>
                    <p className="font-label-sm text-label-sm text-tea-leaf">
                      {STATUS_LABELS[detailOrder.orderStatus] || detailOrder.orderStatus}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeOrderDetail}
                    className="rounded border border-outline px-3 py-1.5 font-label-sm text-label-sm text-on-surface hover:bg-surface-container-low"
                  >
                    닫기
                  </button>
                </header>

                <section className="mb-5 border-b border-outline-variant/60 pb-5">
                  <h3 className="mb-2 font-label-md text-label-md uppercase tracking-[0.05em] text-tea-leaf">
                    고객 정보
                  </h3>
                  <p className="font-body-md text-body-md text-on-surface">
                    {detailOrder.user?.name || '-'} · {detailOrder.user?.email || '-'}
                  </p>
                  <p className="font-body-md text-body-md text-on-surface-variant">
                    {detailOrder.user?.phone || '연락처 없음'}
                  </p>
                </section>

                <section className="mb-5 border-b border-outline-variant/60 pb-5">
                  <h3 className="mb-2 font-label-md text-label-md uppercase tracking-[0.05em] text-tea-leaf">
                    배송 정보
                  </h3>
                  <p className="font-body-md text-body-md text-on-surface">
                    수령인: {detailOrder.shipping?.recipientName || '-'}
                  </p>
                  <p className="font-body-md text-body-md text-on-surface">
                    연락처: {detailOrder.shipping?.phone || '-'}
                  </p>
                  <p className="font-body-md text-body-md text-on-surface">
                    주소: {detailOrder.shipping?.address || '-'}
                  </p>
                  {detailOrder.shipping?.deliveryMemo && (
                    <p className="font-body-md text-body-md text-on-surface">
                      요청사항: {detailOrder.shipping.deliveryMemo}
                    </p>
                  )}
                </section>

                <section>
                  <h3 className="mb-2 font-label-md text-label-md uppercase tracking-[0.05em] text-tea-leaf">
                    주문 상품
                  </h3>
                  <ul className="flex flex-col divide-y divide-outline-variant/40">
                    {(detailOrder.items || []).map((item) => (
                      <li
                        key={`${item.productId}-${item.sku}`}
                        className="flex items-center justify-between py-2 font-body-md text-body-md text-on-surface"
                      >
                        <span>
                          {item.name} × {item.quantity}
                        </span>
                        <strong>{formatPrice(item.lineTotal ?? item.price * item.quantity)}</strong>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-right font-headline-md text-headline-md text-on-surface">
                    결제 금액: {formatPrice(detailOrder.amounts?.finalTotal ?? 0)}
                  </p>
                </section>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminOrders
