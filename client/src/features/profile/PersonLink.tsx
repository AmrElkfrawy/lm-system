import { Link } from 'react-router'
import type { Person } from '../../types/course'
import { formatName } from '../courses/format'

// A person's name that opens their profile
function PersonLink({ person }: { person: Person }) {
  return <Link to={`/users/${person.id}`}>{formatName(person)}</Link>
}

export default PersonLink
