export default function MapEmbed({ latitude, longitude, title = 'Emergency location', className = '' }) {
  if (!latitude || !longitude) return null
  const src = `https://www.google.com/maps?q=${Number(latitude)},${Number(longitude)}&z=15&output=embed`
  return (
    <div className={`map-frame ${className}`}>
      <iframe
        title={title}
        src={src}
        width="100%"
        height="100%"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="block h-full w-full min-h-[220px] border-0"
      />
    </div>
  )
}
