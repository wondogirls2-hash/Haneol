import { useEffect, useState } from 'react'
import { useForm } from '../hooks/useForm'
import { useAsyncAction } from '../hooks/useAsyncAction'
import { useCloudinaryUpload } from '../hooks/useCloudinaryUpload'
import { cloudinaryConfig } from '../config/cloudinary'
import { createProduct, fetchProductCategories, fetchProductElements } from '../api/client'

const INITIAL_VALUES = {
  sku: '',
  name: '',
  price: '',
  category: '',
  element: '',
  description: '',
}

const FIELD_CLASS =
  'w-full rounded border border-outline-variant bg-surface-container-lowest px-4 py-3 font-body-md text-body-md text-on-surface outline-none focus:border-primary'
const LABEL_CLASS = 'font-label-md text-label-md text-on-surface-variant'

function AdminProductNew({ onClose, onSuccess }) {
  const { values, handleChange, reset } = useForm(INITIAL_VALUES)
  const { loading, error, setError, run } = useAsyncAction()
  const [categories, setCategories] = useState([])
  const [elements, setElements] = useState([])
  const [successMessage, setSuccessMessage] = useState('')
  const [imageUrl, setImageUrl] = useState('')

  const {
    inputRef,
    openFilePicker,
    handleFileChange,
    uploading: imageUploading,
    ready: cloudinaryReady,
    loadError: cloudinaryLoadError,
    isConfigured,
  } = useCloudinaryUpload((url) => {
    setImageUrl(url)
    setError('')
  })

  useEffect(() => {
    fetchProductCategories()
      .then((result) => setCategories(result.data))
      .catch(() => setCategories(['부적', '세라믹', '인테리어소품']))

    fetchProductElements()
      .then((result) => setElements(result.data))
      .catch(() => setElements(['목', '화', '토', '금', '수']))
  }, [])

  const clearImage = () => {
    setImageUrl('')
  }

  const resetForm = () => {
    reset()
    clearImage()
  }

  const handleOpenCloudinary = async () => {
    setError('')

    if (!isConfigured) {
      setError('Cloudinary 환경 변수를 client/.env에 설정해 주세요.')
      return
    }

    try {
      openFilePicker()
    } catch (pickerError) {
      setError(pickerError.message)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSuccessMessage('')
    setError('')

    if (!imageUrl) {
      setError('Cloudinary에서 상품 이미지를 업로드해 주세요.')
      return
    }

    await run(async () => {
      const result = await createProduct({
        sku: values.sku.trim(),
        name: values.name.trim(),
        price: Number(values.price),
        category: values.category,
        image: imageUrl,
        description: values.description.trim(),
        element: values.element || undefined,
      })

      setSuccessMessage(`상품 "${result.data.name}" (${result.data.sku})이 등록되었습니다.`)
      resetForm()
      onSuccess?.(result.data)
    }, '상품 등록에 실패했습니다.')
  }

  return (
    <div className="rounded-xl bg-surface-container-lowest p-6 md:p-8">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-headline-md text-headline-md text-on-surface">새 상품 등록</h1>
          <p className="mt-1 font-label-sm text-label-sm text-on-surface-variant">
            SKU, 상품 정보, 카테고리, Cloudinary 이미지, 설명을 입력해 주세요.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex h-8 w-8 items-center justify-center rounded text-on-surface-variant hover:bg-surface-container-low"
          >
            ✕
          </button>
        )}
      </header>

      {error && <p className="mb-4 font-body-md text-body-md text-error">{error}</p>}
      {cloudinaryLoadError && (
        <p className="mb-4 font-body-md text-body-md text-error">{cloudinaryLoadError}</p>
      )}
      {successMessage && (
        <p className="mb-4 font-body-md text-body-md text-primary">{successMessage}</p>
      )}

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <section className="flex flex-col gap-4">
            <h2 className="font-label-md text-label-md uppercase tracking-[0.05em] text-tea-leaf">
              기본 정보
            </h2>

            <label className="flex flex-col gap-1">
              <span className={LABEL_CLASS}>SKU *</span>
              <input
                type="text"
                name="sku"
                value={values.sku}
                onChange={handleChange}
                placeholder="예: CER-001"
                required
                className={FIELD_CLASS}
              />
              <small className="font-label-sm text-label-sm text-on-surface-variant">
                고유한 상품 코드입니다. 영문·숫자 조합을 권장합니다.
              </small>
            </label>

            <label className="flex flex-col gap-1">
              <span className={LABEL_CLASS}>상품이름 *</span>
              <input
                type="text"
                name="name"
                value={values.name}
                onChange={handleChange}
                placeholder="상품 이름을 입력하세요"
                required
                className={FIELD_CLASS}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className={LABEL_CLASS}>상품가격 *</span>
              <input
                type="number"
                name="price"
                value={values.price}
                onChange={handleChange}
                placeholder="0"
                min="0"
                step="1"
                required
                className={FIELD_CLASS}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className={LABEL_CLASS}>카테고리 *</span>
              <select
                name="category"
                value={values.category}
                onChange={handleChange}
                required
                className={FIELD_CLASS}
              >
                <option value="">카테고리 선택</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className={LABEL_CLASS}>오행 (선택)</span>
              <select
                name="element"
                value={values.element}
                onChange={handleChange}
                className={FIELD_CLASS}
              >
                <option value="">없음</option>
                {elements.map((element) => (
                  <option key={element} value={element}>
                    {element}
                  </option>
                ))}
              </select>
              <small className="font-label-sm text-label-sm text-on-surface-variant">
                사주 분석 결과에서 부족한 오행에 맞춰 추천되는 상품입니다.
              </small>
            </label>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-label-md text-label-md uppercase tracking-[0.05em] text-tea-leaf">
              이미지 및 설명
            </h2>

            <div className="flex flex-col gap-2">
              <span className={LABEL_CLASS}>상품 이미지 *</span>

              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={handleFileChange}
              />

              <button
                type="button"
                onClick={handleOpenCloudinary}
                disabled={!isConfigured || imageUploading}
                className="flex flex-col items-center gap-1 rounded border-2 border-dashed border-outline-variant bg-surface-container-low px-4 py-6 text-center transition-colors hover:bg-surface-container-high disabled:opacity-60"
              >
                {imageUploading ? (
                  <>
                    <strong className="font-label-md text-label-md text-on-surface">
                      업로드 중...
                    </strong>
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      Cloudinary에 이미지를 전송하고 있습니다.
                    </span>
                  </>
                ) : imageUrl ? (
                  <>
                    <strong className="font-label-md text-label-md text-on-surface">
                      이미지 변경
                    </strong>
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      클릭해서 다른 이미지를 선택할 수 있습니다.
                    </span>
                  </>
                ) : (
                  <>
                    <strong className="font-label-md text-label-md text-on-surface">
                      {cloudinaryReady ? '이미지 업로드' : 'Cloudinary 설정 확인 중...'}
                    </strong>
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      클릭하면 파일 선택 창이 열립니다.
                    </span>
                  </>
                )}
              </button>

              {!isConfigured && (
                <small className="font-label-sm text-label-sm text-error">
                  client/.env에 VITE_CLOUDINARY_CLOUD_NAME, VITE_CLOUDINARY_UPLOAD_PRESET을
                  설정한 뒤 프론트 서버를 재시작해 주세요.
                </small>
              )}

              {isConfigured && (
                <small className="font-label-sm text-label-sm text-on-surface-variant">
                  Cloudinary · {cloudinaryConfig.cloudName} / {cloudinaryConfig.uploadPreset}
                  {' '}(Unsigned)
                </small>
              )}

              {imageUrl && (
                <button
                  type="button"
                  onClick={clearImage}
                  className="self-start font-label-sm text-label-sm text-error hover:underline"
                >
                  이미지 제거
                </button>
              )}
            </div>

            {imageUrl && (
              <div className="h-40 w-40 overflow-hidden rounded-lg bg-surface-container-high">
                <img src={imageUrl} alt="상품 미리보기" className="h-full w-full object-cover" />
              </div>
            )}

            <label className="flex flex-col gap-1">
              <span className={LABEL_CLASS}>설명 *</span>
              <textarea
                name="description"
                value={values.description}
                onChange={handleChange}
                placeholder="상품 설명을 입력하세요"
                rows={8}
                required
                className={FIELD_CLASS}
              />
            </label>
          </section>
        </div>

        <div className="mt-8 flex justify-end gap-3">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-outline px-6 py-3 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
            >
              취소
            </button>
          )}
          <button
            type="submit"
            disabled={loading || imageUploading || !imageUrl}
            className="rounded bg-primary px-6 py-3 font-label-md text-label-md text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {loading ? '등록 중...' : '상품 등록'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default AdminProductNew
