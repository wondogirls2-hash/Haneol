import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { fetchAllProducts, requestSajuAnalysis } from '../api/client'
import { formatPrice, getProductImageUrl } from '../utils/product'
import heroCollectionImage from '../assets/images/hero-collection.png'
import heroCraftImage from '../assets/images/hero-craft.png'

const HERO_SLIDES = [
  {
    tag: '한얼 컬렉션',
    subtitle: '오행의 균형, 일상의 여백',
    title: '마음을 지키는 오브제, 한얼',
    image: heroCollectionImage,
  },
  {
    tag: '장인의 손길',
    subtitle: '전통이 담긴 손끝의 온기',
    title: '부적과 세라믹으로 짓는 공간',
    image: heroCraftImage,
  },
]

const PHILOSOPHY_ITEMS = [
  {
    icon: 'spa',
    title: '오행의 균형',
    desc: '다섯 기운의 조화를 담아 오브제를 짓습니다.',
  },
  {
    icon: 'handyman',
    title: '장인의 손길',
    desc: '정성이 공간 곳곳에 스며듭니다.',
  },
  {
    icon: 'self_improvement',
    title: '조용한 미감',
    desc: '절제된 아름다움을 추구합니다.',
  },
]

const ELEMENT_LABELS = { 목: '목(木)', 화: '화(火)', 토: '토(土)', 금: '금(金)', 수: '수(水)' }
const PRODUCTS_PER_PAGE = 8
const CURRENT_YEAR = new Date().getFullYear()

const SAJU_INITIAL_FORM = { name: '', birthYear: '', birthMonth: '', birthDay: '' }

function ElementBar({ element, count, maxCount, highlight }) {
  const width = maxCount > 0 ? Math.round((count / maxCount) * 100) : 0

  return (
    <div className="flex items-center gap-3">
      <span className="w-14 shrink-0 font-label-md text-label-md text-on-surface-variant">
        {ELEMENT_LABELS[element]}
      </span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-container-high">
        <div
          className={`h-full rounded-full transition-all ${highlight ? 'bg-primary' : 'bg-tea-leaf/60'}`}
          style={{ width: `${Math.max(width, count > 0 ? 8 : 0)}%` }}
        />
      </div>
      <span className="w-4 shrink-0 text-right font-label-sm text-label-sm text-on-surface-variant">
        {count}
      </span>
    </div>
  )
}

function Home() {
  const location = useLocation()
  const [slideIndex, setSlideIndex] = useState(0)
  const [products, setProducts] = useState([])
  const [visibleCount, setVisibleCount] = useState(PRODUCTS_PER_PAGE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [sajuForm, setSajuForm] = useState(SAJU_INITIAL_FORM)
  const [sajuLoading, setSajuLoading] = useState(false)
  const [sajuError, setSajuError] = useState('')
  const [sajuResult, setSajuResult] = useState(null)

  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [newsletterDone, setNewsletterDone] = useState(false)

  const slide = HERO_SLIDES[slideIndex]

  useEffect(() => {
    let mounted = true

    fetchAllProducts()
      .then((result) => {
        if (!mounted) return
        const list = result.data?.products || []
        setProducts(list)
        setVisibleCount(PRODUCTS_PER_PAGE)
        setError('')
      })
      .catch((err) => {
        if (!mounted) return
        setProducts([])
        setError(err.message || '상품을 불러오지 못했습니다.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    const targetId = location.state?.scrollTo
    if (!targetId) return

    const el = document.getElementById(targetId)
    if (el) {
      requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    }
  }, [location.state])

  const visibleProducts = useMemo(
    () => products.slice(0, visibleCount),
    [products, visibleCount]
  )

  const totalPages = Math.max(1, Math.ceil(products.length / PRODUCTS_PER_PAGE))
  const currentPage = Math.min(
    totalPages,
    Math.max(1, Math.ceil(visibleCount / PRODUCTS_PER_PAGE))
  )
  const hasMore = visibleCount < products.length

  const prevSlide = () => {
    setSlideIndex((index) => (index === 0 ? HERO_SLIDES.length - 1 : index - 1))
  }

  const nextSlide = () => {
    setSlideIndex((index) => (index === HERO_SLIDES.length - 1 ? 0 : index + 1))
  }

  const showMore = () => {
    setVisibleCount((count) => Math.min(count + PRODUCTS_PER_PAGE, products.length))
  }

  const handleSajuChange = (e) => {
    const { name, value } = e.target
    setSajuForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSajuSubmit = async (e) => {
    e.preventDefault()
    setSajuError('')

    if (!sajuForm.birthYear || !sajuForm.birthMonth || !sajuForm.birthDay) {
      setSajuError('태어난 년/월/일을 모두 입력해 주세요')
      return
    }

    setSajuLoading(true)
    setSajuResult(null)

    try {
      const result = await requestSajuAnalysis({
        name: sajuForm.name,
        birthYear: Number(sajuForm.birthYear),
        birthMonth: Number(sajuForm.birthMonth),
        birthDay: Number(sajuForm.birthDay),
      })
      setSajuResult(result.data)
    } catch (err) {
      setSajuError(err.message || '사주 분석 중 오류가 발생했습니다')
    } finally {
      setSajuLoading(false)
    }
  }

  const handleNewsletterSubmit = (e) => {
    e.preventDefault()
    if (!newsletterEmail.trim()) return
    setNewsletterDone(true)
  }

  const maxElementCount = sajuResult
    ? Math.max(1, ...Object.values(sajuResult.elementCounts))
    : 1

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Header />

      <main className="flex-1">
        <section id="brand">
          <div className="relative h-[560px] overflow-hidden md:h-[640px]">
            <img src={slide.image} alt={slide.title} className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-white/75 via-white/30 to-white/10" />
            <div className="absolute inset-0 bg-gradient-to-t from-white/55 via-white/15 to-transparent" />

            <div className="absolute inset-0 flex flex-col items-start justify-center px-margin-mobile md:px-margin-desktop">
              <span className="rounded-full bg-cheong-giwa/10 px-4 py-1 font-label-sm text-label-sm uppercase tracking-[0.15em] text-cheong-giwa">
                {slide.tag}
              </span>
              <p className="mt-4 font-body-lg text-body-lg text-cheong-giwa/90">{slide.subtitle}</p>
              <h1 className="mt-2 max-w-2xl whitespace-nowrap font-headline-xl-mobile text-headline-xl-mobile text-cheong-giwa md:font-headline-xl md:text-headline-xl">
                {slide.title}
              </h1>
            </div>

            <button
              type="button"
              onClick={prevSlide}
              aria-label="이전 슬라이드"
              className="absolute left-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-on-primary/20 text-on-primary transition-colors hover:bg-on-primary/30 md:left-8"
            >
              <span className="material-symbols-outlined">chevron_left</span>
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label="다음 슬라이드"
              className="absolute right-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-on-primary/20 text-on-primary transition-colors hover:bg-on-primary/30 md:right-8"
            >
              <span className="material-symbols-outlined">chevron_right</span>
            </button>

            <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-2">
              {HERO_SLIDES.map((_, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setSlideIndex(index)}
                  aria-label={`슬라이드 ${index + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    index === slideIndex ? 'w-6 bg-on-primary' : 'w-2 bg-on-primary/40'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="mx-auto hidden max-w-container-max px-margin-mobile py-section-gap sm:block md:px-margin-desktop">
            <div className="grid grid-cols-1 gap-10 sm:grid-cols-3">
              {PHILOSOPHY_ITEMS.map((item) => (
                <div key={item.title} className="flex flex-col items-start gap-3">
                  <span className="material-symbols-outlined text-3xl text-primary">
                    {item.icon}
                  </span>
                  <h3 className="font-headline-md text-headline-md text-on-surface">
                    {item.title}
                  </h3>
                  <p className="font-body-md text-body-md text-on-surface-variant">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="shop" className="border-t border-outline-variant/60 bg-surface-container-low">
          <div className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
            <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="font-label-sm text-label-sm uppercase tracking-[0.15em] text-tea-leaf">
                  Shop
                </p>
                <h2 className="mt-2 font-headline-lg text-headline-lg text-on-surface">
                  한얼이 자랑하는 제품
                </h2>
              </div>
              {products.length > 0 && (
                <p className="font-label-md text-label-md text-on-surface-variant">
                  총 {products.length}개 상품
                </p>
              )}
            </div>

            {loading && (
              <p className="mt-10 font-body-md text-body-md text-on-surface-variant">
                상품을 불러오는 중...
              </p>
            )}
            {error && <p className="mt-10 font-body-md text-body-md text-error">{error}</p>}
            {!loading && !error && products.length === 0 && (
              <p className="mt-10 font-body-md text-body-md text-on-surface-variant">
                등록된 상품이 없습니다.
              </p>
            )}

            {!loading && visibleProducts.length > 0 && (
              <div className="mt-10 grid grid-cols-1 gap-gutter sm:grid-cols-2 lg:grid-cols-4">
                {visibleProducts.map((product) => (
                  <Link
                    key={product._id}
                    to={`/product/${product._id}`}
                    className="group flex flex-row overflow-hidden rounded-lg bg-surface-container-lowest transition-shadow hover:shadow-lg sm:flex-col"
                  >
                    <div className="aspect-square w-28 shrink-0 overflow-hidden bg-surface-container-high sm:w-full">
                      <img
                        src={getProductImageUrl(product.image)}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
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
                      <h3 className="font-body-lg text-body-lg text-on-surface">{product.name}</h3>
                      <p className="mt-auto font-label-md text-label-md text-on-surface">
                        {formatPrice(product.price)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {!loading && products.length > 0 && hasMore && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  onClick={showMore}
                  className="rounded border border-outline px-8 py-3 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-lowest"
                >
                  더보기 ({currentPage}/{totalPages})
                </button>
              </div>
            )}
          </div>
        </section>

        <section id="saju" className="border-t border-outline-variant/60">
          <div className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
            <div className="text-center">
              <p className="font-label-sm text-label-sm uppercase tracking-[0.15em] text-tea-leaf">
                Saju Analysis
              </p>
              <h2 className="mt-2 whitespace-nowrap font-headline-lg text-headline-lg text-on-surface">
                사주 분석 &amp;
                <br className="sm:hidden" /> 오행 큐레이션
              </h2>
              <p className="mx-auto mt-3 max-w-xl whitespace-nowrap font-body-md text-body-md text-on-surface-variant">
                생년월일을 입력하면 부족한 오행을 찾아드립니다.
                <br />
                결과에 맞는 한얼의 제품도 함께 추천해드립니다.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-2">
              <form
                onSubmit={handleSajuSubmit}
                className="flex flex-col gap-4 rounded-xl bg-surface-container-low p-6 md:p-8"
              >
                <label className="flex flex-col gap-1">
                  <span className="font-label-md text-label-md text-on-surface-variant">이름 (선택)</span>
                  <input
                    type="text"
                    name="name"
                    value={sajuForm.name}
                    onChange={handleSajuChange}
                    placeholder="이름을 입력하세요"
                    className="rounded border border-outline-variant bg-surface-container-lowest px-4 py-3 font-body-md text-body-md text-on-surface outline-none focus:border-primary"
                  />
                </label>

                <div className="grid grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label-md text-label-md text-on-surface-variant">년</span>
                    <input
                      type="number"
                      name="birthYear"
                      value={sajuForm.birthYear}
                      onChange={handleSajuChange}
                      placeholder="1990"
                      min="1900"
                      max={CURRENT_YEAR}
                      required
                      className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-3 font-body-md text-body-md text-on-surface outline-none focus:border-primary"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label-md text-label-md text-on-surface-variant">월</span>
                    <input
                      type="number"
                      name="birthMonth"
                      value={sajuForm.birthMonth}
                      onChange={handleSajuChange}
                      placeholder="5"
                      min="1"
                      max="12"
                      required
                      className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-3 font-body-md text-body-md text-on-surface outline-none focus:border-primary"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label-md text-label-md text-on-surface-variant">일</span>
                    <input
                      type="number"
                      name="birthDay"
                      value={sajuForm.birthDay}
                      onChange={handleSajuChange}
                      placeholder="15"
                      min="1"
                      max="31"
                      required
                      className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-3 font-body-md text-body-md text-on-surface outline-none focus:border-primary"
                    />
                  </label>
                </div>

                {sajuError && <p className="font-body-md text-body-md text-error">{sajuError}</p>}

                <button
                  type="submit"
                  disabled={sajuLoading}
                  className="mt-2 rounded bg-primary px-6 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {sajuLoading ? '분석 중...' : '사주 분석하기'}
                </button>

                <p className="whitespace-nowrap font-label-sm text-label-sm text-on-surface-variant">
                  * 간단화된 참고용 분석입니다.
                </p>
              </form>

              <div className="rounded-xl border border-outline-variant p-6 md:p-8">
                {!sajuResult && (
                  <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-on-surface-variant">
                    <span className="material-symbols-outlined text-4xl">auto_awesome</span>
                    <p className="font-body-md text-body-md">
                      생년월일을 입력하고 분석을 시작해 보세요.
                    </p>
                  </div>
                )}

                {sajuResult && (
                  <div className="flex flex-col gap-6">
                    <div>
                      <p className="font-label-sm text-label-sm text-tea-leaf">
                        {sajuResult.name ? `${sajuResult.name}님의 사주` : '나의 사주'}
                      </p>
                      <p className="mt-1 font-headline-md text-headline-md text-on-surface">
                        연주 {sajuResult.yearPillar} · 일주 {sajuResult.dayPillar}
                      </p>
                    </div>

                    <div className="flex flex-col gap-3">
                      {sajuResult.elementOrder.map((element) => (
                        <ElementBar
                          key={element}
                          element={element}
                          count={sajuResult.elementCounts[element]}
                          maxCount={maxElementCount}
                          highlight={element === sajuResult.deficientElement}
                        />
                      ))}
                    </div>

                    <p className="font-body-md text-body-md text-on-surface">
                      {sajuResult.description}
                    </p>

                    {sajuResult.recommendedProducts?.length > 0 && (
                      <div>
                        <p className="font-label-md text-label-md text-on-surface-variant">
                          추천 상품
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {sajuResult.recommendedProducts.map((product) => (
                            <Link
                              key={product._id}
                              to={`/product/${product._id}`}
                              className="flex flex-col gap-1 rounded-lg bg-surface-container-low p-2 transition-shadow hover:shadow-md"
                            >
                              <div className="aspect-square overflow-hidden rounded bg-surface-container-high">
                                <img
                                  src={getProductImageUrl(product.image)}
                                  alt={product.name}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              </div>
                              <span className="font-label-sm text-label-sm text-on-surface">
                                {product.name}
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}

                    <p className="font-label-sm text-label-sm text-on-surface-variant">
                      {sajuResult.disclaimer}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-primary">
          <div className="mx-auto max-w-container-max px-margin-mobile py-16 md:px-margin-desktop">
            <div className="flex flex-col items-center gap-6 text-center">
              <h2 className="font-headline-md text-headline-md text-on-primary">
                한얼의 소식을 가장 먼저 받아보세요
              </h2>
              <p className="font-body-md text-body-md text-on-primary/80">
                새로운 오브제와 사주 큐레이션 소식을 뉴스레터로 보내드립니다.
              </p>

              {newsletterDone ? (
                <p className="font-label-md text-label-md text-on-primary">
                  구독해 주셔서 감사합니다. 곧 좋은 소식을 전해드릴게요.
                </p>
              ) : (
                <form
                  onSubmit={handleNewsletterSubmit}
                  className="flex w-full max-w-md flex-col gap-3 sm:flex-row"
                >
                  <input
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="이메일 주소를 입력하세요"
                    required
                    className="flex-1 rounded bg-on-primary px-4 py-3 font-body-md text-body-md text-on-surface outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded border border-on-primary px-6 py-3 font-label-md text-label-md text-on-primary transition-colors hover:bg-on-primary hover:text-primary"
                  >
                    구독하기
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default Home
