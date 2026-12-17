export const mediaType = (name: string) => {
  if (/\.(jpg|jpeg|avif|png|gif|webp|heic|bmp)$/i.test(name)) return 'image'
  if (/\.(mp4|mov|webm|m4v|mkv|avi|ogv)$/i.test(name)) return 'video'
}
