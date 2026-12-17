import Spinner from '../common/Spinner'

export default function SOSButton({ onClick, disabled = false, loading = false, compact = false }) {
  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || loading}
        className="group flex w-full items-center gap-4 rounded-2xl border border-brand-500/30 bg-brand-500/8 p-4 text-left transition hover:bg-brand-500/14"
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-500 text-white shadow-lg shadow-brand-500/40 transition group-hover:scale-105">
          {loading ? <Spinner size={20} /> : <span className="text-lg font-black">SOS</span>}
        </span>
        <span>
          <span className="block text-sm font-bold">Send emergency alert</span>
          <span className="block text-xs text-muted">Press to start the SOS workflow</span>
        </span>
      </button>
    )
  }

  return (
    <div className="sos-wrap">
      <span className="sos-ring" />
      <span className="sos-ring" />
      <span className="sos-ring" />
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || loading}
        className="sos-core"
        aria-label="Send SOS emergency alert"
      >
        {loading ? (
          <Spinner size={54} />
        ) : (
          <span className="flex flex-col items-center leading-none">
            <span className="text-4xl font-black tracking-tight sm:text-5xl">SOS</span>
            <span className="mt-2 text-[10px] font-bold uppercase tracking-[0.28em] text-white/85">
              Press for help
            </span>
          </span>
        )}
      </button>
    </div>
  )
}
