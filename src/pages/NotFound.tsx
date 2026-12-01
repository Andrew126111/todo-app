import { Link } from 'react-router'
import { PageHeader } from '../components/PageHeader'

export function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <Link to="/today" className="text-sm font-medium text-accent">
        Go to Today
      </Link>
    </>
  )
}
