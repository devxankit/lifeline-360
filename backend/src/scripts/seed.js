import mongoose from 'mongoose'
import { env, isProduction } from '../config/env.js'
import { DEFAULT_ROLES } from '../config/permissions.js'
import AdminRole from '../models/auth/AdminRole.js'
import AdminUser from '../models/auth/AdminUser.js'
import User from '../models/auth/User.js'
import Faq from '../models/content/Faq.js'
import LegalPage from '../models/content/LegalPage.js'
import Zone from '../models/content/Zone.js'
import { SERVICE_KEYS } from '../config/settingsRegistry.js'
import { readFileSync } from 'node:fs'
import { CATALOG } from '../config/catalogRegistry.js'
import { KycDocType } from '../models/partners/index.js'
import { CommissionRule } from '../models/finance/index.js'

/** The website's original FAQs and legal pages (exported by frontend/scripts/exportContent.js). */
const websiteContent = JSON.parse(readFileSync(new URL('./seed-data/website-content.json', import.meta.url), 'utf8'))
/** Starter catalogue: the User app's demo data + the website's hospital directory and membership plans. */
const catalogSeed = JSON.parse(readFileSync(new URL('./seed-data/catalog.json', import.meta.url), 'utf8'))

/**
 * Idempotent: safe to run on every deploy.
 *  - Creates missing default admin roles (never overwrites ones edited in the panel).
 *  - Creates the first Super Admin from SEED_ADMIN_* if none exists.
 *  - Loads the website's FAQs and legal pages, a starter zone and the starter
 *    catalogue, only when those collections are empty (so edits made in the admin panel are never overwritten).
 *  - Development only: demo app accounts for each app.
 */
export async function seedDatabase() {
  if (!env.mongodbUri) throw new Error("MONGODB_URI is not set in backend/.env")
  await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 10000 })
  console.log('🌱 Connected to MongoDB for seeding')

  for (const role of DEFAULT_ROLES) {
    const result = await AdminRole.updateOne({ key: role.key }, { $setOnInsert: role }, { upsert: true })
    if (result.upsertedCount) console.log(`✅ Role created: ${role.name}`)
  }

  const superRole = await AdminRole.findOne({ key: 'super_admin' })
  const hasSuperAdmin = await AdminUser.exists({ role: superRole._id })
  if (!hasSuperAdmin) {
    const { name, email, password } = env.seedAdmin
    if (isProduction && password === 'Admin@123456') {
      throw new Error('Set SEED_ADMIN_PASSWORD before seeding production')
    }
    await AdminUser.create({ name, email, password, role: superRole._id })
    console.log(`✅ Super Admin created: ${email}  (change the password after first sign-in)`)
  } else {
    console.log('ℹ️  Super Admin already exists — left unchanged')
  }

  if (!(await Faq.exists({ audience: 'web' }))) {
    let order = 0
    const docs = websiteContent.faqCategories.flatMap((cat) =>
      cat.items.map((item) => ({
        audience: 'web',
        category: cat.id,
        categoryLabel: cat.label,
        question: item.q,
        answer: item.a,
        featured: Boolean(item.featured),
        services: item.services || [],
        sortOrder: (order += 10),
      }))
    )
    await Faq.insertMany(docs)
    console.log(`✅ Website FAQs loaded: ${docs.length}`)
  }

  for (const page of websiteContent.legal) {
    const result = await LegalPage.updateOne({ slug: page.slug }, { $setOnInsert: page }, { upsert: true })
    if (result.upsertedCount) console.log(`✅ Legal page loaded: ${page.title}`)
  }

  if (!(await Zone.exists({}))) {
    await Zone.create({
      name: 'New Delhi — Central',
      city: 'New Delhi',
      state: 'Delhi',
      pincodes: ['110001', '110002', '110003', '110005', '110055'],
      services: SERVICE_KEYS.map((s) => s.key),
      notes: 'Starter zone — edit or replace in Admin → Zones & service areas.',
    })
    console.log('✅ Starter zone created (New Delhi — Central)')
  }

  for (const [key, items] of Object.entries(catalogSeed)) {
    const { Model, schema, label } = CATALOG[key]
    if (await Model.exists({})) continue
    await Model.insertMany(items.map((item) => schema.parse(item)))
    console.log(`✅ Catalogue loaded: ${items.length} × ${label.toLowerCase()}`)
  }

  if (!(await KycDocType.exists({}))) {
    const docs = JSON.parse(readFileSync(new URL('./seed-data/kyc-doc-types.json', import.meta.url), 'utf8'))
    await KycDocType.insertMany(docs)
    console.log(`✅ KYC document types loaded: ${docs.length}`)
  }
  // Certificates can be sent with just their number. Only fills types never set, so a choice
  // made later in Admin → Document types is kept. Photo-only types (profile/shop photo) are left out.
  const PHOTO_OPTIONAL = {
    driver: ['dl', 'rc', 'insurance', 'puc', 'first_aid', 'police'],
    caretaker: ['cert', 'id', 'police'],
    vendor: ['dl', 'gst', 'pharmacist', 'id'],
  }
  for (const [role, codes] of Object.entries(PHOTO_OPTIONAL)) {
    const r = await KycDocType.updateMany({ role, code: { $in: codes }, photoOptional: { $exists: false } }, { $set: { photoOptional: true } })
    if (r.modifiedCount) console.log(`✅ Photo made optional on ${r.modifiedCount} ${role} document types`)
  }

  // Phase 9: doctors saved before consulting hours existed get the defaults stored,
  // so the admin form shows them (saving an empty "days" field would remove all slots).
  const DoctorModel = CATALOG.doctors.Model
  for (const [field, value] of Object.entries({ consultDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'], consultHours: '10:00-13:00, 17:00-20:00', slotMinutes: 15, offersVideo: true })) {
    await DoctorModel.updateMany({ [field]: { $exists: false } }, { $set: { [field]: value } })
  }
  console.log('✓ Doctor consulting hours filled in where missing')

  // Default platform commission per service (edit in Admin → Pricing & commission).
  for (const [service, percent] of Object.entries({ ambulance: 20, medicine: 15, nursing: 15, lab: 20, doctor: 20 })) {
    const r = await CommissionRule.updateOne({ service, partner: null }, { $setOnInsert: { service, partner: null, percent } }, { upsert: true })
    if (r.upsertedCount) console.log(`✅ Commission rule: ${service} ${percent}%`)
  }

  if (!isProduction) {
    const demo = [
      { phone: '+919000000001', name: 'Demo Customer', roles: ['customer'] },
      { phone: '+919000000002', name: 'Demo Driver', roles: ['driver'] },
      { phone: '+919000000003', name: 'Demo Vendor', roles: ['vendor'] },
      { phone: '+919000000004', name: 'Demo Caretaker', roles: ['caretaker'] },
    ]
    for (const user of demo) {
      await User.updateOne({ phone: user.phone }, { $setOnInsert: { ...user, profileCompleted: true } }, { upsert: true })
    }
    console.log('✅ Demo app accounts: +91 90000 0000[1-4] (customer, driver, vendor, caretaker)')
  }

  console.log('🎉 Seeding complete')
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seedDatabase()
    .catch((err) => {
      console.error('❌ Seeding error:', err.message)
      process.exitCode = 1
    })
    .finally(() => mongoose.disconnect())
}
