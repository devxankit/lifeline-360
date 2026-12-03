// Maps helpers and the no-key fallback (no network): node --test tests/unit
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { env } from '../../src/config/env.js'
import {
  addressLocation,
  autocomplete,
  computeRoute,
  decodePolyline,
  distanceToPathM,
  geocode,
  pathLengthM,
  remainingAlongPathM,
  routeMatrix,
} from '../../src/services/maps.service.js'
import { estimateFare } from '../../src/services/dispatch.service.js'

test('decodes Google’s documented example polyline', () => {
  const pts = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')
  assert.deepEqual(pts, [
    { lat: 38.5, lng: -120.2 },
    { lat: 40.7, lng: -120.95 },
    { lat: 43.252, lng: -126.453 },
  ])
})

test('distance left along a path and distance off it', () => {
  // ~1.1 km due north in two equal steps.
  const path = [
    { lat: 12.97, lng: 77.6 },
    { lat: 12.975, lng: 77.6 },
    { lat: 12.98, lng: 77.6 },
  ]
  const total = pathLengthM(path)
  assert.ok(Math.abs(total - 1105) < 5, `total ${total}`)
  const half = remainingAlongPathM({ lat: 12.975, lng: 77.6 }, path)
  assert.ok(Math.abs(half - total / 2) < 5, `half ${half}`)
  assert.ok(remainingAlongPathM(path[2], path) < 1)
  // 0.001° east ≈ 108 m off the route.
  const off = distanceToPathM({ lat: 12.974, lng: 77.601 }, path)
  assert.ok(off > 100 && off < 115, `off ${off}`)
})

test('road fares skip the ×1.3 straight-line factor', () => {
  const type = { baseFare: 500, perKm: 20, fareMin: 0, fareMax: 0 }
  assert.equal(estimateFare(type, 10).estimate, 760)
  assert.equal(estimateFare(type, 10, { byRoad: true }).estimate, 700)
})

test('without a key every call degrades instead of failing', async () => {
  const saved = env.maps.googleApiKey
  env.maps.googleApiKey = ''
  try {
    const a = { lat: 12.97, lng: 77.6 }
    const b = { lat: 12.98, lng: 77.6 }
    const r = await computeRoute(a, b)
    assert.equal(r.source, 'estimate')
    assert.equal(r.polyline, null)
    assert.ok(r.distanceMeters > 1000 && r.durationSec >= 120)
    assert.equal(await computeRoute(a, null), null)
    const m = await routeMatrix([a, null], b)
    assert.equal(m[0].source, 'estimate')
    assert.equal(m[1], null)
    assert.deepEqual(await autocomplete('Indiranagar'), [])
    assert.equal(await geocode('Indiranagar, Bengaluru'), null)
    // Booking addresses keep their own point; without one (and no key) they stay unplaced.
    assert.deepEqual(await addressLocation({ line: 'x', location: { lat: 12.9, lng: 77.6, extra: 1 } }), { lat: 12.9, lng: 77.6 })
    assert.equal(await addressLocation({ line: '12th Main', city: 'Bengaluru' }), undefined)
  } finally {
    env.maps.googleApiKey = saved
  }
})
