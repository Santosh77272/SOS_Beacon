import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ShieldCheck, Siren } from 'lucide-react'

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="app-bg min-h-screen">
      <div className="mx-auto grid min-h-screen max-w-7xl lg:grid-cols-2">
        {/* Form side */}
        <div className="flex flex-col px-5 py-6 sm:px-10 lg:px-14">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-500/30">
                <Siren size={19} />
              </span>
              <span className="text-base font-extrabold tracking-tight">SOS Beacon</span>
            </Link>
            <Link to="/" className="flex items-center gap-1.5 text-xs font-medium text-muted hover:text-brand-500">
              <ArrowLeft size={14} /> Home
            </Link>
          </div>

          <div className="my-auto w-full max-w-md py-10">
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
            {subtitle && <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-6 text-sm text-muted">{footer}</div>}
          </div>

          <p className="text-center text-xs text-faint lg:text-left">
            Student prototype — not a replacement for official emergency services.
          </p>
        </div>

        {/* Brand panel */}
        <div className="relative hidden overflow-hidden border-l border-theme bg-gradient-to-br from-ink-950 via-ink-900 to-[#171033] p-12 lg:flex lg:flex-col lg:justify-between">
          <div className="absolute -right-24 top-1/4 h-96 w-96 rounded-full bg-brand-500/20 blur-[100px]" />
          <div className="absolute -left-20 bottom-0 h-80 w-80 rounded-full bg-sky-500/15 blur-[100px]" />

          <div className="relative">
            <span className="badge border-brand-500/30 bg-brand-500/10 text-brand-300">
              <ShieldCheck size={13} /> Safety first
            </span>
          </div>

          <div className="relative">
            <h2 className="max-w-md text-4xl font-black leading-tight text-white">
              Your safety. <br /> One tap away.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/60">
              Join a platform built to send your live location to the people who matter most —
              quickly, securely and with honest delivery status.
            </p>
            <div className="mt-8 space-y-3">
              {['Supabase Auth sessions & RLS', 'Verified, consented contacts only', 'Real GPS links and delivery callbacks'].map(
                (item) => (
                  <div key={item} className="flex items-center gap-3 text-sm text-white/80">
                    <CheckCircle2 size={17} className="text-brand-400" /> {item}
                  </div>
                ),
              )}
            </div>
          </div>

          <p className="relative text-xs text-white/40">© {new Date().getFullYear()} SOS Beacon</p>
        </div>
      </div>
    </div>
  )
}
