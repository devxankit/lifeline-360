import mongoose from 'mongoose'

/** GET /api/health — liveness: the process is up (no dependencies checked). */
export function getHealth(req, res) {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  })
}

/**
 * GET /api/health/ready — readiness for load balancers and uptime monitors:
 * 503 while the database is unreachable or the server is shutting down.
 */
export async function getReady(req, res) {
  const shuttingDown = Boolean(req.app.get('shuttingDown'))
  let db = mongoose.connection.readyState === 1
  if (db) {
    db = await Promise.race([mongoose.connection.db.admin().ping().then(() => true), new Promise((r) => setTimeout(() => r(false), 2000))]).catch(() => false)
  }
  const ready = db && !shuttingDown
  res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'not_ready', database: db ? 'up' : 'down', shuttingDown })
}
