/**
 * Cloudinary Unsigned 업로드
 *
 * client/.env
 * VITE_CLOUDINARY_CLOUD_NAME=dh5rhjlrf
 * VITE_CLOUDINARY_UPLOAD_PRESET=final-0
 */
export const cloudinaryConfig = {
  cloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim() || '',
  uploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim() || '',
  folder: import.meta.env.VITE_CLOUDINARY_FOLDER?.trim() || '',
}

export function isCloudinaryConfigured() {
  return Boolean(cloudinaryConfig.cloudName && cloudinaryConfig.uploadPreset)
}

export async function uploadImageToCloudinary(file) {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary 설정이 없습니다. client/.env에 VITE_CLOUDINARY_CLOUD_NAME, VITE_CLOUDINARY_UPLOAD_PRESET을 입력해 주세요.'
    )
  }

  if (!file?.type?.startsWith('image/')) {
    throw new Error('이미지 파일만 업로드할 수 있습니다. (JPG, PNG, WEBP, GIF)')
  }

  const maxBytes = 10 * 1024 * 1024
  if (file.size > maxBytes) {
    throw new Error('이미지 크기는 10MB 이하여야 합니다.')
  }

  const formData = new FormData()
  formData.append('file', file)
  formData.append('upload_preset', cloudinaryConfig.uploadPreset)

  if (cloudinaryConfig.folder) {
    formData.append('folder', cloudinaryConfig.folder)
  }

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/image/upload`,
    { method: 'POST', body: formData }
  )

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data.error?.message || '이미지 업로드에 실패했습니다.')
  }

  if (!data.secure_url) {
    throw new Error('업로드는 완료됐지만 이미지 URL을 받지 못했습니다.')
  }

  return data.secure_url
}
