import { Search } from 'lucide-react'
import {
  useEffect,
  useId,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import Field from '../../components/Field/Field'
import { useCourseTitles } from '../../features/courses/queries'
import styles from './CourseSearch.module.css'

const TYPING_PAUSE_MS = 300
const MIN_LENGTH = 2

type CourseSearchProps = {
  value: string
  filters: Record<string, string>
  onSearch: (text: string) => void
}

function CourseSearch({ value, filters, onSearch }: CourseSearchProps) {
  const listId = useId()
  const [text, setText] = useState(value)
  const [term, setTerm] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [active, setActive] = useState<string | null>(null)

  // Follow the URL, such as after the back button
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) {
    setLastValue(value)
    setText(value)
  }

  // Ask the API only once the typing pauses
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), TYPING_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [text])

  const { data = [] } = useCourseTitles(
    term,
    filters,
    isOpen && term.length >= MIN_LENGTH,
  )
  // Until new titles arrive, keep only the old ones that still match
  const typed = text.trim().toLowerCase()
  const titles =
    isOpen && typed.length >= MIN_LENGTH
      ? data.filter((title) => title.toLowerCase().includes(typed))
      : []
  const activeIndex = active === null ? -1 : titles.indexOf(active)

  function search(next: string) {
    setText(next)
    setIsOpen(false)
    setActive(null)
    onSearch(next)
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    search(titles[activeIndex] ?? text.trim())
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!titles.length) return
    if (event.key === 'Escape') {
      // Only close the list. Without this, some browsers also clear the text.
      event.preventDefault()
      setIsOpen(false)
      setActive(null)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const last = titles.length - 1
      const next =
        event.key === 'ArrowDown'
          ? activeIndex === last ? 0 : activeIndex + 1
          : activeIndex <= 0 ? last : activeIndex - 1
      setActive(titles[next])
    }
  }

  return (
    <form role="search" className={styles.search} onSubmit={onSubmit}>
      <Field label="Search">
        {(field) => (
          <div className={styles.box}>
            <Search size={20} aria-hidden className={styles.icon} />
            <input
              {...field}
              type="search"
              role="combobox"
              autoComplete="off"
              aria-autocomplete="list"
              aria-expanded={titles.length > 0}
              aria-controls={listId}
              aria-activedescendant={
                activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
              }
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                setIsOpen(true)
                setActive(null)
              }}
              onKeyDown={onKeyDown}
              onBlur={() => setIsOpen(false)}
            />
            <ul
              id={listId}
              role="listbox"
              aria-label="Matching courses"
              hidden={!titles.length}
              className={styles.list}
              // Keep the focus in the input, so the list stays open for the click
              onMouseDown={(event) => event.preventDefault()}
            >
              {titles.map((title, index) => (
                <li
                  key={title}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  onClick={() => search(title)}
                >
                  {title}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Field>
    </form>
  )
}

export default CourseSearch
