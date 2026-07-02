import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import { useAsyncAction } from '../hooks/useAsyncAction'
import {
  deleteProduct,
  fetchAdminProducts,
  fetchProductElements,
  updateProduct,
} from '../api/client'
import AdminProductNew from './AdminProductNew'

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/api\/?$/, '');

function formatPrice(value) {
  return `${Number(value).toLocaleString('ko-KR')}원`
}

function getProductImageUrl(image) {
  if (!image) return ''
  if (image.startsWith('http://') || image.startsWith('https://')) {
    return image
  }
  return `${API_BASE}${image.startsWith('/') ? image : `/${image}`}`
}

const PAGE_SIZE = 3
const FIELD_CLASS =
  'w-full rounded border border-outline-variant bg-surface-container-lowest px-4 py-3 font-body-md text-body-md text-on-surface outline-none focus:border-primary'

function AdminProducts() {
  const { loading, error, setError, run } = useAsyncAction()
  const [tab, setTab] = useState('list')
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [elements, setElements] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [showFilter, setShowFilter] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [successMessage, setSuccessMessage] = useState('')

  const loadProducts = useCallback(async (pageNum) => {
    const result = await fetchAdminProducts({
      category: categoryFilter || undefined,
      search: search.trim() || undefined,
      page: pageNum,
      limit: PAGE_SIZE,
    })

    let items = result.data.products || []
    const limit = result.data.limit ?? PAGE_SIZE
    const totalCount = result.data.total ?? items.length
    const pages =
      result.data.totalPages ?? Math.max(1, Math.ceil(totalCount / limit))
    let pageValue = result.data.page ?? pageNum

    // 서버가 전체 목록을 한 번에 내려준 경우 클라이언트에서 3개씩 자름
    if (items.length > limit && totalCount === items.length) {
      pageValue = Math.min(Math.max(1, pageNum), pages)
      const start = (pageValue - 1) * limit
      items = items.slice(start, start + limit)
    }

    setProducts(items)
    setCategories(result.data.categories || [])
    setTotal(totalCount)
    setPage(pageValue)
    setTotalPages(pages)
  }, [categoryFilter, search])

  const hasPagination = total > PAGE_SIZE

  useEffect(() => {
    fetchProductElements()
      .then((result) => setElements(result.data))
      .catch(() => setElements(['목', '화', '토', '금', '수']))
  }, [])

  useEffect(() => {
    if (tab !== 'list') return

    const timer = window.setTimeout(() => {
      run(() => loadProducts(page), '상품 목록을 불러오지 못했습니다.')
    }, search ? 300 : 0)

    return () => window.clearTimeout(timer)
  }, [tab, run, loadProducts, search, page, categoryFilter])

  const handleDelete = async (product) => {
    if (!window.confirm(`"${product.name}" 상품을 삭제할까요?`)) {
      return
    }

    setSuccessMessage('')
    await run(async () => {
      await deleteProduct(product._id)
      setSuccessMessage(`"${product.name}" 상품이 삭제되었습니다.`)
      const nextPage = products.length === 1 && page > 1 ? page - 1 : page
      if (nextPage !== page) setPage(nextPage)
      await loadProducts(nextPage)
    }, '상품 삭제에 실패했습니다.')
  }

  const openEdit = (product) => {
    setEditingProduct(product)
    setEditForm({
      sku: product.sku,
      name: product.name,
      price: String(product.price),
      category: product.category,
      element: product.element || '',
      description: product.description,
    })
    setError('')
  }

  const closeEdit = () => {
    setEditingProduct(null)
    setEditForm(null)
  }

  const handleEditChange = (e) => {
    const { name, value } = e.target
    setEditForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleEditSubmit = async (e) => {
    e.preventDefault()
    if (!editingProduct || !editForm) return

    setSuccessMessage('')
    await run(async () => {
      await updateProduct(editingProduct._id, {
        sku: editForm.sku.trim(),
        name: editForm.name.trim(),
        price: Number(editForm.price),
        category: editForm.category,
        element: editForm.element || '',
        description: editForm.description.trim(),
      })
      setSuccessMessage(`"${editForm.name}" 상품이 수정되었습니다.`)
      closeEdit()
      await loadProducts(page)
    }, '상품 수정에 실패했습니다.')
  }

  const handleRegisterSuccess = async () => {
    setSuccessMessage('새 상품이 등록되었습니다.')
    setTab('list')
    setPage(1)
    await loadProducts(1)
  }

  const goToPage = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return
    setPage(nextPage)
  }

  return (
    <div className="min-h-screen bg-surface">
      <Header />

      <main className="mx-auto max-w-container-max px-margin-mobile py-10 md:px-margin-desktop">
        <header className="mb-8">
          <Link
            to="/admin"
            className="font-label-sm text-label-sm text-on-surface-variant hover:text-primary"
          >
            ← 대시보드
          </Link>
          <h1 className="mt-2 font-headline-lg text-headline-lg text-on-surface">상품 관리</h1>
          <p className="mt-1 font-body-md text-body-md text-on-surface-variant">
            서버 API를 통해 MongoDB에 저장된 상품을 조회·수정·삭제합니다.
          </p>
        </header>

        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6">
          <div className="mb-6 flex gap-2 border-b border-outline-variant/60" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'list'}
              onClick={() => setTab('list')}
              className={`px-4 py-3 font-label-md text-label-md ${
                tab === 'list'
                  ? 'border-b-2 border-primary text-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              상품 목록
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => setTab('register')}
              className={`px-4 py-3 font-label-md text-label-md ${
                tab === 'register'
                  ? 'border-b-2 border-primary text-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              상품 등록
            </button>
          </div>

          {error && <p className="mb-4 font-body-md text-body-md text-error">{error}</p>}
          {successMessage && (
            <p className="mb-4 font-body-md text-body-md text-primary">{successMessage}</p>
          )}

          {tab === 'list' && (
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex flex-1 items-center gap-2 rounded border border-outline-variant bg-surface-container-low px-4 py-2.5">
                  <span aria-hidden="true">🔍</span>
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setPage(1)
                    }}
                    placeholder="상품명으로 검색..."
                    className="w-full bg-transparent font-body-md text-body-md text-on-surface outline-none"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setShowFilter((prev) => !prev)}
                  className={`rounded border px-4 py-2.5 font-label-sm text-label-sm ${
                    showFilter
                      ? 'border-primary text-primary'
                      : 'border-outline-variant text-on-surface-variant'
                  }`}
                >
                  <span aria-hidden="true">▾</span> 필터
                </button>
              </div>

              {showFilter && (
                <div className="mt-4 rounded border border-outline-variant bg-surface-container-low p-4">
                  <label className="flex flex-col gap-1">
                    <span className="font-label-md text-label-md text-on-surface-variant">
                      카테고리
                    </span>
                    <select
                      value={categoryFilter}
                      onChange={(e) => {
                        setCategoryFilter(e.target.value)
                        setPage(1)
                      }}
                      className={`${FIELD_CLASS} max-w-xs`}
                    >
                      <option value="">전체</option>
                      {categories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <p className="mt-4 font-label-sm text-label-sm text-on-surface-variant">
                총 {total}개 상품 · {page} / {totalPages} 페이지 (페이지당 {PAGE_SIZE}개)
              </p>

              {loading && products.length === 0 ? (
                <p className="mt-6 font-body-md text-body-md text-on-surface-variant">
                  서버에서 상품 목록을 불러오는 중...
                </p>
              ) : products.length === 0 ? (
                <p className="mt-6 font-body-md text-body-md text-on-surface-variant">
                  등록된 상품이 없습니다.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-outline-variant/60">
                        {['이미지', '상품명', '카테고리', '가격', '액션'].map((label) => (
                          <th
                            key={label}
                            className="whitespace-nowrap py-3 font-label-sm text-label-sm uppercase tracking-[0.05em] text-on-surface-variant"
                          >
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/40">
                      {products.map((product) => (
                        <tr key={product._id}>
                          <td className="py-3">
                            <div className="h-14 w-14 overflow-hidden rounded bg-surface-container-high">
                              {product.image ? (
                                <img
                                  src={getProductImageUrl(product.image)}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <span className="flex h-full items-center justify-center text-on-surface-variant">
                                  —
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3">
                            <strong className="block font-body-md text-body-md text-on-surface">
                              {product.name}
                            </strong>
                            <span className="font-label-sm text-label-sm text-on-surface-variant">
                              {product.sku}
                            </span>
                          </td>
                          <td className="whitespace-nowrap py-3 font-body-md text-body-md text-on-surface">
                            {product.category}
                          </td>
                          <td className="whitespace-nowrap py-3 font-body-md text-body-md text-on-surface">
                            {formatPrice(product.price)}
                          </td>
                          <td className="whitespace-nowrap py-3">
                            <div className="flex gap-2">
                              <button
                                type="button"
                                aria-label={`${product.name} 수정`}
                                onClick={() => openEdit(product)}
                                className="flex h-8 w-8 items-center justify-center rounded border border-outline-variant text-on-surface hover:bg-surface-container-low"
                              >
                                ✎
                              </button>
                              <button
                                type="button"
                                aria-label={`${product.name} 삭제`}
                                onClick={() => handleDelete(product)}
                                className="flex h-8 w-8 items-center justify-center rounded border border-error/40 text-error hover:bg-error/10"
                              >
                                🗑
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {hasPagination && (
                <nav
                  className="mt-6 flex items-center justify-center gap-3"
                  aria-label="상품 목록 페이지"
                >
                  <button
                    type="button"
                    onClick={() => goToPage(page - 1)}
                    disabled={page <= 1 || loading}
                    className="rounded border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface disabled:opacity-40"
                  >
                    ← 이전
                  </button>

                  <div className="flex gap-1">
                    {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                      (pageNum) => (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => goToPage(pageNum)}
                          disabled={loading}
                          aria-current={pageNum === page ? 'page' : undefined}
                          className={`h-8 w-8 rounded font-label-sm text-label-sm ${
                            pageNum === page
                              ? 'bg-primary text-on-primary'
                              : 'text-on-surface-variant hover:bg-surface-container-low'
                          }`}
                        >
                          {pageNum}
                        </button>
                      )
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => goToPage(page + 1)}
                    disabled={page >= totalPages || loading}
                    className="rounded border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface disabled:opacity-40"
                  >
                    다음 →
                  </button>
                </nav>
              )}
            </div>
          )}

          {tab === 'register' && <AdminProductNew onSuccess={handleRegisterSuccess} />}
        </div>
      </main>

      {editingProduct && editForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="닫기"
            onClick={closeEdit}
          />
          <form
            onSubmit={handleEditSubmit}
            className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-surface-container-lowest p-6"
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-headline-md text-headline-md text-on-surface">상품 수정</h2>
              <button
                type="button"
                onClick={closeEdit}
                aria-label="닫기"
                className="flex h-8 w-8 items-center justify-center rounded text-on-surface-variant hover:bg-surface-container-low"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label-md text-label-md text-on-surface-variant">SKU</span>
                <input
                  name="sku"
                  value={editForm.sku}
                  onChange={handleEditChange}
                  required
                  className={FIELD_CLASS}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label-md text-label-md text-on-surface-variant">
                  상품이름
                </span>
                <input
                  name="name"
                  value={editForm.name}
                  onChange={handleEditChange}
                  required
                  className={FIELD_CLASS}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label-md text-label-md text-on-surface-variant">가격</span>
                <input
                  type="number"
                  name="price"
                  value={editForm.price}
                  onChange={handleEditChange}
                  min="0"
                  required
                  className={FIELD_CLASS}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label-md text-label-md text-on-surface-variant">
                  카테고리
                </span>
                <select
                  name="category"
                  value={editForm.category}
                  onChange={handleEditChange}
                  required
                  className={FIELD_CLASS}
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label-md text-label-md text-on-surface-variant">
                  오행 (선택)
                </span>
                <select
                  name="element"
                  value={editForm.element}
                  onChange={handleEditChange}
                  className={FIELD_CLASS}
                >
                  <option value="">없음</option>
                  {elements.map((element) => (
                    <option key={element} value={element}>
                      {element}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label-md text-label-md text-on-surface-variant">설명</span>
                <textarea
                  name="description"
                  value={editForm.description}
                  onChange={handleEditChange}
                  rows={4}
                  required
                  className={FIELD_CLASS}
                />
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeEdit}
                className="rounded border border-outline px-6 py-3 font-label-md text-label-md text-on-surface hover:bg-surface-container-low"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={loading}
                className="rounded bg-primary px-6 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {loading ? '저장 중...' : '저장'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default AdminProducts
