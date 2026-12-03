import mongoose from 'mongoose'
import { isProduction } from '../config/env.js'
import { seedDatabase } from './seed.js'
import { upsertAccount } from '../models/auth/accounts.js'
import Zone from '../models/content/Zone.js'
import { Medicine } from '../models/catalog/index.js'
import { Partner } from '../models/partners/index.js'
import DriverPresence from '../models/partners/DriverPresence.js'
import VendorItem from '../models/partners/VendorItem.js'
import { SERVICE_KEYS } from '../config/settingsRegistry.js'

/**
 * Development-only demo partner seeder (`npm run seed:demo`).
 * Runs the base seed first, then creates pre-approved demo drivers, pharmacies
 * (with stock for all active medicines), and caretakers in Bengaluru and New Delhi
 * so user <-> driver <-> partner flows connect immediately in local testing.
 */
export async function seedDemoPartners() {
  if (isProduction) throw new Error('Refusing to run demo partner seed in production')

  await seedDatabase()

  if (!(await Zone.exists({ city: 'Bengaluru' }))) {
    await Zone.create({
      name: 'Bengaluru — Central',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincodes: ['560001', '560038', '560069', '560071'],
      services: SERVICE_KEYS.map((s) => s.key),
      notes: 'Demo development zone matching user-app default Bengaluru addresses.',
    })
    console.log('✅ Demo zone created (Bengaluru — Central)')
  }

  const demoDrivers = [
    { phone: '+919000000002', name: 'Demo Driver (BLS)', type: 'bls', plate: 'KA01AB1234', city: 'Bengaluru', area: 'Indiranagar', location: { lat: 12.9716, lng: 77.6412 } },
    { phone: '+919000000012', name: 'Demo Driver (ALS)', type: 'als', plate: 'KA01AB5678', city: 'Bengaluru', area: 'Indiranagar', location: { lat: 12.972, lng: 77.642 } },
    { phone: '+919000000022', name: 'Demo Delhi Driver', type: 'bls', plate: 'DL01AA1234', city: 'New Delhi', area: 'Connaught Place', location: { lat: 28.6315, lng: 77.2167 } },
  ]

  for (const d of demoDrivers) {
    const user = await upsertAccount('driver', d.phone, { name: d.name, profileCompleted: true })
    const partner = await Partner.findOneAndUpdate(
      { user: user._id, role: 'driver' },
      {
        $set: {
          status: 'approved',
          displayName: d.name,
          city: d.city,
          area: d.area,
          profileCompleted: true,
          approvedAt: new Date(),
          details: { experienceYears: 5, languages: ['English', 'Hindi'], vehicle: { type: d.type, plate: d.plate, model: 'Force Traveller' } },
        },
      },
      { upsert: true, returnDocument: 'after' }
    )
    await DriverPresence.findOneAndUpdate(
      { user: user._id },
      {
        $set: {
          partner: partner._id,
          online: true,
          onlineSince: new Date(),
          ambulanceType: d.type,
          busyWith: null,
          location: d.location,
          locationAt: new Date(),
        },
      },
      { upsert: true }
    )
  }
  console.log('✅ Demo drivers approved & online: +919000000002 (BLS), +919000000012 (ALS), +919000000022 (Delhi)')

  const meds = await Medicine.find({ active: true }).lean()
  const demoVendors = [
    { phone: '+919000000003', name: 'Demo Pharmacy (Bengaluru)', city: 'Bengaluru', area: 'Indiranagar', pincode: '560038', location: { lat: 12.9716, lng: 77.6412 } },
    { phone: '+919000000023', name: 'Demo Pharmacy (Delhi)', city: 'New Delhi', area: 'Connaught Place', pincode: '110001', location: { lat: 28.6315, lng: 77.2167 } },
  ]

  for (const v of demoVendors) {
    const user = await upsertAccount('vendor', v.phone, { name: v.name, profileCompleted: true })
    await Partner.findOneAndUpdate(
      { user: user._id, role: 'vendor' },
      {
        $set: {
          status: 'approved',
          storeOpen: true,
          displayName: v.name,
          city: v.city,
          area: v.area,
          profileCompleted: true,
          approvedAt: new Date(),
          details: {
            ownerName: v.name,
            address: `12 Main Road, ${v.area}`,
            pincode: v.pincode,
            opensAt: '08:00',
            closesAt: '23:00',
            deliveryRadiusKm: 15,
            location: v.location,
          },
        },
      },
      { upsert: true }
    )
    for (const m of meds) {
      await VendorItem.findOneAndUpdate(
        { vendor: user._id, medicine: m.code },
        { $set: { price: m.price, stock: 50, lowStockAt: 5, inStock: true } },
        { upsert: true }
      )
    }
  }
  console.log(`✅ Demo pharmacies approved & stocked (${meds.length} medicines): +919000000003 (Bengaluru), +919000000023 (Delhi)`)

  const demoCaretakers = [
    { phone: '+919000000004', name: 'Demo Nurse (Bengaluru)', city: 'Bengaluru', area: 'Indiranagar', location: { lat: 12.9716, lng: 77.6412 } },
    { phone: '+919000000024', name: 'Demo Nurse (Delhi)', city: 'New Delhi', area: 'Connaught Place', location: { lat: 28.6315, lng: 77.2167 } },
  ]

  for (const c of demoCaretakers) {
    const user = await upsertAccount('caretaker', c.phone, { name: c.name, profileCompleted: true })
    await Partner.findOneAndUpdate(
      { user: user._id, role: 'caretaker' },
      {
        $set: {
          status: 'approved',
          available: true,
          availability: { schedule: {}, leaveDates: [] },
          displayName: c.name,
          city: c.city,
          area: c.area,
          profileCompleted: true,
          approvedAt: new Date(),
          details: {
            title: 'Registered nurse (GNM)',
            experienceYears: 5,
            languages: ['English', 'Hindi', 'Kannada'],
            skills: ['Vitals monitoring', 'Wound dressing', 'Elderly mobility'],
            services: [],
            location: c.location,
          },
        },
      },
      { upsert: true }
    )
  }
  console.log('✅ Demo caretakers approved & available: +919000000004 (Bengaluru), +919000000024 (Delhi)')
}

if (process.argv[1] && process.argv[1].endsWith('seedDemo.js')) {
  seedDemoPartners()
    .catch((err) => {
      console.error('❌ Demo seed error:', err.message)
      process.exitCode = 1
    })
    .finally(() => mongoose.disconnect())
}
