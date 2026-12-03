/** Straight-line distance in km between two { lat, lng } points (haversine). */
export function distanceKm(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return null
  const R = 6371
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Rough road time: straight-line km × 1.3 for roads, at 30 km/h city traffic. */
export const etaMinutes = (km) => (km == null ? null : Math.max(2, Math.round(((km * 1.3) / 30) * 60)))

export const isPoint = (p) =>
  p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180

const CITY_ALIASES = {
  bangalore: 'bengaluru',
  'new delhi': 'delhi',
  gurgaon: 'gurugram',
  bombay: 'mumbai',
  madras: 'chennai',
  calcutta: 'kolkata',
  mysore: 'mysuru',
  poona: 'pune',
}

export function normalizeCity(city) {
  const clean = String(city || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
  return CITY_ALIASES[clean] || clean
}

export function sameCity(a, b) {
  const x = normalizeCity(a)
  const y = normalizeCity(b)
  return Boolean(x && y && x === y)
}
