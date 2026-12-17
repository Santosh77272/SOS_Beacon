import { Link } from 'react-router-dom'
import { ArrowLeft, Siren } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="app-bg flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="grid h-20 w-20 place-items-center rounded-3xl bg-brand-500/10 text-brand-500">
        <Siren size={40} />
      </div>
      <p className="mt-6 text-6xl font-black tracking-tight">404</p>
      <h1 className="mt-2 text-xl font-bold">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        The page you are looking for does not exist or has moved.
      </p>
      <Link to="/" className="btn btn-primary mt-7">
        <ArrowLeft size={16} /> Back to home
      </Link>
    </div>
  )
}
