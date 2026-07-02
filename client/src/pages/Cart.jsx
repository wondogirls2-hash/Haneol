import { Link } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import { formatPrice, getProductImageUrl } from '../utils/product'

function Cart() {
  const { isLoggedIn } = useAuth()
  const { items, totalCount, totalPrice, loading, error, updateQuantity, removeItem } =
    useCart()

  const handleQuantityChange = async (productId, quantity) => {
    try {
      await updateQuantity(productId, quantity)
    } catch {
      window.alert('수량 변경에 실패했습니다.')
    }
  }

  const handleRemove = async (productId) => {
    try {
      await removeItem(productId)
    } catch {
      window.alert('상품 삭제에 실패했습니다.')
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
          <div className="flex items-center gap-4">
            <h1 className="font-headline-lg text-headline-lg text-on-surface">장바구니</h1>
            {isLoggedIn && (
              <span className="rounded-full bg-tea-leaf/10 px-3 py-1 font-label-sm text-label-sm text-tea-leaf">
                계정 장바구니
              </span>
            )}
          </div>

          {loading && (
            <p className="mt-10 font-body-md text-body-md text-on-surface-variant">
              장바구니를 불러오는 중...
            </p>
          )}
          {error && <p className="mt-10 font-body-md text-body-md text-error">{error}</p>}

          {!loading && items.length === 0 ? (
            <div className="mt-10 flex flex-col items-center gap-3 rounded-xl border border-outline-variant py-16 text-center">
              <p className="font-body-md text-body-md text-on-surface-variant">
                장바구니에 담긴 상품이 없습니다.
              </p>
              {!isLoggedIn && (
                <p className="font-label-sm text-label-sm text-on-surface-variant">
                  로그인하면 장바구니가 계정에 저장됩니다.
                </p>
              )}
              <Link
                to="/"
                className="mt-2 rounded bg-primary px-6 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90"
              >
                쇼핑 계속하기
              </Link>
            </div>
          ) : (
            !loading && (
              <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_320px]">
                <ul className="flex flex-col divide-y divide-outline-variant/60">
                  {items.map((item) => (
                    <li key={item.productId} className="flex gap-4 py-6">
                      <Link
                        to={`/product/${item.productId}`}
                        className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-surface-container-high"
                      >
                        <img
                          src={getProductImageUrl(item.image)}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      </Link>

                      <div className="flex flex-1 flex-col gap-1">
                        <span className="font-label-sm text-label-sm text-tea-leaf">
                          {item.category}
                        </span>
                        <Link
                          to={`/product/${item.productId}`}
                          className="font-body-lg text-body-lg text-on-surface hover:text-primary"
                        >
                          {item.name}
                        </Link>
                        <p className="font-label-sm text-label-sm text-on-surface-variant">
                          SKU {item.sku}
                        </p>
                        <p className="font-label-md text-label-md text-on-surface">
                          {formatPrice(item.price)}
                        </p>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center gap-3 rounded border border-outline-variant px-2 py-1">
                            <button
                              type="button"
                              onClick={() =>
                                handleQuantityChange(item.productId, item.quantity - 1)
                              }
                              aria-label="수량 감소"
                              className="flex h-6 w-6 items-center justify-center text-on-surface-variant hover:text-primary"
                            >
                              −
                            </button>
                            <span className="w-6 text-center font-label-md text-label-md text-on-surface">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleQuantityChange(item.productId, item.quantity + 1)
                              }
                              aria-label="수량 증가"
                              className="flex h-6 w-6 items-center justify-center text-on-surface-variant hover:text-primary"
                            >
                              +
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemove(item.productId)}
                            className="font-label-sm text-label-sm text-on-surface-variant hover:text-error"
                          >
                            삭제
                          </button>
                        </div>
                      </div>

                      <strong className="shrink-0 font-label-md text-label-md text-on-surface">
                        {formatPrice(item.price * item.quantity)}
                      </strong>
                    </li>
                  ))}
                </ul>

                <aside className="h-fit rounded-xl border border-outline-variant p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-body-md text-body-md text-on-surface-variant">
                      총 {totalCount}개 상품
                    </span>
                    <strong className="font-headline-md text-headline-md text-on-surface">
                      {formatPrice(totalPrice)}
                    </strong>
                  </div>
                  <Link
                    to="/checkout"
                    className="mt-6 block rounded bg-primary px-6 py-3 text-center font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90"
                  >
                    주문하기
                  </Link>
                  {isLoggedIn && (
                    <Link
                      to="/orders"
                      className="mt-3 block text-center font-label-md text-label-md text-on-surface-variant hover:text-primary"
                    >
                      주문 내역 보기
                    </Link>
                  )}
                </aside>
              </div>
            )
          )}
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default Cart
