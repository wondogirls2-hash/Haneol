export const PHONE_PREFIXES = ['010', '011', '016', '017', '018', '019']

export const DEFAULT_PHONE_FIELDS = {
  phonePrefix: '010',
  phoneMiddle: '',
  phoneLast: '',
}

export function formatPhone({ phonePrefix, phoneMiddle, phoneLast }) {
  return `${phonePrefix}-${phoneMiddle}-${phoneLast}`
}

export function isValidPhone({ phoneMiddle, phoneLast }) {
  return phoneMiddle?.length >= 3 && phoneLast?.length >= 4
}
