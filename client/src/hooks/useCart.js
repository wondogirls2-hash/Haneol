import { useContext } from 'react'
import { CartContext } from '../context/cartContext'

export function useCart() {
  const context = useContext(CartContext)

  if (!context) {
    throw new Error('useCart는 CartProvider 안에서 사용해야 합니다.')
  }

  return context
}
