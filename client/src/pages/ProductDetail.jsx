import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { fetchProductById } from '../api/client'
import { useCart } from '../hooks/useCart'
import { formatPrice, getProductImageUrl } from '../utils/product'

const CARE_ITEMS = [
  { icon: '🔥', label: '직화 금지' },
  { icon: '♨', label: '오븐 사용 가능' },
  { icon: '📡', label: '전자레인지 가능' },
  { icon: '🧽', label: '식기세척기 가능' },
]

const ELEMENT_LABELS = { 목: '목(木)', 화: '화(火)', 토: '토(土)', 금: '금(金)', 수: '수(水)' }

const POLICY_SECTIONS = [
  {
    id: 'shipping',
    title: '배송안내',
    body: '결제 완료 후 2~3영업일 내 출고됩니다. 제주 및 도서산간 지역은 추가 배송비가 발생할 수 있습니다.',
  },
  {
    id: 'return',
    title: '교환 및 반품',
    body: '상품 수령 후 7일 이내 미사용 상태에서 교환·반품이 가능합니다. 단순 변심의 경우 왕복 배송비가 부과됩니다.',
  },
  {
    id: 'as',
    title: 'A/S 안내',
    body: '제품 하자 발생 시 고객센터로 문의해 주시면 확인 후 교환 또는 수리 안내를 드립니다.',
  },
]

function ProductDetailShell({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  )
}

function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { addItem } = useCart()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeImage, setActiveImage] = useState(0)
  const [openSection, setOpenSection] = useState('shipping')
  const [cartMessage, setCartMessage] = useState('')

  useEffect(() => {
    let mounted = true

    fetchProductById(id)
      .then((result) => {
        if (mounted) {
          setProduct(result.data)
          setError('')
        }
      })
      .catch((err) => {
        if (mounted) {
          setProduct(null)
          setError(err.message || '상품을 불러오지 못했습니다.')
        }
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [id])

  if (loading) {
    return (
      <ProductDetailShell>
        <p className="mx-auto max-w-container-max px-margin-mobile py-section-gap font-body-md text-body-md text-on-surface-variant md:px-margin-desktop">
          상품 정보를 불러오는 중...
        </p>
      </ProductDetailShell>
    )
  }

  if (error || !product) {
    return (
      <ProductDetailShell>
        <div className="mx-auto max-w-container-max px-margin-mobile py-section-gap text-center md:px-margin-desktop">
          <p className="font-body-md text-body-md text-error">{error || '상품을 찾을 수 없습니다.'}</p>
          <Link to="/" className="mt-4 inline-block font-label-md text-label-md text-primary">
            홈으로 돌아가기
          </Link>
        </div>
      </ProductDetailShell>
    )
  }

  const imageUrl = getProductImageUrl(product.image)
  const gallery = [imageUrl, imageUrl, imageUrl]

  const toOrderItem = () => ({
    productId: product._id,
    sku: product.sku,
    name: product.name,
    price: Number(product.price),
    image: product.image || '',
    category: product.category || '',
    quantity: 1,
  })

  const handleAddToCart = async () => {
    try {
      await addItem(product, 1)
      setCartMessage('장바구니에 담았습니다.')
      window.setTimeout(() => setCartMessage(''), 2000)
    } catch {
      setCartMessage('장바구니 담기에 실패했습니다.')
      window.setTimeout(() => setCartMessage(''), 2000)
    }
  }

  const handleBuyNow = () => {
    navigate('/checkout', {
      state: {
        items: [toOrderItem()],
      },
    })
  }

  return (
    <ProductDetailShell>
      <div className="mx-auto max-w-container-max px-margin-mobile pt-6 md:px-margin-desktop">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1 font-label-md text-label-md text-on-surface-variant transition-colors hover:text-primary"
        >
          <span className="material-symbols-outlined text-base">arrow_back</span>
          이전으로
        </button>
      </div>

      <section className="mx-auto grid max-w-container-max grid-cols-1 gap-10 px-margin-mobile pb-section-gap pt-6 md:px-margin-desktop lg:grid-cols-2">
        <div>
          <div className="aspect-square overflow-hidden rounded-xl bg-surface-container-high">
            <img
              src={gallery[activeImage]}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="mt-4 flex gap-3">
            {gallery.map((src, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setActiveImage(index)}
                className={`h-20 w-20 overflow-hidden rounded-lg border-2 transition-colors ${
                  activeImage === index ? 'border-primary' : 'border-transparent'
                }`}
              >
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col">
          <div className="flex flex-wrap gap-2">
            <span className="inline-block rounded-full bg-tea-leaf/10 px-3 py-1 font-label-sm text-label-sm text-tea-leaf">
              {product.category}
            </span>
            {product.element && (
              <span className="inline-block rounded-full bg-primary/10 px-3 py-1 font-label-sm text-label-sm text-primary">
                {ELEMENT_LABELS[product.element]}
              </span>
            )}
          </div>
          <h1 className="mt-3 font-headline-lg text-headline-lg text-on-surface">{product.name}</h1>
          <p className="mt-1 font-label-sm text-label-sm text-on-surface-variant">
            SKU {product.sku}
          </p>
          <p className="mt-6 font-headline-md text-headline-md text-on-surface">
            {formatPrice(product.price)}
          </p>

          <div className="mt-8 flex gap-3">
            <button
              type="button"
              onClick={handleBuyNow}
              className="flex-1 rounded bg-primary px-6 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90"
            >
              구매하기
            </button>
            <button
              type="button"
              onClick={handleAddToCart}
              className="flex-1 rounded border border-outline px-6 py-3 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
            >
              장바구니
            </button>
          </div>
          {cartMessage && (
            <p className="mt-3 font-label-sm text-label-sm text-primary">{cartMessage}</p>
          )}

          <p className="mt-8 border-t border-outline-variant/60 pt-8 font-body-md text-body-md text-on-surface-variant">
            {product.description}
          </p>
        </div>
      </section>

      <section className="border-t border-outline-variant/60 bg-surface-container-low">
        <div className="relative mx-auto max-w-container-max overflow-hidden md:rounded-xl">
          <img src={imageUrl} alt={product.name} className="h-72 w-full object-cover md:h-96" />
          <div className="absolute inset-0 flex flex-col items-start justify-center bg-primary/60 px-margin-mobile md:px-margin-desktop">
            <span className="font-label-sm text-label-sm uppercase tracking-[0.2em] text-on-primary/80">
              HANEOL
            </span>
            <h2 className="mt-1 font-headline-lg text-headline-lg text-on-primary">한얼</h2>
            <p className="mt-1 font-body-md text-body-md text-on-primary/90">
              일상에 스며드는 한얼의 온기
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
          <h3 className="font-headline-md text-headline-md text-on-surface">제품 소개</h3>
          <p className="mt-4 max-w-2xl font-body-md text-body-md text-on-surface-variant">
            {product.description}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
        <h2 className="font-headline-md text-headline-md text-on-surface">{product.name} 구성</h2>
        <div className="mt-6 overflow-hidden rounded-xl bg-surface-container-high">
          <img src={imageUrl} alt={product.name} className="h-64 w-full object-cover md:h-80" />
        </div>
        <ul className="mt-4 divide-y divide-outline-variant/60 rounded-xl border border-outline-variant">
          <li className="flex items-center gap-4 p-4">
            <img src={imageUrl} alt={product.name} className="h-14 w-14 rounded object-cover" />
            <span className="flex-1 font-body-md text-body-md text-on-surface">{product.name}</span>
            <strong className="font-label-md text-label-md text-on-surface">1개</strong>
          </li>
        </ul>
      </section>

      <section className="border-t border-outline-variant/60 bg-surface-container-low">
        <div className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
          <h2 className="font-headline-md text-headline-md text-on-surface">브랜드 스토리</h2>
          <p className="mt-4 max-w-2xl font-body-md text-body-md text-on-surface-variant">
            한얼은 오행의 철학을 담아 부적과 세라믹, 인테리어 소품을 짓는 브랜드입니다. 하나하나
            정성스럽게 빚어낸 제품이 공간에 조용한 기운을 더합니다.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {CARE_ITEMS.map((item) => (
              <div
                key={item.label}
                className="flex flex-col items-center gap-2 rounded-lg bg-surface-container-lowest p-4 text-center"
              >
                <span className="text-2xl">{item.icon}</span>
                <small className="font-label-sm text-label-sm text-on-surface-variant">
                  {item.label}
                </small>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
        <h2 className="font-headline-md text-headline-md text-on-surface">상품 정보</h2>
        <dl className="mt-6 divide-y divide-outline-variant/60 rounded-xl border border-outline-variant">
          {[
            ['상품명', product.name],
            ['SKU', product.sku],
            ['카테고리', product.category],
            ['가격', formatPrice(product.price)],
            ['제조국', '대한민국'],
          ].map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 p-4">
              <dt className="font-label-md text-label-md text-on-surface-variant">{label}</dt>
              <dd className="font-body-md text-body-md text-on-surface">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-t border-outline-variant/60">
        <div className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
          {POLICY_SECTIONS.map((section) => (
            <div key={section.id} className="border-b border-outline-variant/60">
              <button
                type="button"
                onClick={() =>
                  setOpenSection((current) => (current === section.id ? '' : section.id))
                }
                className="flex w-full items-center justify-between py-5 text-left font-label-md text-label-md text-on-surface"
              >
                {section.title}
                <span className="text-xl text-on-surface-variant">
                  {openSection === section.id ? '−' : '+'}
                </span>
              </button>
              {openSection === section.id && (
                <p className="pb-5 font-body-md text-body-md text-on-surface-variant">
                  {section.body}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="sticky bottom-0 z-30 flex items-center justify-between gap-4 border-t border-outline-variant bg-surface-container-lowest px-margin-mobile py-4 md:hidden">
        <strong className="font-headline-md text-headline-md text-on-surface">
          {formatPrice(product.price)}
        </strong>
        <button
          type="button"
          onClick={handleBuyNow}
          className="rounded bg-primary px-6 py-3 font-label-md text-label-md text-on-primary"
        >
          구매하기
        </button>
      </div>
    </ProductDetailShell>
  )
}

export default ProductDetail
