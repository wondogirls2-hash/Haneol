import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageLayout, PageHeader } from '../components/PageLayout'
import PhoneInput from '../components/PhoneInput'
import { requestPasswordReset, resetPassword } from '../api/client'
import { useForm } from '../hooks/useForm'
import { useAsyncAction } from '../hooks/useAsyncAction'
import { DEFAULT_PHONE_FIELDS, formatPhone } from '../utils/phone'

const FIELD_CLASS =
  'w-full rounded border border-outline-variant bg-surface-container-lowest px-4 py-3 font-body-md text-body-md text-on-surface outline-none focus:border-primary'
const PRIMARY_BTN_CLASS =
  'flex items-center justify-center rounded bg-primary px-4 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60'
const SECONDARY_BTN_CLASS =
  'flex items-center justify-center rounded border border-outline px-4 py-3 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-low'

function FindPassword() {
  const [step, setStep] = useState(1)
  const { values: form, handleChange } = useForm({
    email: '',
    name: '',
    ...DEFAULT_PHONE_FIELDS,
    code: '',
    newPassword: '',
    newPasswordConfirm: '',
  })
  const { loading, error, setError, run } = useAsyncAction()
  const [devCode, setDevCode] = useState('')

  const handleRequestCode = async (e) => {
    e.preventDefault()
    setDevCode('')

    if (!form.email || !form.name || !form.phoneMiddle || !form.phoneLast) {
      setError('이메일, 성명, 휴대전화 번호를 입력해 주세요.')
      return
    }

    await run(async () => {
      const response = await requestPasswordReset({
        email: form.email.trim().toLowerCase(),
        name: form.name.trim(),
        phone: formatPhone(form),
      })

      if (response.devCode) {
        setDevCode(response.devCode)
      }

      setStep(2)
    }, '인증번호 요청에 실패했습니다.')
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()

    if (!form.code || !form.newPassword || !form.newPasswordConfirm) {
      setError('인증번호와 새 비밀번호를 입력해 주세요.')
      return
    }

    if (form.newPassword.length < 6) {
      setError('비밀번호는 6자 이상이어야 합니다.')
      return
    }

    if (form.newPassword !== form.newPasswordConfirm) {
      setError('비밀번호 확인이 일치하지 않습니다.')
      return
    }

    await run(async () => {
      const response = await resetPassword({
        email: form.email.trim().toLowerCase(),
        code: form.code.trim(),
        newPassword: form.newPassword,
      })

      alert(response.message || '비밀번호가 변경되었습니다.')
      window.location.hash = '#/login'
    }, '비밀번호 변경에 실패했습니다.')
  }

  return (
    <PageLayout>
      <PageHeader
        title="비밀번호 찾기"
        breadcrumbs={[
          { label: '홈', to: '/' },
          { label: '로그인', to: '/login' },
          { label: '비밀번호 찾기' },
        ]}
      />

      <div className="mb-8 flex flex-col gap-2 sm:flex-row">
        <div
          className={`flex-1 rounded border py-2.5 text-center font-label-sm text-label-sm ${
            step === 1
              ? 'border-primary bg-primary/5 font-semibold text-primary'
              : 'border-outline-variant text-on-surface-variant'
          }`}
        >
          1. 본인 확인
        </div>
        <div
          className={`flex-1 rounded border py-2.5 text-center font-label-sm text-label-sm ${
            step === 2
              ? 'border-primary bg-primary/5 font-semibold text-primary'
              : 'border-outline-variant text-on-surface-variant'
          }`}
        >
          2. 비밀번호 재설정
        </div>
      </div>

      {step === 1 ? (
        <>
          <p className="mb-6 font-body-md text-body-md text-on-surface-variant">
            가입 정보 확인 후 6자리 인증번호가 발급됩니다. (개발 환경에서는 화면에 표시됩니다)
          </p>
          <form className="flex flex-col gap-3" onSubmit={handleRequestCode}>
            <input
              name="email"
              type="email"
              className={FIELD_CLASS}
              placeholder="이메일(아이디)"
              value={form.email}
              onChange={handleChange}
            />
            <input
              name="name"
              type="text"
              className={FIELD_CLASS}
              placeholder="성명"
              value={form.name}
              onChange={handleChange}
            />

            <PhoneInput values={form} onChange={handleChange} />

            {error && <p className="font-body-md text-body-md text-error">{error}</p>}

            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button type="submit" className={PRIMARY_BTN_CLASS} disabled={loading}>
                {loading ? '요청 중...' : '인증번호 받기'}
              </button>
              <Link to="/login" className={SECONDARY_BTN_CLASS}>
                로그인으로
              </Link>
            </div>
          </form>
        </>
      ) : (
        <>
          <p className="mb-6 font-body-md text-body-md text-on-surface-variant">
            발급된 6자리 인증번호와 새 비밀번호를 입력해 주세요.
          </p>

          {devCode && (
            <div className="mb-4 rounded border border-secondary/30 bg-secondary/10 p-3 font-label-sm text-label-sm text-on-secondary-container">
              개발용 인증번호: <strong>{devCode}</strong> (10분간 유효)
            </div>
          )}

          <form className="flex flex-col gap-3" onSubmit={handleResetPassword}>
            <input
              name="code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              className={FIELD_CLASS}
              placeholder="6자리 인증번호"
              value={form.code}
              onChange={handleChange}
            />
            <input
              name="newPassword"
              type="password"
              className={FIELD_CLASS}
              placeholder="새 비밀번호 (6자 이상)"
              value={form.newPassword}
              onChange={handleChange}
            />
            <input
              name="newPasswordConfirm"
              type="password"
              className={FIELD_CLASS}
              placeholder="새 비밀번호 확인"
              value={form.newPasswordConfirm}
              onChange={handleChange}
            />

            {error && <p className="font-body-md text-body-md text-error">{error}</p>}

            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button type="submit" className={PRIMARY_BTN_CLASS} disabled={loading}>
                {loading ? '변경 중...' : '비밀번호 변경'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep(1)
                  setError('')
                }}
                className={SECONDARY_BTN_CLASS}
              >
                이전 단계
              </button>
            </div>
          </form>
        </>
      )}
    </PageLayout>
  )
}

export default FindPassword
