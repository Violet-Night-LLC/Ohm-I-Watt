export const MAX_TUTOR_IMAGES = 4

export function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    const objectUrl = URL.createObjectURL(file)
    image.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(objectUrl)
      resolve(canvas.toDataURL('image/jpeg', 0.85))
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('unreadable image'))
    }
    image.src = objectUrl
  })
}

export function pickImageFiles(fileList, limit) {
  return [...(fileList || [])].filter((file) => file.type.startsWith('image/')).slice(0, limit)
}
