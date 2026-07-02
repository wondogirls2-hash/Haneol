import { useCallback, useState } from 'react'

export function useAsyncAction() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const run = useCallback(async (action, fallbackMessage = '요청에 실패했습니다.') => {
    setError('')

    try {
      setLoading(true)
      return await action()
    } catch (err) {
      setError(err.message || fallbackMessage)
      throw err
    } finally {
      setLoading(false)
    }
  }, [])

  return { loading, error, setError, run }
}
