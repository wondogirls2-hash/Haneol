import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'

const NAV_ITEMS = [
  { label: '소개', sectionId: 'brand' },
  { label: '상점', sectionId: 'shop' },
  { label: '사주 분석', sectionId: 'saju' },
  { label: '고객센터', sectionId: 'support' },
]

/** 현재 페이지에 해당 섹션이 있으면 스크롤, 없으면 홈으로 이동 후 스크롤 */
function scrollToSection(sectionId, navigate) {
  const el = document.getElementById(sectionId)
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }
  navigate('/', { state: { scrollTo: sectionId } })
}

function Header() {
  const { user, isLoggedIn, isAdmin, logout } = useAuth()
  const { totalCount } = useCart()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [prevIsLoggedIn, setPrevIsLoggedIn] = useState(isLoggedIn)

  // 로그인 상태가 바뀌면 열려 있던 메뉴를 렌더링 중에 즉시 닫는다 (별도 effect 없이 처리)
  if (isLoggedIn !== prevIsLoggedIn) {
    setPrevIsLoggedIn(isLoggedIn)
    setMenuOpen(false)
    setMobileNavOpen(false)
  }

  const handleNavClick = (sectionId) => {
    setMobileNavOpen(false)
    scrollToSection(sectionId, navigate)
  }

  return (
    <header className="sticky top-0 z-50 border-b border-outline-variant/60 bg-hanji-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-container-max items-center justify-between px-margin-mobile md:h-20 md:px-margin-desktop">
        <Link to="/" className="flex items-baseline gap-2 shrink-0">
          <span className="font-headline-md text-headline-md text-primary">한얼</span>
          <span className="hidden font-label-sm text-label-sm uppercase tracking-[0.2em] text-tea-leaf sm:inline">
            HANEOL
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.sectionId}
              type="button"
              onClick={() => handleNavClick(item.sectionId)}
              className="font-label-md text-label-md text-on-surface-variant transition-colors hover:text-primary"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 md:gap-4">
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="flex h-10 w-10 items-center justify-center rounded text-on-surface transition-colors hover:bg-surface-container-low"
              title={isLoggedIn ? `${user?.name || ''}님` : '로그인'}
              aria-label="계정 메뉴"
            >
              <span className="material-symbols-outlined">person</span>
            </button>

            {menuOpen && (
              <>
                <button
                  type="button"
                  className="fixed inset-0 z-40 cursor-default"
                  aria-label="메뉴 닫기"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 z-50 mt-2 w-52 rounded-lg border border-outline-variant bg-surface-container-lowest py-2 shadow-lg">
                  {isLoggedIn ? (
                    <>
                      <p className="border-b border-outline-variant/60 px-4 py-2 font-label-sm text-label-sm text-on-surface-variant">
                        {user?.name}님
                      </p>
                      <Link
                        to="/orders"
                        className="block px-4 py-2 font-body-md text-body-md text-on-surface hover:bg-surface-container-low"
                        onClick={() => setMenuOpen(false)}
                      >
                        주문내역
                      </Link>
                      {isAdmin && (
                        <Link
                          to="/admin"
                          className="block px-4 py-2 font-body-md text-body-md text-on-surface hover:bg-surface-container-low"
                          onClick={() => setMenuOpen(false)}
                        >
                          어드민
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false)
                          logout()
                        }}
                        className="block w-full px-4 py-2 text-left font-body-md text-body-md text-error hover:bg-surface-container-low"
                      >
                        로그아웃
                      </button>
                    </>
                  ) : (
                    <>
                      <Link
                        to="/login"
                        className="block px-4 py-2 font-body-md text-body-md text-on-surface hover:bg-surface-container-low"
                        onClick={() => setMenuOpen(false)}
                      >
                        로그인
                      </Link>
                      <Link
                        to="/signup"
                        className="block px-4 py-2 font-body-md text-body-md text-on-surface hover:bg-surface-container-low"
                        onClick={() => setMenuOpen(false)}
                      >
                        회원가입
                      </Link>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          <Link
            to="/cart"
            className="relative flex h-10 w-10 items-center justify-center rounded text-on-surface transition-colors hover:bg-surface-container-low"
            title="장바구니"
          >
            <span className="material-symbols-outlined">shopping_cart</span>
            {totalCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 font-label-sm text-[11px] font-semibold leading-none text-on-primary">
                {totalCount}
              </span>
            )}
          </Link>

          {!isLoggedIn && (
            <Link
              to="/signup"
              className="hidden shrink-0 items-center rounded border border-primary bg-hanji-white px-4 py-2 font-label-sm text-label-sm text-primary transition-colors hover:bg-primary hover:text-on-primary sm:inline-flex"
            >
              회원가입
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileNavOpen((open) => !open)}
            className="flex h-10 w-10 items-center justify-center rounded text-on-surface transition-colors hover:bg-surface-container-low md:hidden"
            aria-label="메뉴 열기"
          >
            <span className="material-symbols-outlined">{mobileNavOpen ? 'close' : 'menu'}</span>
          </button>
        </div>
      </div>

      {mobileNavOpen && (
        <nav className="flex flex-col gap-1 border-t border-outline-variant/60 bg-hanji-white px-margin-mobile py-3 md:hidden">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.sectionId}
              type="button"
              onClick={() => handleNavClick(item.sectionId)}
              className="rounded px-2 py-2 text-left font-label-md text-label-md text-on-surface-variant hover:bg-surface-container-low hover:text-primary"
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  )
}

export default Header
