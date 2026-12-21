import i18n from '../../i18n'

const MB = 1024 * 1024
const IMAGE = /\.(jpe?g|png|gif|webp)$/i
const DOCUMENT = /\.(pdf|docx?)$/i

export const ATTACHMENTS = '.jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx'

// Same limits as the API. Returns what is wrong, if anything.
export function checkAttachment({ name, size }: Pick<File, 'name' | 'size'>) {
  if (IMAGE.test(name))
    return size > 5 * MB ? i18n.t('validation.imageSize') : undefined
  if (DOCUMENT.test(name))
    return size > 10 * MB ? i18n.t('validation.documentSize') : undefined
  return i18n.t('validation.attachmentType')
}
