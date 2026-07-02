import { Link, Navigate, useLocation } from 'react-router-dom'
import Header from './Header'
import { useAuth } from '../hooks/useAuth'
import { isAdminUser } from '../utils/auth'

function AdminRoute({ children }) {
  const location = useLocation()
  const { initializing, isLoggedIn, user } = useAuth()

  if (initializing) {
    return (
      <div className="flex min-h-screen flex-col bg-surface">
        <Header />
        <main className="flex-1">
          <p className="mx-auto max-w-container-max px-margin-mobile py-section-gap font-body-md text-body-md text-on-surface-variant md:px-margin-desktop">
            권한 확인 중...
          </p>
        </main>
      </div>
    )
  }

  if (!isLoggedIn) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname, adminAccessDenied: true }}
      />
    )
  }

  if (!isAdminUser(user)) {
    return (
      <div className="flex min-h-screen flex-col bg-surface">
        <Header />
        <main className="flex-1">
          <div className="mx-auto flex max-w-container-max flex-col items-center gap-2 px-margin-mobile py-section-gap text-center md:px-margin-desktop">
            <h1 className="font-headline-lg text-headline-lg text-on-surface">
              접근 권한이 없습니다
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              관리자 계정만 어드민 페이지에 접근할 수 있습니다.
            </p>
            <p className="font-label-sm text-label-sm text-on-surface-variant">
              현재 계정({user?.email || user?.name || '로그인 사용자'})은 일반 회원입니다.
            </p>
            <Link
              to="/"
              className="mt-4 rounded bg-primary px-6 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90"
            >
              홈으로 돌아가기
            </Link>
          </div>
        </main>
      </div>
    )
  }

  return children
}

export default AdminRoute
