import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  addCartItemApi,
  clearCartApi,
  fetchCart,
  getToken,
  removeCartItemApi,
  syncCartPendingOrder,
  updateCartItemApi,
} from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { CartContext } from './cartContext'

const CART_STORAGE_KEY = 'kwangjuyo_cart'

function readStoredCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function toCartItem(product, quantity = 1) {
  return {
    productId: product._id,
    sku: product.sku,
    name: product.name,
    price: Number(product.price),
    image: product.image || '',
    category: product.category || '',
    quantity: Math.max(1, quantity),
  }
}

export function CartProvider({ children }) {
  const { isLoggedIn, initializing } = useAuth()
  const [items, setItems] = useState(readStoredCart)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const persistLocalCart = useCallback((nextItems) => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(nextItems))
  }, [])

  const applyCartData = useCallback((data) => {
    const nextItems = data?.items || []
    setItems(nextItems)
    return nextItems
  }, [])

  const syncPendingOrderFromCart = useCallback(async () => {
    if (!isLoggedIn || !getToken()) return

    try {
      await syncCartPendingOrder()
    } catch {
      // 장바구니 UI는 유지하고 결제 대기 동기화만 건너뜀
    }
  }, [isLoggedIn])

  const [prevLoggedInKey, setPrevLoggedInKey] = useState(() => (initializing ? null : isLoggedIn))

  // 로그인 상태가 확정되거나 바뀔 때 비로그인 케이스는 렌더링 중에 즉시 로컬 장바구니로 동기화
  if (!initializing && isLoggedIn !== prevLoggedInKey) {
    setPrevLoggedInKey(isLoggedIn)

    if (!isLoggedIn) {
      setItems(readStoredCart())
      setError('')
    }
  }

  useEffect(() => {
    if (initializing || !isLoggedIn) return

    let mounted = true

    const loadServerCart = async () => {
      setLoading(true)
      setError('')

      try {
        const localItems = readStoredCart()
        const result = await fetchCart()

        if (!mounted) return

        if (localItems.length > 0) {
          for (const item of localItems) {
            await addCartItemApi(item.productId, item.quantity)
          }
          localStorage.removeItem(CART_STORAGE_KEY)
          const refreshed = await fetchCart()
          if (mounted) applyCartData(refreshed.data)
        } else {
          applyCartData(result.data)
        }
      } catch (err) {
        if (mounted) {
          setError(err.message || '장바구니를 불러오지 못했습니다.')
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    loadServerCart()

    return () => {
      mounted = false
    }
  }, [applyCartData, initializing, isLoggedIn])

  useEffect(() => {
    if (!initializing && !isLoggedIn) {
      persistLocalCart(items)
    }
  }, [items, initializing, isLoggedIn, persistLocalCart])

  const addItem = useCallback(
    async (product, quantity = 1) => {
      if (!product?._id) return

      if (isLoggedIn && getToken()) {
        setLoading(true)
        setError('')

        try {
          const result = await addCartItemApi(product._id, quantity)
          applyCartData(result.data)
          await syncPendingOrderFromCart()
        } catch (err) {
          setError(err.message || '장바구니 담기에 실패했습니다.')
          throw err
        } finally {
          setLoading(false)
        }
        return
      }

      setItems((current) => {
        const index = current.findIndex((item) => item.productId === product._id)

        if (index === -1) {
          return [...current, toCartItem(product, quantity)]
        }

        return current.map((item, itemIndex) =>
          itemIndex === index
            ? { ...item, quantity: item.quantity + quantity }
            : item
        )
      })
    },
    [applyCartData, isLoggedIn, syncPendingOrderFromCart]
  )

  const removeItem = useCallback(
    async (productId) => {
      if (isLoggedIn && getToken()) {
        setLoading(true)
        setError('')

        try {
          const result = await removeCartItemApi(productId)
          applyCartData(result.data)
          await syncPendingOrderFromCart()
        } catch (err) {
          setError(err.message || '상품 삭제에 실패했습니다.')
          throw err
        } finally {
          setLoading(false)
        }
        return
      }

      setItems((current) => current.filter((item) => item.productId !== productId))
    },
    [applyCartData, isLoggedIn, syncPendingOrderFromCart]
  )

  const updateQuantity = useCallback(
    async (productId, quantity) => {
      const nextQuantity = Number(quantity)

      if (isLoggedIn && getToken()) {
        setLoading(true)
        setError('')

        try {
          const result = await updateCartItemApi(productId, nextQuantity)
          applyCartData(result.data)
          await syncPendingOrderFromCart()
        } catch (err) {
          setError(err.message || '수량 변경에 실패했습니다.')
          throw err
        } finally {
          setLoading(false)
        }
        return
      }

      if (!Number.isFinite(nextQuantity) || nextQuantity <= 0) {
        setItems((current) => current.filter((item) => item.productId !== productId))
        return
      }

      setItems((current) =>
        current.map((item) =>
          item.productId === productId ? { ...item, quantity: nextQuantity } : item
        )
      )
    },
    [applyCartData, isLoggedIn, syncPendingOrderFromCart]
  )

  const clearCart = useCallback(async () => {
    if (isLoggedIn && getToken()) {
      setLoading(true)
      setError('')

      try {
        const result = await clearCartApi()
        applyCartData(result.data)
        await syncPendingOrderFromCart()
      } catch (err) {
        setError(err.message || '장바구니 비우기에 실패했습니다.')
        throw err
      } finally {
        setLoading(false)
      }
      return
    }

    setItems([])
  }, [applyCartData, isLoggedIn, syncPendingOrderFromCart])

  const refreshCart = useCallback(async () => {
    if (!isLoggedIn || !getToken()) {
      setItems(readStoredCart())
      return readStoredCart()
    }

    setError('')

    try {
      const result = await fetchCart()
      const nextItems = applyCartData(result.data)
      await syncPendingOrderFromCart()
      return nextItems
    } catch (err) {
      setError(err.message || '장바구니를 불러오지 못했습니다.')
      throw err
    }
  }, [applyCartData, isLoggedIn, syncPendingOrderFromCart])

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  )

  const totalPrice = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  )

  const value = useMemo(
    () => ({
      items,
      loading,
      error,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      refreshCart,
      totalCount,
      totalPrice,
      isServerCart: isLoggedIn,
    }),
    [
      items,
      loading,
      error,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      refreshCart,
      totalCount,
      totalPrice,
      isLoggedIn,
    ]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
