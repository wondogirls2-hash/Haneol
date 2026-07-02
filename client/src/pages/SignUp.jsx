import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageLayout, PageHeader } from '../components/PageLayout'
import PhoneInput from '../components/PhoneInput'
import { registerUser } from '../api/client'
import { useForm } from '../hooks/useForm'
import { useAsyncAction } from '../hooks/useAsyncAction'
import { openKakaoPostcode } from '../utils/kakaoPostcode'
import { DEFAULT_PHONE_FIELDS, formatPhone, isValidPhone } from '../utils/phone'

const FIELD_CLASS =
  'w-full max-w-md rounded border border-outline-variant bg-surface-container-lowest px-4 py-3 font-body-md text-body-md text-on-surface outline-none focus:border-primary'
const ROW_CLASS =
  'flex flex-col gap-2 border-b border-outline-variant/40 py-4 md:flex-row md:items-start'
const ROW_LABEL_CLASS = 'w-40 shrink-0 font-label-md text-label-md text-on-surface-variant md:pt-3'

function SignUp() {
  const navigate = useNavigate()
  const detailAddressRef = useRef(null)
  const { values: form, handleChange, setValues: setForm } = useForm({
    email: '',
    password: '',
    passwordConfirm: '',
    name: '',
    zipCode: '',
    baseAddress: '',
    detailAddress: '',
    ...DEFAULT_PHONE_FIELDS,
  })
  const { values: agreements, handleChange: handleAgreementChange } = useForm({
    terms: false,
    privacy: false,
  })
  const { loading, error, setError, run } = useAsyncAction()

  const handleSearchPostcode = () => {
    setError('')

    try {
      openKakaoPostcode(({ zipCode, baseAddress }) => {
        setForm((prev) => ({
          ...prev,
          zipCode,
          baseAddress,
        }))
        detailAddressRef.current?.focus()
      })
    } catch (err) {
      setError(err.message)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!form.email || !form.password || !form.name || !form.baseAddress) {
      setError('필수 항목을 모두 입력해 주세요.')
      return
    }

    if (!form.phoneMiddle || !form.phoneLast) {
      setError('전화번호를 입력해 주세요.')
      return
    }

    if (!isValidPhone(form)) {
      setError('올바른 전화번호를 입력해 주세요.')
      return
    }

    if (form.password.length < 6) {
      setError('비밀번호는 6자 이상이어야 합니다.')
      return
    }

    if (form.password !== form.passwordConfirm) {
      setError('비밀번호가 일치하지 않습니다.')
      return
    }

    if (!agreements.terms || !agreements.privacy) {
      setError('필수 약관에 동의해 주세요.')
      return
    }

    const address = [form.zipCode, form.baseAddress, form.detailAddress]
      .filter(Boolean)
      .join(' ')

    await run(async () => {
      const result = await registerUser({
        email: form.email.trim().toLowerCase(),
        name: form.name.trim(),
        password: form.password,
        address: address.trim(),
        phone: formatPhone(form),
      })
      alert(result.message || '회원가입 성공')
      navigate('/')
    }, '회원가입에 실패했습니다.')
  }

  return (
    <PageLayout width="wide">
      <PageHeader
        title="회원가입"
        bordered
        breadcrumbs={[
          { label: '홈', to: '/' },
          { label: '회원가입' },
        ]}
      />

      <form onSubmit={handleSubmit}>
        <section className="mb-10">
          <h2 className="mb-4 border-b border-outline-variant/60 pb-3 font-headline-md text-headline-md text-on-surface">
            회원구분
          </h2>
          <div className={ROW_CLASS}>
            <label className={ROW_LABEL_CLASS}>회원구분</label>
            <div className="flex-1">
              <label className="inline-flex items-center gap-2 font-body-md text-body-md text-on-surface">
                <input type="radio" name="memberType" defaultChecked />
                개인회원
              </label>
            </div>
          </div>
        </section>

        <section className="mb-10">
          <h2 className="mb-4 border-b border-outline-variant/60 pb-3 font-headline-md text-headline-md text-on-surface">
            기본정보{' '}
            <span className="font-label-sm text-label-sm font-normal text-error">
              * 필수입력사항
            </span>
          </h2>

          <div className={ROW_CLASS}>
            <label className={ROW_LABEL_CLASS} htmlFor="email">
              이메일(ID) <span className="text-error">*</span>
            </label>
            <div className="flex-1">
              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                className={FIELD_CLASS}
              />
            </div>
          </div>

          <div className={ROW_CLASS}>
            <label className={ROW_LABEL_CLASS} htmlFor="password">
              비밀번호 <span className="text-error">*</span>
            </label>
            <div className="flex-1">
              <input
                id="password"
                name="password"
                type="password"
                value={form.password}
                onChange={handleChange}
                className={FIELD_CLASS}
              />
              <p className="mt-1 font-label-sm text-label-sm text-on-surface-variant">
                (6자 이상 입력)
              </p>
            </div>
          </div>

          <div className={ROW_CLASS}>
            <label className={ROW_LABEL_CLASS} htmlFor="passwordConfirm">
              비밀번호 확인 <span className="text-error">*</span>
            </label>
            <div className="flex-1">
              <input
                id="passwordConfirm"
                name="passwordConfirm"
                type="password"
                value={form.passwordConfirm}
                onChange={handleChange}
                className={FIELD_CLASS}
              />
            </div>
          </div>

          <div className={ROW_CLASS}>
            <label className={ROW_LABEL_CLASS} htmlFor="name">
              성명 <span className="text-error">*</span>
            </label>
            <div className="flex-1">
              <input
                id="name"
                name="name"
                type="text"
                value={form.name}
                onChange={handleChange}
                className={FIELD_CLASS}
              />
            </div>
          </div>

          <div className={ROW_CLASS}>
            <label className={ROW_LABEL_CLASS}>
              주소 <span className="text-error">*</span>
            </label>
            <div className="flex flex-1 flex-col gap-2">
              <div className="flex max-w-md gap-2">
                <input
                  name="zipCode"
                  type="text"
                  placeholder="우편번호"
                  value={form.zipCode}
                  onChange={handleChange}
                  readOnly
                  className={`${FIELD_CLASS} w-32 bg-surface-container-low`}
                />
                <button
                  type="button"
                  onClick={handleSearchPostcode}
                  className="shrink-0 rounded border border-outline-variant bg-surface-container-low px-4 py-3 font-label-sm text-label-sm text-on-surface transition-colors hover:bg-surface-container-high"
                >
                  우편번호 &gt;
                </button>
              </div>
              <input
                name="baseAddress"
                type="text"
                placeholder="기본주소"
                value={form.baseAddress}
                onChange={handleChange}
                readOnly
                className={`${FIELD_CLASS} bg-surface-container-low`}
              />
              <input
                ref={detailAddressRef}
                name="detailAddress"
                type="text"
                placeholder="나머지주소"
                value={form.detailAddress}
                onChange={handleChange}
                className={FIELD_CLASS}
              />
            </div>
          </div>

          <div className={ROW_CLASS}>
            <label className={ROW_LABEL_CLASS}>
              휴대전화 <span className="text-error">*</span>
            </label>
            <div className="flex-1">
              <PhoneInput values={form} onChange={handleChange} variant="inline" />
            </div>
          </div>
        </section>

        <section className="mb-10">
          <h2 className="mb-4 border-b border-outline-variant/60 pb-3 font-headline-md text-headline-md text-on-surface">
            약관동의
          </h2>

          <div className="mb-4 rounded border border-outline-variant bg-surface-container-low p-4">
            <p className="mb-3 font-label-md text-label-md font-semibold text-on-surface">
              [필수] 이용약관 동의
            </p>
            <div className="mb-3 h-20 overflow-y-auto rounded border border-outline-variant/60 bg-surface-container-lowest p-3 font-label-sm text-label-sm text-on-surface-variant">
              본 약관은 회원가입 및 서비스 이용과 관련된 기본적인 권리와 의무를 규정합니다.
            </div>
            <label className="inline-flex items-center gap-2 font-body-md text-body-md text-on-surface">
              <input
                type="checkbox"
                name="terms"
                checked={agreements.terms}
                onChange={handleAgreementChange}
              />
              동의함
            </label>
          </div>

          <div className="mb-4 rounded border border-outline-variant bg-surface-container-low p-4">
            <p className="mb-3 font-label-md text-label-md font-semibold text-on-surface">
              [필수] 개인정보 수집 및 이용 동의
            </p>
            <div className="mb-3 h-20 overflow-y-auto rounded border border-outline-variant/60 bg-surface-container-lowest p-3 font-label-sm text-label-sm text-on-surface-variant">
              성명, 이메일, 비밀번호, 주소, 전화번호 정보는 회원 관리 및 서비스 제공을 위해
              수집됩니다.
            </div>
            <label className="inline-flex items-center gap-2 font-body-md text-body-md text-on-surface">
              <input
                type="checkbox"
                name="privacy"
                checked={agreements.privacy}
                onChange={handleAgreementChange}
              />
              동의함
            </label>
          </div>
        </section>

        {error && <p className="mb-4 font-body-md text-body-md text-error">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="mx-auto mt-4 block w-52 rounded bg-primary px-4 py-3 text-center font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {loading ? '저장 중...' : '회원가입하기'}
        </button>
      </form>
    </PageLayout>
  )
}

export default SignUp
