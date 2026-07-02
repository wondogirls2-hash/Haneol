import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { PageLayout, PageHeader } from '../components/PageLayout'
import InstagramSection from '../components/InstagramSection'
import { useAuth } from '../hooks/useAuth'
import { resolvePostLoginPath } from '../utils/auth'
import { useForm } from '../hooks/useForm'
import { useAsyncAction } from '../hooks/useAsyncAction'
import { loginWithKakaoToken, getNaverLoginUrl } from '../api/client'
import { loginWithKakao } from '../utils/kakaoAuth'

const FIELD_CLASS =
  'w-full rounded border border-outline-variant bg-surface-container-lowest px-4 py-3 font-body-md text-body-md text-on-surface outline-none focus:border-primary'
const PRIMARY_BTN_CLASS =
  'flex items-center justify-center rounded bg-primary px-4 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60'
const SECONDARY_BTN_CLASS =
  'flex items-center justify-center rounded border border-outline px-4 py-3 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-low'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = location.state?.from || '/'
  const checkoutState = location.state?.checkoutState
  const { user, initializing, login, completeSocialLogin } = useAuth()
  const { values: form, handleChange } = useForm({ email: '', password: '' })
  const { loading, error, setError, run } = useAsyncAction()
  const [autoLogin, setAutoLogin] = useState(false)
  const [socialLoading, setSocialLoading] = useState('')

  useEffect(() => {
    if (!initializing && user) {
      navigate(resolvePostLoginPath(redirectTo, user), {
        replace: true,
        state: checkoutState,
      })
    }
  }, [initializing, user, navigate, redirectTo, checkoutState])

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!form.email || !form.password) {
      setError('이메일과 비밀번호를 입력해 주세요.')
      return
    }

    await run(async () => {
      const result = await login({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        autoLogin,
      })
      alert(result.message || '로그인 성공')
      navigate(resolvePostLoginPath(redirectTo, result.data), {
        replace: true,
        state: checkoutState,
      })
    }, '로그인에 실패했습니다.')
  }

  const handleKakaoLogin = async () => {
    setError('')
    setSocialLoading('kakao')

    try {
      const accessToken = await loginWithKakao()
      const result = await loginWithKakaoToken({ accessToken, autoLogin })
      const session = await completeSocialLogin(result, autoLogin)
      alert(result.message || '카카오 로그인 성공')
      navigate(resolvePostLoginPath(redirectTo, session.data), {
        replace: true,
        state: checkoutState,
      })
    } catch (err) {
      setError(err.message || '카카오 로그인에 실패했습니다.')
    } finally {
      setSocialLoading('')
    }
  }

  const handleNaverLogin = async () => {
    setError('')
    setSocialLoading('naver')

    try {
      const result = await getNaverLoginUrl(autoLogin)
      window.location.href = result.url
    } catch (err) {
      setError(err.message || '네이버 로그인에 실패했습니다.')
      setSocialLoading('')
    }
  }

  if (initializing) {
    return (
      <PageLayout>
        <p className="font-body-md text-body-md text-on-surface-variant">로그인 상태 확인 중...</p>
      </PageLayout>
    )
  }

  return (
    <PageLayout>
      <PageHeader
        title="로그인"
        spacious
        breadcrumbs={[
          { label: '홈', to: '/' },
          { label: '로그인' },
        ]}
      />

      <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
        <input
          id="email"
          name="email"
          type="email"
          className={FIELD_CLASS}
          placeholder="이메일"
          value={form.email}
          onChange={handleChange}
          autoComplete="email"
        />
        <input
          id="password"
          name="password"
          type="password"
          className={FIELD_CLASS}
          placeholder="비밀번호"
          value={form.password}
          onChange={handleChange}
          autoComplete="current-password"
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="inline-flex items-center gap-1.5 whitespace-nowrap font-label-sm text-label-sm text-on-surface-variant">
            <input
              type="checkbox"
              checked={autoLogin}
              onChange={(e) => setAutoLogin(e.target.checked)}
            />
            <span aria-hidden="true">🔒</span>
            자동 로그인
          </label>
          <div className="flex items-center gap-2 font-label-sm text-label-sm text-on-surface-variant">
            <Link to="/find-id" className="hover:text-primary">
              아이디 찾기
            </Link>
            <span>|</span>
            <Link to="/find-password" className="hover:text-primary">
              비밀번호 찾기
            </Link>
          </div>
        </div>

        {error && <p className="font-body-md text-body-md text-error">{error}</p>}

        <div className="mt-2 grid grid-cols-2 gap-3">
          <button type="submit" className={PRIMARY_BTN_CLASS} disabled={loading}>
            {loading ? '로그인 중...' : '로그인'}
          </button>
          <Link to="/signup" className={SECONDARY_BTN_CLASS}>
            회원가입
          </Link>
        </div>
      </form>

      <div className="mt-6 mb-12 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={handleNaverLogin}
          disabled={!!socialLoading}
          className="rounded bg-[#03c75a] px-4 py-3 font-label-md text-label-md font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {socialLoading === 'naver' ? '연결 중...' : 'N 네이버 로그인'}
        </button>
        <button
          type="button"
          onClick={handleKakaoLogin}
          disabled={!!socialLoading}
          className="rounded bg-[#fee500] px-4 py-3 font-label-md text-label-md font-semibold text-[#3c1e1e] transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {socialLoading === 'kakao' ? '연결 중...' : '카카오로 시작하기'}
        </button>
      </div>

      <InstagramSection />
    </PageLayout>
  )
}

export default Login
