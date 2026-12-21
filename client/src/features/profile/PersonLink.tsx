import { Link } from 'react-router'
import type { Person } from '../../types/course'
import { formatName } from '../courses/format'

// A person's name that opens their profile. Without dir, an English name in Arabic
// text pulls in the digits of a date next to it.
function PersonLink({ person }: { person: Person }) {
  return (
    <Link to={`/users/${person.id}`} dir="auto">
      {formatName(person)}
    </Link>
  )
}

export default PersonLink
