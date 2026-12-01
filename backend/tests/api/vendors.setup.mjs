// Approved pharmacies for the medicine test: V1 near + full stock, V2 near + partial, V3 far, V4 closed, V5 unapproved.
const mongoose = (await import('mongoose')).default
const { default: User } = await import('../../src/models/auth/User.js')
const { Partner } = await import('../../src/models/partners/index.js')
const { default: VendorItem } = await import('../../src/models/partners/VendorItem.js')
await mongoose.connect(process.env.MONGODB_URI)
const V = [
  ['+919700000001', 'V1 Near Full', { lat: 28.632, lng: 77.218 }, true, 'approved', ['m1', 'm2', 'm4']],
  ['+919700000002', 'V2 Near Part', { lat: 28.633, lng: 77.219 }, true, 'approved', ['m1']],
  ['+919700000003', 'V3 Far', { lat: 19.07, lng: 72.87 }, true, 'approved', ['m1', 'm2', 'm4']],
  ['+919700000004', 'V4 Closed', { lat: 28.632, lng: 77.218 }, false, 'approved', ['m1', 'm2', 'm4']],
  ['+919700000005', 'V5 Pending', { lat: 28.632, lng: 77.218 }, true, 'pending', ['m1', 'm2', 'm4']],
]
for (const [phone, name, location, open, status, meds] of V) {
  const user = await User.findOneAndUpdate({ phone }, { $setOnInsert: { phone, name, roles: ['vendor'] } }, { upsert: true, returnDocument: 'after' })
  await Partner.findOneAndUpdate({ user: user._id, role: 'vendor' }, { $set: { status, storeOpen: open, displayName: name, city: 'New Delhi', area: 'CP', profileCompleted: true, details: { shopName: name, pincode: '110001', location }, approvedAt: new Date() } }, { upsert: true })
  for (const m of meds) await VendorItem.findOneAndUpdate({ vendor: user._id, medicine: m }, { price: 30, stock: 50, inStock: true }, { upsert: true })
}
console.log('vendors ready')
await mongoose.disconnect()
