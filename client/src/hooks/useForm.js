import { useCallback, useState } from 'react'

export function useForm(initialValues) {
  const [values, setValues] = useState(initialValues)

  const handleChange = useCallback((e) => {
    const { name, type, value, checked } = e.target
    setValues((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }, [])

  const setField = useCallback((name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }))
  }, [])

  const reset = useCallback(() => {
    setValues(initialValues)
  }, [initialValues])

  return { values, setValues, handleChange, setField, reset }
}
