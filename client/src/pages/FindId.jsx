import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageLayout, PageHeader } from '../components/PageLayout'
import PhoneInput from '../components/PhoneInput'
import { findEmail } from '../api/client'
import { useForm } from '../hooks/useForm'
import { useAsyncAction } from '../hooks/useAsyncAction'
import { DEFAULT_PHONE_FIELDS, formatPhone } from '../utils/phone'

const FIELD_CLASS =
  'w-full rounded border border-outline-variant bg-surface-container-lowest px-4 py-3 font-body-md text-body-md text-on-surface outline-none focus:border-primary'
const PRIMARY_BTN_CLASS =
  'flex items-center justify-center rounded bg-primary px-4 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60'
const SECONDARY_BTN_CLASS =
  'flex items-center justify-center rounded border border-outline px-4 py-3 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-low'

function FindId() {
  const { values: form, handleChange } = useForm({
    name: '',
    ...DEFAULT_PHONE_FIELDS,
  })
  const { loading, error, setError, run } = useAsyncAction()
  const [result, setResult] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setResult(null)

    if (!form.name || !form.phoneMiddle || !form.phoneLast) {
      setError('성명과 휴대전화 번호를 입력해 주세요.')
      return
    }

    await run(async () => {
      const response = await findEmail({
        name: form.name.trim(),
        phone: formatPhone(form),
      })
      setResult(response.data)
    }, '아이디 찾기에 실패했습니다.')
  }

  return (
    <PageLayout>
      <PageHeader
        title="아이디 찾기"
        breadcrumbs={[
          { label: '홈', to: '/' },
          { label: '로그인', to: '/login' },
          { label: '아이디 찾기' },
        ]}
      />

      <p className="mb-6 font-body-md text-body-md text-on-surface-variant">
        회원가입 시 등록한 성명과 휴대전화 번호를 입력하면 가입 이메일(아이디)을 확인할 수
        있습니다.
      </p>

      <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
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

        {result && (
          <div className="rounded bg-surface-container-low p-4 font-body-md text-body-md text-on-surface">
            가입하신 아이디(이메일)는 아래와 같습니다.
            <br />
            <strong className="font-headline-md text-headline-md">{result.maskedEmail}</strong>
          </div>
        )}

        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button type="submit" className={PRIMARY_BTN_CLASS} disabled={loading}>
            {loading ? '조회 중...' : '아이디 찾기'}
          </button>
          <Link to="/login" className={SECONDARY_BTN_CLASS}>
            로그인으로
          </Link>
        </div>
      </form>
    </PageLayout>
  )
}

export default FindId
