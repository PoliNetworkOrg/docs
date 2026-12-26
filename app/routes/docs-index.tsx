import { Link, Navigate } from 'react-router'
import { withBase } from '@/lib/base-url'
import { appName } from '@/lib/shared'

export function meta() {
  return [{ title: appName }]
}

export default function DocsIndex() {
  const target = withBase('/docs/intro')
  return (
    <>
      <meta httpEquiv="refresh" content={`0;url=${target}`} />
      <Navigate to="/docs/intro" replace />
      <p className="p-6 text-sm text-fd-muted-foreground">
        Redirecting to <Link to="/docs/intro">Overview</Link>…
      </p>
    </>
  )
}
