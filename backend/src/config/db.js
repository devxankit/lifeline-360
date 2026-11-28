import mongoose from 'mongoose'
import { env } from './env.js'

/**
 * Connects to MONGODB_URI from backend/.env — the single place all data is
 * stored and read. If it is missing or unreachable the process exits, so the
 * API never runs against another database or without one.
 */
export async function connectDB() {
  if (!env.mongodbUri) {
    console.error('❌ MONGODB_URI is not set in backend/.env — refusing to start.')
    process.exit(1)
  }

  // Fail requests immediately instead of queueing them while disconnected.
  mongoose.set('bufferCommands', false)

  try {
    const conn = await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 10000 })
    console.log(`MongoDB connected: ${conn.connection.host} / database "${conn.connection.name}"`)
    return conn
  } catch (error) {
    console.error(`❌ MongoDB connection error: ${error.message}`)
    if (error.name === 'MongooseServerSelectionError') {
      console.error(
        '\n💡 Atlas → Network Access: add your current IP address, then restart.\n' +
          '   Also check the username/password in MONGODB_URI (special characters like @ must be URL-encoded, e.g. %40).\n'
      )
    }
    process.exit(1)
  }
}
