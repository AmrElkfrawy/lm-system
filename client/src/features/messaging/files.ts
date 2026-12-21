const MB = 1024 * 1024
const IMAGE = /\.(jpe?g|png|gif|webp)$/i
const DOCUMENT = /\.(pdf|docx?)$/i

export const ATTACHMENTS = '.jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx'

// Same limits as the API. Returns what is wrong, if anything.
export function checkAttachment({ name, size }: Pick<File, 'name' | 'size'>) {
  if (IMAGE.test(name))
    return size > 5 * MB ? 'Choose an image of 5 MB or less.' : undefined
  if (DOCUMENT.test(name))
    return size > 10 * MB ? 'Choose a document of 10 MB or less.' : undefined
  return 'Choose an image, a PDF or a Word document.'
}
