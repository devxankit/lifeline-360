/**
 * Blocks MongoDB operator injection (Phase 11). Request bodies are JSON, so a
 * client could send { "phone": { "$ne": null } } to a handler that forgets to
 * validate. Keys starting with "$" are removed everywhere. (Dotted keys are
 * left alone: settings keys such as "ops.ambulanceRequestSeconds" use them,
 * and every handler validates its fields with a schema.)
 * Query strings are parsed as plain strings (app.set('query parser', 'simple')),
 * so ?status[$ne]=x arrives as the literal key "status[$ne]" and is ignored.
 */
const BAD_KEY = /^\$/

function clean(value, depth = 0) {
  if (depth > 20 || value == null || typeof value !== 'object') return value
  if (Buffer.isBuffer(value)) return value
  if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1))
  for (const key of Object.keys(value)) {
    if (BAD_KEY.test(key)) delete value[key]
    else value[key] = clean(value[key], depth + 1)
  }
  return value
}

export function sanitizeRequest(req, res, next) {
  if (req.body && typeof req.body === 'object') clean(req.body)
  next()
}

export const _clean = clean // for tests
