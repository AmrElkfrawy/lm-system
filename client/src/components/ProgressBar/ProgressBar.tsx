import styles from './ProgressBar.module.css'

type ProgressBarProps = { label: string; value: number; max: number }

function ProgressBar({ label, value, max }: ProgressBarProps) {
  return (
    <label className={styles.progress}>
      {label}
      {/* A max of 0 is not allowed */}
      <progress value={value} max={max || 1} />
    </label>
  )
}

export default ProgressBar
