import { useCallback, useEffect, useRef, useState } from 'react'
import { cloudinaryConfig, isCloudinaryConfigured, uploadImageToCloudinary } from '../config/cloudinary'

export function useCloudinaryUpload(onSuccess) {
  const inputRef = useRef(null)
  const onSuccessRef = useRef(onSuccess)
  const [uploading, setUploading] = useState(false)
  const [loadError, setLoadError] = useState('')

  const isConfigured = isCloudinaryConfigured()

  useEffect(() => {
    onSuccessRef.current = onSuccess
  }, [onSuccess])

  const openFilePicker = useCallback(() => {
    if (!isConfigured) {
      throw new Error(
        'Cloudinary 환경 변수가 설정되지 않았습니다. VITE_CLOUDINARY_CLOUD_NAME, VITE_CLOUDINARY_UPLOAD_PRESET을 확인해 주세요.'
      )
    }

    setLoadError('')
    inputRef.current?.click()
  }, [isConfigured])

  const handleFileChange = useCallback(async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) {
      return
    }

    setUploading(true)
    setLoadError('')

    try {
      const url = await uploadImageToCloudinary(file)
      onSuccessRef.current?.(url)
    } catch (error) {
      setLoadError(error.message || '이미지 업로드에 실패했습니다.')
    } finally {
      setUploading(false)
    }
  }, [])

  return {
    inputRef,
    openFilePicker,
    handleFileChange,
    uploading,
    ready: isConfigured,
    isConfigured,
    loadError,
    config: cloudinaryConfig,
  }
}
