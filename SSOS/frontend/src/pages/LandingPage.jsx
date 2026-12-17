import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronRight,
  ContactRound,
  Fingerprint,
  LocateFixed,
  LockKeyhole,
  MapPinned,
  MessageSquareText,
  Radio,
  ShieldCheck,
  Siren,
  Smartphone,
  Sparkles,
  Vibrate,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-500/30">
        <Siren size={19} />
      </span>
      <span className="text-base font-extrabold tracking-tight">SOS Beacon</span>
    </Link>
  )
}

const STEPS = [
  {
    icon: LocateFixed,
    title: 'Capture your location',
    text: 'One tap requests GPS permission and captures precise latitude, longitude and accuracy.',
  },
  {
    icon: ShieldCheck,
    title: 'Trusted contacts',
    text: 'Save contacts with their consent. No OTP or verification step — alerts go only to genuine SOS events.',
  },
  {
    icon: MessageSquareText,
    title: 'Send instant SMS',
    text: 'TextBee sends a clear alert with a Google Maps link to every saved emergency contact.',
  },
  {
    icon: Radio,
    title: 'Track the status',
    text: 'Watch queued, sent, delivered and failed states update via provider callbacks.',
  },
]

const FEATURES = [
  {
    icon: MapPinned,
    title: 'GPS Location Sharing',
    text: 'Precision coordinates, accuracy details, an embedded map and a one-tap Google Maps link. Optional live updates during an active emergency.',
    color: 'text-sky-500',
  },
  {
    icon: BellRing,
    title: 'Instant SMS Alerts',
    text: 'Alerts sent to every consented contact, recorded message IDs and honest delivery states — never a false “delivered” claim.',
    color: 'text-brand-500',
  },
  {
    icon: ContactRound,
    title: 'Emergency Contacts',
    text: 'Add up to five contacts, set a primary and record consent when you save them — no OTP required.',
    color: 'text-emerald-500',
  },
  {
    icon: Vibrate,
    title: 'Shake Detection',
    text: 'On supported phones, a shake can trigger SOS. Coarse GPS fixes require confirmation; manual SOS always remains available.',
    color: 'text-violet-500',
  },
]

const WHY = [
  'Purpose-built, focused emergency workflow',
  'Privacy-first: your GPS history stays yours',
  'Role-based admin area with strict ownership checks',
  'Honest delivery states backed by provider callbacks',
  'Responsive design for phones, tablets and desktops',
  'Light and dark themes for any environment',
]

export default function LandingPage() {
  const { isAuthenticated } = useAuth()

  return (
    <div className="app-bg min-h-screen">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-theme bg-[var(--nav)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm font-medium text-muted md:flex">
            <a href="#how" className="transition hover:text-brand-500">How it works</a>
            <a href="#features" className="transition hover:text-brand-500">Features</a>
            <a href="#why" className="transition hover:text-brand-500">Why SOS Beacon</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login" className="btn btn-ghost !px-3 sm:!px-4">Login</Link>
            <Link to="/register" className="btn btn-primary !px-3 sm:!px-4">
              Get Started <ArrowRight size={15} className="hidden sm:inline" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-24">
          <div className="animate-fade-up">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-500/25 bg-brand-500/8 px-3 py-1.5 text-xs font-semibold text-brand-500">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" />
              Smart emergency response platform
            </div>
            <h1 className="text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Your Safety.
              <br />
              <span className="bg-gradient-to-r from-brand-400 via-brand-500 to-brand-700 bg-clip-text text-transparent">
                One Tap Away.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              An intelligent emergency alert system that connects you with trusted contacts through
              GPS-powered location sharing.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={isAuthenticated ? '/dashboard' : '/register'} className="btn btn-primary !px-6 !py-3.5">
                Get Started <ArrowRight size={17} />
              </Link>
              <Link to="/login" className="btn btn-ghost !px-6 !py-3.5">
                Login
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted">
              <span className="flex items-center gap-1.5"><CheckCircle2 size={14} className="text-emerald-500" /> No credit card needed</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 size={14} className="text-emerald-500" /> Mock SMS for testing</span>
            </div>
          </div>

          {/* Hero visual */}
          <div className="relative mx-auto w-full max-w-md animate-fade-up lg:max-w-none">
            <div className="glass relative z-10 overflow-hidden rounded-[2rem] p-6 shadow-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted">Emergency dashboard</p>
                  <p className="text-lg font-bold">Stay protected</p>
                </div>
                <span className="badge border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-current" /> All systems ready
                </span>
              </div>

              <div className="my-6 flex flex-col items-center">
                <div className="relative grid h-40 w-40 place-items-center">
                  <span className="absolute inset-0 rounded-full border border-brand-500/40" />
                  <span className="absolute inset-3 rounded-full border border-brand-500/25" />
                  <span className="absolute inset-6 rounded-full border border-brand-500/15" />
                  <div className="grid h-24 w-24 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-2xl font-black text-white shadow-[0_18px_45px_-12px_rgba(239,59,78,0.9)]">
                    SOS
                  </div>
                </div>
                <p className="mt-3 text-xs font-medium text-muted">Press and confirm to alert contacts</p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { icon: MapPinned, label: 'GPS', value: 'Live' },
                  { icon: ContactRound, label: 'Contacts', value: '05' },
                  { icon: MessageSquareText, label: 'SMS', value: 'Ready' },
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label} className="rounded-xl border border-theme p-3 text-center">
                    <Icon size={16} className="mx-auto text-brand-500" />
                    <p className="mt-1.5 text-sm font-bold">{value}</p>
                    <p className="text-[10px] uppercase tracking-wider text-faint">{label}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="glass absolute -left-6 -top-5 z-20 hidden animate-float items-center gap-2 rounded-2xl px-4 py-3 shadow-xl sm:flex">
              <LocateFixed size={17} className="text-sky-500" />
              <div>
                <p className="text-xs font-semibold">Location captured</p>
                <p className="text-[10px] text-muted">± 12 m accuracy</p>
              </div>
            </div>
            <div className="glass absolute -bottom-5 -right-4 z-20 hidden animate-float items-center gap-2 rounded-2xl px-4 py-3 shadow-xl [animation-delay:1.5s] sm:flex">
              <MessageSquareText size={17} className="text-emerald-500" />
              <div>
                <p className="text-xs font-semibold">Alert submitted</p>
                <p className="text-[10px] text-muted">3 contacts notified</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-y border-theme bg-[var(--surface)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-4 py-5 text-xs font-semibold uppercase tracking-widest text-faint">
          <span className="flex items-center gap-2"><LockKeyhole size={15} /> Supabase Auth + RLS</span>
          <span className="flex items-center gap-2"><Fingerprint size={15} /> Hashed Passwords</span>
          <span className="flex items-center gap-2"><ShieldCheck size={15} /> Role-Based Access</span>
          <span className="flex items-center gap-2"><Smartphone size={15} /> Mobile Ready</span>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-500">How it works</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Help, in four simple steps</h2>
          <p className="mt-3 text-muted">Designed for speed when every second counts.</p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <div key={step.title} className="glass card-hover relative p-6">
              <span className="absolute right-5 top-4 text-4xl font-black text-faint/25">0{index + 1}</span>
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-500/10 text-brand-500">
                <step.icon size={21} />
              </div>
              <h3 className="mt-5 text-base font-bold">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-y border-theme bg-[var(--surface)] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-500">Core features</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Everything you need to feel prepared</h2>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="glass card-hover flex gap-4 p-6">
                <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5 ${feature.color}`}>
                  <feature.icon size={21} />
                </div>
                <div>
                  <h3 className="text-base font-bold">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{feature.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why */}
      <section id="why" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-500">Why choose us</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
              Built for reliability, privacy and calm under pressure
            </h2>
            <p className="mt-4 text-muted">
              SOS Beacon is a focused student prototype that demonstrates a complete, secure alert
              pipeline — from the browser’s GPS sensor to verified SMS delivery status.
            </p>
            <ul className="mt-7 space-y-3">
              {WHY.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-500" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="glass p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <Sparkles size={22} className="text-brand-500" />
              <h3 className="text-lg font-bold">A note on safety</h3>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted">
              This project is an educational prototype. It is <strong className="text-[var(--text)]">not</strong> a
              replacement for official emergency services. In a real emergency, always call your local
              emergency number first and use this tool only as an additional way to share your location.
            </p>
            <Link to="/register" className="btn btn-primary mt-6 w-full">
              Create your safety profile <ChevronRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-20">
        <div className="glass relative mx-auto max-w-5xl overflow-hidden p-10 text-center sm:p-14">
          <div className="absolute -left-16 -top-16 h-52 w-52 rounded-full bg-brand-500/15 blur-3xl" />
          <div className="absolute -bottom-16 -right-16 h-52 w-52 rounded-full bg-sky-500/15 blur-3xl" />
          <div className="relative">
            <Siren className="mx-auto text-brand-500" size={36} />
            <h2 className="mt-5 text-3xl font-black tracking-tight sm:text-4xl">Be ready before you need it</h2>
            <p className="mx-auto mt-3 max-w-xl text-muted">
              Set up your trusted contacts today. It takes less than two minutes.
            </p>
            <Link to="/register" className="btn btn-primary mt-7 !px-7 !py-3.5">
              Get Started <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-theme bg-[var(--surface)]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
              A smart emergency alert and GPS location tracking system that keeps your trusted
              contacts one tap away.
            </p>
            <p className="mt-4 text-xs text-faint">
              Student project prototype — not a replacement for official emergency services.
            </p>
          </div>
          <div>
            <p className="text-sm font-bold">Platform</p>
            <div className="mt-4 space-y-2 text-sm text-muted">
              <a href="#how" className="block hover:text-brand-500">How it works</a>
              <a href="#features" className="block hover:text-brand-500">Features</a>
              <Link to="/register" className="block hover:text-brand-500">Create account</Link>
              <Link to="/login" className="block hover:text-brand-500">Login</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-bold">Get in touch</p>
            <div className="mt-4 space-y-2 text-sm text-muted">
              <p>Emergency response research</p>
              <p>Safety engineering project</p>
              <p className="pt-2 text-xs text-faint">Built with React & Node.js</p>
            </div>
          </div>
        </div>
        <div className="border-t border-theme px-4 py-5 text-center text-xs text-faint">
          © {new Date().getFullYear()} SOS Beacon. Educational prototype. Use responsibly.
        </div>
      </footer>
    </div>
  )
}
