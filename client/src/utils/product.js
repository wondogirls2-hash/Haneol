const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/api\/?$/, '')

export function formatPrice(value) {
  return `${Number(value).toLocaleString('ko-KR')}원`
}

export function getProductImageUrl(image) {
  if (!image) {
    return 'https://images.unsplash.com/photo-1578662996442-48f60103fc96?auto=format&fit=crop&w=1200&q=80'
  }
  if (image.startsWith('http://') || image.startsWith('https://')) {
    return image
  }
  return `${API_BASE}${image.startsWith('/') ? image : `/${image}`}`
}
