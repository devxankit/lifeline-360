// Phase 9 test data: membership plan prices (null in the seed until launch).
const mongoose = (await import('mongoose')).default
const { MembershipPlan } = await import('../../src/models/catalog/index.js')
await mongoose.connect(process.env.MONGODB_URI)
await MembershipPlan.updateOne({ code: 'monthly' }, { price: 199, familyMembers: 3 })
await MembershipPlan.updateOne({ code: 'annual' }, { price: 1999, familyMembers: 5 })
console.log('plans priced')
await mongoose.disconnect()
