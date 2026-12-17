import { AlertCircle, Crosshair, ExternalLink, MapPin, RefreshCw, Satellite } from 'lucide-react'
import LiveMap from '../common/LiveMap'
import Spinner from '../common/Spinner'
import { useSOS } from '../../context/SOSContext'
import { getAccuracyLevel, isValidAccuracy } from '../../utils/gpsAccuracy'

function Info({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-theme px-3 py-2.5">
      <Icon size={16} className="shrink-0 text-brand-500" />
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wider text-faint">{label}</p>
        <p className="truncate text-sm font-semibold">{value}</p>
      </div>
    </div>
  )
}

export default function LocationPanel({ showMap = true }) {
  const { location, status, error, requestLocation, supported } = useSOS()

  return (
    <section className="glass card-hover p-5 sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MapPin size={18} className="text-brand-500" />
          <h2 className="text-sm font-bold uppercase tracking-wider">Current GPS location</h2>
        </div>
        <button
          type="button"
          onClick={() => requestLocation().catch(() => {})}
          disabled={status === 'locating' || !supported}
          className="btn btn-ghost !px-3 !py-2 !text-xs"
        >
          {status === 'locating' ? <Spinner size={14} /> : <RefreshCw size={14} />}
          Refresh
        </button>
      </div>

      {status === 'error' && error && (
        <div className="mb-4 flex gap-2 rounded-xl border border-brand-500/30 bg-brand-500/8 p-3 text-xs text-brand-500">
          <AlertCircle size={16} className="shrink-0" /> {error}
        </div>
      )}

      {status === 'unsupported' && (
        <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/8 p-3 text-xs text-amber-500">
          This browser or device does not expose the Geolocation API. You can still use manual SOS,
          but you will need to share your location with contacts another way.
        </div>
      )}

      {!location && status !== 'locating' && (
        <div className="rounded-2xl border border-dashed border-theme px-4 py-8 text-center">
          <Crosshair className="mx-auto text-faint" size={28} />
          <p className="mt-3 text-sm font-medium">No location captured yet</p>
          <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
            Press “Refresh” or send an SOS to request GPS permission and capture your position.
          </p>
        </div>
      )}

      {status === 'locating' && (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <Spinner size={32} />
          <p className="text-sm text-muted">Requesting location permission…</p>
        </div>
      )}

      {location && (
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-3">
            <Info
              icon={Crosshair}
              label="Latitude"
              value={location.latitude.toFixed(6)}
            />
            <Info
              icon={Crosshair}
              label="Longitude"
              value={location.longitude.toFixed(6)}
            />
            <Info
              icon={Satellite}
              label="Accuracy"
              value={
                isValidAccuracy(location.accuracy)
                  ? `± ${Math.round(location.accuracy)} m · ${getAccuracyLevel(location.accuracy).label}`
                  : 'Unknown'
              }
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-theme px-3 py-2.5 text-xs">
            <span className="text-muted">
              Last updated: {new Date(location.timestamp).toLocaleString()}
            </span>
            <a
              href={location.mapLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-brand-500 hover:underline"
            >
              Open in Google Maps <ExternalLink size={13} />
            </a>
          </div>

          {showMap && (
            <LiveMap
              latitude={location.latitude}
              longitude={location.longitude}
              live
              className="h-56 sm:h-64"
            />
          )}
        </div>
      )}
    </section>
  )
}
