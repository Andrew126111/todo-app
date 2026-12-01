import { Link } from 'react-router'
import { Page } from '../components/Page'

export function NotFound() {
  return (
    <Page title="Page not found">
      <Link to="/today" className="text-sm font-medium text-accent">
        Go to Today
      </Link>
    </Page>
  )
}
