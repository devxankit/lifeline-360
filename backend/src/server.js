import http from 'node:http'
import app from './app.js'
import { initSockets } from './sockets/index.js'
import { recoverDispatch, updateLocation } from './services/dispatch.service.js'
import { env, reportConfigWarnings } from './config/env.js'
import { verifyMailTransport } from './config/mailer.js'
import { connectDB } from './config/db.js'

reportConfigWarnings()
verifyMailTransport()
await connectDB()

// HTTP + Socket.IO on the same port (live dispatch, tracking, admin board).
const server = http.createServer(app)
initSockets(server, { onDriverLocation: updateLocation })
await recoverDispatch()

server.listen(env.port, () => {
  console.log(`Server running in ${env.nodeEnv} mode on port ${env.port}`)
  console.log(`Accepting requests from: ${env.clientUrls.join(', ')}`)
})

// Fail loudly instead of leaving the process in a broken state.
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err)
  server.close(() => process.exit(1))
})

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err)
  process.exit(1)
})
