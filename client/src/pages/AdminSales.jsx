import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import { useAsyncAction } from '../hooks/useAsyncAction'
import { fetchAdminSalesAnalytics } from '../api/client'

const RANGE_TABS = [
  { id: 'day', label: '일별' },
  { id: 'month', label: '월별' },
  { id: 'year', label: '년별' },
]

function formatPrice(value) {
  return `${Number(value).toLocaleString('ko-KR')}원`
}

function ProductRow({ product, rank, unsold }) {
  return (
    <li className="flex items-center gap-3 py-3">
      {rank && (
        <span className="w-5 shrink-0 text-center font-label-md text-label-md text-tea-leaf">
          {rank}
        </span>
      )}
      {product.image && (
        <img
          src={product.image}
          alt=""
          className="h-12 w-12 shrink-0 rounded object-cover"
        />
      )}
      <div className="flex-1">
        <strong className="block font-body-md text-body-md text-on-surface">
          {product.name}
        </strong>
        <span className="font-label-sm text-label-sm text-on-surface-variant">
          {unsold ? `${product.category} · ${product.sku}` : product.sku}
        </span>
      </div>
      <div className="flex flex-col items-end">
        {unsold ? (
          <>
            <span className="font-label-md text-label-md text-on-surface">
              {formatPrice(product.price)}
            </span>
            <em className="font-label-sm text-label-sm not-italic text-on-surface-variant">
              판매 0건
            </em>
          </>
        ) : (
          <>
            <strong className="font-label-md text-label-md text-on-surface">
              {product.quantitySold}개
            </strong>
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              {formatPrice(product.revenue)}
            </span>
          </>
        )}
      </div>
    </li>
  )
}

function AdminSales() {
  const { loading, error, run } = useAsyncAction()
  const [range, setRange] = useState('month')
  const [analytics, setAnalytics] = useState(null)

  useEffect(() => {
    run(async () => {
      const result = await fetchAdminSalesAnalytics(range)
      setAnalytics(result.data)
    }, '매출 분석 데이터를 불러오지 못했습니다.')
  }, [run, range])

  const maxSales = analytics?.timeline?.length
    ? Math.max(...analytics.timeline.map((item) => item.sales), 1)
    : 1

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
          <h1 className="mt-2 font-headline-lg text-headline-lg text-on-surface">매출 분석</h1>
          <p className="mt-1 font-body-md text-body-md text-on-surface-variant">
            일·월·년별 매출 추이와 상품 판매 순위를 확인할 수 있습니다.
          </p>
        </header>

        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6">
          <div className="mb-6 flex gap-2" role="tablist" aria-label="매출 기간">
            {RANGE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={range === tab.id}
                onClick={() => setRange(tab.id)}
                className={`rounded-full px-4 py-2 font-label-sm text-label-sm transition-colors ${
                  range === tab.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {error && <p className="mb-4 font-body-md text-body-md text-error">{error}</p>}

          {loading && !analytics ? (
            <p className="font-body-md text-body-md text-on-surface-variant">
              매출 데이터를 불러오는 중...
            </p>
          ) : analytics ? (
            <>
              <section className="mb-8 grid grid-cols-1 gap-gutter sm:grid-cols-3">
                <article className="rounded-xl border border-outline-variant p-5">
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    총 매출
                  </span>
                  <strong className="mt-1 block font-headline-md text-headline-md text-on-surface">
                    {formatPrice(analytics.summary.totalSales)}
                  </strong>
                  <small className="font-label-sm text-label-sm text-on-surface-variant">
                    {analytics.rangeLabel} 기준 · 결제 완료 주문
                  </small>
                </article>
                <article className="rounded-xl border border-outline-variant p-5">
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    주문 수
                  </span>
                  <strong className="mt-1 block font-headline-md text-headline-md text-on-surface">
                    {analytics.summary.orderCount.toLocaleString('ko-KR')}건
                  </strong>
                  <small className="font-label-sm text-label-sm text-on-surface-variant">
                    해당 기간 결제 완료
                  </small>
                </article>
                <article className="rounded-xl border border-outline-variant p-5">
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    평균 주문액
                  </span>
                  <strong className="mt-1 block font-headline-md text-headline-md text-on-surface">
                    {formatPrice(analytics.summary.averageOrderValue)}
                  </strong>
                  <small className="font-label-sm text-label-sm text-on-surface-variant">
                    주문 1건당 평균
                  </small>
                </article>
              </section>

              <section className="mb-8">
                <h2 className="mb-4 font-headline-md text-headline-md text-on-surface">
                  {analytics.rangeLabel} 매출 추이
                </h2>
                {analytics.timeline.length === 0 ? (
                  <p className="font-body-md text-body-md text-on-surface-variant">
                    해당 기간 매출 데이터가 없습니다.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {analytics.timeline.map((item) => (
                      <div key={item.label} className="flex items-center gap-3">
                        <span className="w-16 shrink-0 font-label-sm text-label-sm text-on-surface-variant">
                          {item.label}
                        </span>
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-container-high">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${Math.max((item.sales / maxSales) * 100, 4)}%` }}
                          />
                        </div>
                        <span className="w-24 shrink-0 text-right font-label-sm text-label-sm text-on-surface">
                          {formatPrice(item.sales)}
                        </span>
                        <span className="w-12 shrink-0 text-right font-label-sm text-label-sm text-on-surface-variant">
                          {item.orders}건
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <div className="grid grid-cols-1 gap-gutter lg:grid-cols-2">
                <section>
                  <h2 className="mb-2 font-headline-md text-headline-md text-on-surface">
                    가장 잘 팔린 상품 TOP 5
                  </h2>
                  {analytics.topProducts.length === 0 ? (
                    <p className="font-body-md text-body-md text-on-surface-variant">
                      판매된 상품이 없습니다.
                    </p>
                  ) : (
                    <ul className="flex flex-col divide-y divide-outline-variant/40">
                      {analytics.topProducts.map((product, index) => (
                        <ProductRow key={product.productId} product={product} rank={index + 1} />
                      ))}
                    </ul>
                  )}
                </section>

                <section>
                  <h2 className="mb-2 font-headline-md text-headline-md text-on-surface">
                    판매 부진 상품
                  </h2>
                  {analytics.slowProducts.length === 0 ? (
                    <p className="font-body-md text-body-md text-on-surface-variant">
                      판매 데이터가 없습니다.
                    </p>
                  ) : (
                    <ul className="flex flex-col divide-y divide-outline-variant/40">
                      {analytics.slowProducts.map((product) => (
                        <ProductRow key={product.productId} product={product} />
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              <section className="mt-8">
                <h2 className="font-headline-md text-headline-md text-on-surface">미판매 상품</h2>
                <p className="mt-1 font-label-sm text-label-sm text-on-surface-variant">
                  선택한 기간 동안 한 번도 판매되지 않은 등록 상품입니다.
                </p>
                {analytics.unsoldProducts.length === 0 ? (
                  <p className="mt-4 font-body-md text-body-md text-on-surface-variant">
                    미판매 상품이 없습니다.
                  </p>
                ) : (
                  <ul className="mt-2 flex flex-col divide-y divide-outline-variant/40">
                    {analytics.unsoldProducts.map((product) => (
                      <ProductRow key={product.productId} product={product} unsold />
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}
        </div>
      </main>
    </div>
  )
}

export default AdminSales
