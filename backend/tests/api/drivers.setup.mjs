// Creates approved driver partners for the dispatch test (KYC itself is covered by p4.mjs).
const mongoose = (await import('mongoose')).default
const { default: User } = await import('../../src/models/auth/User.js')
const { Partner } = await import('../../src/models/partners/index.js')
await mongoose.connect(process.env.MONGODB_URI)
const drivers = [
  ['+919800000001', 'Asha Near', 'als', 'DL01AA0001'],
  ['+919800000002', 'Bala Mid', 'als', 'DL01AA0002'],
  ['+919800000003', 'Chand Far', 'als', 'DL01AA0003'],
  ['+919800000004', 'Dev BLS', 'bls', 'DL01AA0004'],
  ['+919800000005', 'Esha Unapproved', 'als', 'DL01AA0005'],
]
for (const [phone, name, type, plate] of drivers) {
  const user = await User.findOneAndUpdate({ phone }, { $setOnInsert: { phone, name, roles: ['driver'] } }, { upsert: true, new: true })
  await Partner.findOneAndUpdate(
    { user: user._id, role: 'driver' },
    { $set: { status: name.includes('Unapproved') ? 'pending' : 'approved', displayName: name, city: 'New Delhi', profileCompleted: true, details: { vehicle: { type, plate, model: 'Force Traveller' } }, approvedAt: new Date() } },
    { upsert: true }
  )
}
console.log('drivers ready')
await mongoose.disconnect()
