import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import { useAuth } from '../hooks/useAuth'
import { useAsyncAction } from '../hooks/useAsyncAction'
import { fetchAdminDashboard } from '../api/client'
import AdminProductNew from './AdminProductNew'

function formatPrice(value) {
  return `${value.toLocaleString('ko-KR')}원`
}

function formatDate(value) {
  if (!value) return '-'
  return new Date(value).toLocaleDateString('ko-KR')
}

const STAT_ICON_CLASS = {
  orders: 'bg-primary/10 text-primary',
  products: 'bg-tea-leaf/10 text-tea-leaf',
  customers: 'bg-secondary/15 text-secondary',
  sales: 'bg-error/10 text-error',
}

function StatIcon({ type }) {
  if (type === 'orders') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6 fill-current">
        <path d="M7 7h14l-2 9H9L7 7Zm0 0L5 2H2v2h2l2 12h12v-2H9.1L7 7Zm3 16a2 2 0 1 0 2-2 2 2 0 0 0-2 2Zm8 0a2 2 0 1 0 2-2 2 2 0 0 0-2 2Z" />
      </svg>
    )
  }

  if (type === 'products') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6 fill-current">
        <path d="M21 8.5 12 3 3 8.5V19h18V8.5ZM12 5.2l7 4.05V17H5V9.25l7-4.05ZM8 11h8v2H8v-2Z" />
      </svg>
    )
  }

  if (type === 'customers') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6 fill-current">
        <path d="M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4ZM8 13a3 3 0 1 0-3-3 3 3 0 0 0 3 3Zm8 2c2.67 0 8 1.34 8 4v1H8v-1c0-2.66 5.33-4 8-4ZM0 19v-1c0-2.08 3.33-3.7 6-4.13V19H0Z" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6 fill-current">
      <path d="M3 17l4-4 4 4 5-7 5 7H3Z" />
    </svg>
  )
}

function Admin() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { loading, error, run } = useAsyncAction()
  const [dashboard, setDashboard] = useState(null)
  const [showProductForm, setShowProductForm] = useState(false)
  const membersRef = useRef(null)

  const loadDashboard = useCallback(() => {
    run(async () => {
      const result = await fetchAdminDashboard()
      setDashboard(result.data)
    }, '어드민 데이터를 불러오지 못했습니다.')
  }, [run])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const scrollToMembers = () => {
    membersRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const goToProducts = () => {
    navigate('/admin/products')
  }

  const goToOrders = () => {
    navigate('/admin/orders')
  }

  const goToSales = () => {
    navigate('/admin/sales')
  }

  const stats = dashboard
    ? [
        {
          key: 'orders',
          label: '총 주문',
          value: dashboard.stats.orders.value.toLocaleString('ko-KR'),
          change: dashboard.stats.orders.change,
        },
        {
          key: 'products',
          label: '총 상품',
          value: dashboard.stats.products.value.toLocaleString('ko-KR'),
          change: dashboard.stats.products.change,
        },
        {
          key: 'customers',
          label: '총 고객',
          value: dashboard.stats.customers.value.toLocaleString('ko-KR'),
          change: dashboard.stats.customers.change,
        },
        {
          key: 'sales',
          label: '총 매출',
          value: formatPrice(dashboard.stats.sales.value),
          change: dashboard.stats.sales.change,
        },
      ]
    : []

  return (
    <div className="min-h-screen bg-surface">
      <Header />

      {showProductForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="새 상품 등록"
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="닫기"
            onClick={() => setShowProductForm(false)}
          />
          <div className="relative z-10 max-h-[90vh] w-full max-w-3xl overflow-y-auto">
            <AdminProductNew
              onClose={() => setShowProductForm(false)}
              onSuccess={() => {
                loadDashboard()
                setShowProductForm(false)
              }}
            />
          </div>
        </div>
      )}

      <main className="mx-auto max-w-container-max px-margin-mobile py-10 md:px-margin-desktop">
        <header className="mb-8">
          <h1 className="font-headline-lg text-headline-lg text-on-surface">관리자 대시보드</h1>
          <p className="mt-2 font-body-md text-body-md text-on-surface-variant">
            한얼 쇼핑몰 관리 시스템에 오신 것을 환영합니다, {user?.name}님.
          </p>
        </header>

        {loading && (
          <p className="mb-6 font-body-md text-body-md text-on-surface-variant">
            데이터를 불러오는 중...
          </p>
        )}
        {error && <p className="mb-6 font-body-md text-body-md text-error">{error}</p>}

        <section className="mb-8 rounded-xl border border-outline-variant bg-surface-container-lowest p-6">
          <h2 className="mb-4 font-headline-md text-headline-md text-on-surface">빠른 작업</h2>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setShowProductForm(true)}
              className="rounded bg-primary px-5 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90"
            >
              + 새 상품 등록
            </button>
            <button
              type="button"
              onClick={goToProducts}
              className="flex items-center gap-2 rounded border border-outline px-5 py-3 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
            >
              <span aria-hidden="true">📦</span> 상품 관리
            </button>
            <button
              type="button"
              onClick={goToOrders}
              className="flex items-center gap-2 rounded border border-outline px-5 py-3 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
            >
              <span aria-hidden="true">👁</span> 주문 관리
            </button>
            <button
              type="button"
              onClick={goToSales}
              className="flex items-center gap-2 rounded border border-outline px-5 py-3 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
            >
              <span aria-hidden="true">📊</span> 매출 분석
            </button>
            <button
              type="button"
              onClick={scrollToMembers}
              className="flex items-center gap-2 rounded border border-outline px-5 py-3 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
            >
              <span aria-hidden="true">👤</span> 고객 관리
            </button>
          </div>
        </section>

        {dashboard && (
          <>
            <section className="mb-8 grid grid-cols-1 gap-gutter sm:grid-cols-2 lg:grid-cols-4">
              {stats.map((stat) => (
                <article
                  key={stat.key}
                  className="flex items-start justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                >
                  <div>
                    <p className="font-label-sm text-label-sm text-on-surface-variant">
                      {stat.label}
                    </p>
                    <strong className="mt-1 block font-headline-md text-headline-md text-on-surface">
                      {stat.value}
                    </strong>
                    <span className="font-label-sm text-label-sm text-tea-leaf">
                      {stat.change}
                    </span>
                  </div>
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${STAT_ICON_CLASS[stat.key]}`}
                  >
                    <StatIcon type={stat.key} />
                  </div>
                </article>
              ))}
            </section>

            <section className="mb-8 rounded-xl border border-outline-variant bg-surface-container-lowest p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-headline-md text-headline-md text-on-surface">최근 주문</h2>
                <button
                  type="button"
                  onClick={goToOrders}
                  className="font-label-sm text-label-sm text-primary hover:underline"
                >
                  전체보기
                </button>
              </div>

              <ul className="flex flex-col divide-y divide-outline-variant/60">
                {dashboard.recentOrders.map((order) => (
                  <li
                    key={order.id}
                    onClick={goToOrders}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        goToOrders()
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${order.id} 주문 상세 보기`}
                    className="flex cursor-pointer items-center justify-between gap-4 py-3 hover:bg-surface-container-low"
                  >
                    <div className="flex flex-col">
                      <strong className="font-label-md text-label-md text-on-surface">
                        {order.id}
                      </strong>
                      <span className="font-label-sm text-label-sm text-on-surface-variant">
                        {order.name}
                      </span>
                      <span className="font-label-sm text-label-sm text-on-surface-variant">
                        {order.date}
                      </span>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="rounded-full bg-primary/10 px-3 py-1 font-label-sm text-label-sm text-primary">
                        {order.status}
                      </span>
                      <strong className="font-label-md text-label-md text-on-surface">
                        {formatPrice(order.amount)}
                      </strong>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section
              ref={membersRef}
              className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-headline-md text-headline-md text-on-surface">회원 목록</h2>
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  총 {dashboard.totalUsers}명
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-outline-variant/60">
                      {['이름', '이메일', '유형', '전화번호', '가입일'].map((label) => (
                        <th
                          key={label}
                          className="whitespace-nowrap py-3 font-label-sm text-label-sm uppercase tracking-[0.05em] text-on-surface-variant"
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/40">
                    {dashboard.members.map((member) => (
                      <tr key={member._id}>
                        <td className="whitespace-nowrap py-3 font-body-md text-body-md text-on-surface">
                          {member.name}
                        </td>
                        <td className="whitespace-nowrap py-3 font-body-md text-body-md text-on-surface">
                          {member.email}
                        </td>
                        <td className="whitespace-nowrap py-3">
                          <span className="rounded-full bg-surface-container-high px-3 py-1 font-label-sm text-label-sm text-on-surface-variant">
                            {member.user_type === 'admin' ? 'admin' : 'customer'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-3 font-body-md text-body-md text-on-surface">
                          {member.phone || '-'}
                        </td>
                        <td className="whitespace-nowrap py-3 font-body-md text-body-md text-on-surface">
                          {formatDate(member.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default Admin
