import { expect, test } from 'vitest'
import ar from './ar.json'
import en from './en.json'

const PLURAL = /_(zero|one|two|few|many|other)$/

// Every text in the file, by its path
function texts(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]]
  return Object.entries(value as object).flatMap(([key, inner]) =>
    texts(inner, path ? `${path}.${key}` : key),
  )
}

// The {{values}} and <tags> a text needs filled in
const slots = (text: string) => text.match(/{{\w+}}|<\/?\w+ ?\/?>/g)?.sort() ?? []

test('Arabic has every English text and no others', () => {
  const keys = (file: object) =>
    new Set(texts(file).map(([path]) => path.replace(PLURAL, '')))
  expect(keys(ar)).toEqual(keys(en))
})

test('Arabic has all six plural forms', () => {
  const arPaths = new Set(texts(ar).map(([path]) => path))
  for (const [path] of texts(en).filter(([path]) => path.endsWith('_other')))
    for (const form of ['zero', 'one', 'two', 'few', 'many', 'other'])
      expect(arPaths).toContain(path.replace(PLURAL, `_${form}`))
})

test('each translation fills in the same values and tags', () => {
  const arTexts = Object.fromEntries(texts(ar))
  // Plural forms such as "one" may spell the number out
  for (const [path, text] of texts(en).filter(([path]) => !PLURAL.test(path)))
    expect([path, slots(arTexts[path])]).toEqual([path, slots(text)])
})
