import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { PageLayout } from '../components/PageLayout'
import { useAuth } from '../hooks/useAuth'

function SocialCallback() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { completeSocialLogin } = useAuth()
  const [asyncError, setAsyncError] = useState('')

  const error = searchParams.get('error')
  const token = searchParams.get('token')
  const autoLogin = searchParams.get('autoLogin') === 'true'
  const successMessage = searchParams.get('message')

  useEffect(() => {
    if (error || !token) {
      return
    }

    const finishLogin = async () => {
      try {
        await completeSocialLogin({ token }, autoLogin)
        alert(decodeURIComponent(successMessage || '소셜 로그인 성공'))
        navigate('/', { replace: true })
      } catch (err) {
        setAsyncError(err.message || '소셜 로그인에 실패했습니다.')
      }
    }

    finishLogin()
  }, [autoLogin, completeSocialLogin, error, navigate, successMessage, token])

  const message = asyncError
    || (error ? decodeURIComponent(error) : '')
    || (token ? '소셜 로그인 처리 중...' : '로그인 정보를 확인할 수 없습니다.')

  return (
    <PageLayout center>
      <p className="font-body-md text-body-md text-on-surface">{message}</p>
      {(error || !token || asyncError) && (
        <Link to="/login" className="mt-4 inline-block font-label-md text-label-md text-primary">
          로그인 페이지로 돌아가기
        </Link>
      )}
    </PageLayout>
  )
}

export default SocialCallback
