import { z } from 'zod'
import { say } from '../../i18n'

const MB = 1024 * 1024

// Same limits as the API, checked here so nobody waits for an upload that will be refused
const VIDEO = { pattern: /\.(mp4|mov|webm|mkv|avi)$/i, max: 500 * MB }
const PDF = { pattern: /\.pdf$/i, max: 25 * MB }
const MAX_THUMBNAIL = 5 * MB

export const LESSON_FILES = '.mp4,.mov,.webm,.mkv,.avi,.pdf'

export const isPdf = (file: File) => PDF.pattern.test(file.name)

// A file input's value, turned into its file if one was chosen
const chosenFile = z
  .custom<FileList | undefined>()
  .transform((files) => files?.[0])

export const thumbnailFile = chosenFile.refine(
  (file) => !file || file.size <= MAX_THUMBNAIL,
  say('validation.imageSize'),
)

export const lessonFile = chosenFile
  .refine(
    (file) => !file || isPdf(file) || VIDEO.pattern.test(file.name),
    say('validation.lessonType'),
  )
  .refine(
    (file) => !file || file.size <= (isPdf(file) ? PDF.max : VIDEO.max),
    say('validation.lessonSize'),
  )

// Returns undefined for videos the browser can't read, such as most AVI files
export function readDuration(file: File) {
  return new Promise<string | undefined>((resolve) => {
    const video = document.createElement('video')
    const url = URL.createObjectURL(file)
    const finish = (seconds?: number) => {
      URL.revokeObjectURL(url)
      resolve(
        seconds && Number.isFinite(seconds)
          ? String(Math.round(seconds))
          : undefined,
      )
    }
    video.preload = 'metadata'
    video.onloadedmetadata = () => finish(video.duration)
    video.onerror = () => finish()
    video.src = url
  })
}
