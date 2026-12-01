// Approved caretakers for the nursing test.
const mongoose = (await import('mongoose')).default
const { default: User } = await import('../../src/models/auth/User.js')
const { Partner } = await import('../../src/models/partners/index.js')
await mongoose.connect(process.env.MONGODB_URI)
const C = [
  ['+919600000001', 'C1 Near All', { lat: 28.632, lng: 77.218 }, true, 'approved', [], {}],
  ['+919600000002', 'C2 Near ElderOnly', { lat: 28.633, lng: 77.219 }, true, 'approved', ['n1'], {}],
  ['+919600000003', 'C3 Far', { lat: 19.07, lng: 72.87 }, true, 'approved', [], {}],
  ['+919600000004', 'C4 Unavailable', { lat: 28.632, lng: 77.218 }, false, 'approved', [], {}],
  ['+919600000005', 'C5 Nights', { lat: 28.65, lng: 77.23 }, true, 'approved', [], { schedule: { sun: ['night'], mon: ['night'], tue: ['night'], wed: ['night'], thu: ['night'], fri: ['night'], sat: ['night'] } }],
  ['+919600000006', 'C6 Pending', { lat: 28.632, lng: 77.218 }, true, 'pending', [], {}],
]
for (const [phone, name, location, available, status, services, availability] of C) {
  const user = await User.findOneAndUpdate({ phone }, { $setOnInsert: { phone, name, roles: ['caretaker'] } }, { upsert: true, returnDocument: 'after' })
  await Partner.findOneAndUpdate({ user: user._id, role: 'caretaker' }, { $set: { status, available, availability: { schedule: availability.schedule || {}, leaveDates: [] }, displayName: name, city: 'New Delhi', area: 'CP', profileCompleted: true, details: { title: 'Registered nurse (GNM)', experienceYears: 5, languages: ['Hindi', 'English'], services, location }, approvedAt: new Date() } }, { upsert: true })
}
console.log('caretakers ready')
await mongoose.disconnect()
