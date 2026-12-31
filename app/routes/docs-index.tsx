import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router'
import { withBase } from '@/lib/base-url'
import { appName } from '@/lib/shared'

export function meta() {
  return [{ title: appName }]
}

export default function DocsIndex() {
  const navigate = useNavigate()
  const target = withBase('/docs/intro')

  useEffect(() => {
    void navigate('/docs/intro', { replace: true })
  }, [navigate])

  return (
    <>
      <meta httpEquiv="refresh" content={`0;url=${target}`} />
      <p className="p-6 text-sm text-fd-muted-foreground">
        Redirecting to <Link to="/docs/intro">Overview</Link>…
      </p>
    </>
  )
}
