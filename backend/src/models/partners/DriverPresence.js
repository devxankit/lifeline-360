import mongoose from 'mongoose'

/**
 * A driver's live state: online or not, last GPS fix, current trip.
 * One document per driver, updated many times a minute while online.
 */
const driverPresenceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'DriverAccount', required: true, unique: true },
    partner: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true },
    online: { type: Boolean, default: false },
    ambulanceType: String,
    location: { lat: Number, lng: Number, heading: Number, accuracy: Number },
    locationAt: Date,
    /** Set while the driver has an offer on screen or a trip in progress. */
    busyWith: { type: mongoose.Schema.Types.ObjectId, ref: 'AmbulanceBooking', default: null },
    onlineSince: Date,
  },
  { timestamps: true }
)

driverPresenceSchema.index({ online: 1, ambulanceType: 1, busyWith: 1 })

export default mongoose.model('DriverPresence', driverPresenceSchema)
