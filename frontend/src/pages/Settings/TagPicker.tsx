import type { Tag } from '../../types/profile'
import styles from './Settings.module.css'

type TagPickerProps = {
  label: string
  tags: Tag[]
  value: number[]
  onChange: (value: number[]) => void
}

function TagPicker({ label, tags, value, onChange }: TagPickerProps) {
  return (
    <fieldset className={styles.tags}>
      <legend>{label}</legend>
      <div>
        {tags.map(({ id, name }) => (
          <label key={id} className={styles.tag}>
            <input
              type="checkbox"
              checked={value.includes(id)}
              onChange={({ target }) =>
                onChange(
                  target.checked
                    ? [...value, id]
                    : value.filter((chosen) => chosen !== id),
                )
              }
            />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default TagPicker
