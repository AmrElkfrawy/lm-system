import { Link, type LinkProps } from 'react-router'
import styles from './ButtonLink.module.css'

type ButtonLinkProps = Omit<LinkProps, 'className'> & {
  variant?: 'primary' | 'secondary'
}

function ButtonLink({ variant = 'primary', ...props }: ButtonLinkProps) {
  return <Link className={`${styles.button} ${styles[variant]}`} {...props} />
}

export default ButtonLink
