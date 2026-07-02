import { PHONE_PREFIXES } from '../utils/phone'

const FIELD_CLASS =
  'rounded border border-outline-variant bg-surface-container-lowest px-3 py-3 font-body-md text-body-md text-on-surface outline-none focus:border-primary'

function PhoneInput({ values, onChange, variant = 'row' }) {
  const { phonePrefix, phoneMiddle, phoneLast } = values
  const isInline = variant === 'inline'

  return (
    <div
      className={
        isInline
          ? 'flex items-center gap-2'
          : 'grid grid-cols-1 gap-2 sm:grid-cols-[90px_1fr_1fr]'
      }
    >
      <select
        name="phonePrefix"
        value={phonePrefix}
        onChange={onChange}
        className={`${FIELD_CLASS} ${isInline ? 'w-auto' : ''}`}
      >
        {PHONE_PREFIXES.map((prefix) => (
          <option key={prefix} value={prefix}>
            {prefix}
          </option>
        ))}
      </select>
      {isInline && <span className="text-on-surface-variant">-</span>}
      <input
        name="phoneMiddle"
        type="text"
        inputMode="numeric"
        maxLength={4}
        placeholder="0000"
        value={phoneMiddle}
        onChange={onChange}
        className={`${FIELD_CLASS} ${isInline ? 'w-20 min-w-0 flex-1' : ''}`}
      />
      {isInline && <span className="text-on-surface-variant">-</span>}
      <input
        name="phoneLast"
        type="text"
        inputMode="numeric"
        maxLength={4}
        placeholder="0000"
        value={phoneLast}
        onChange={onChange}
        className={`${FIELD_CLASS} ${isInline ? 'w-20 min-w-0 flex-1' : ''}`}
      />
    </div>
  )
}

export default PhoneInput
