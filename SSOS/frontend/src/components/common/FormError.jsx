import { AlertCircle } from 'lucide-react'

export default function FormError({ error }) {
  if (!error) return null
  return (
    <div className="rounded-xl border border-brand-500/30 bg-brand-500/8 p-3 text-sm text-brand-500">
      <div className="flex items-start gap-2">
        <AlertCircle size={16} className="mt-0.5 shrink-0" />
        <div>
          <p className="font-medium">{error.message}</p>
          {error.details?.length > 0 && (
            <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-xs opacity-90">
              {error.details.map((detail) => (
                <li key={`${detail.field}-${detail.message}`}>
                  {detail.field}: {detail.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
