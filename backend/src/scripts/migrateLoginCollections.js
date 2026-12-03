/**
 * Moves app accounts from the old shared `users` collection into one
 * collection per login (see models/auth/accounts.js):
 *
 *   node src/scripts/migrateLoginCollections.js                  # dry run: report only
 *   node src/scripts/migrateLoginCollections.js --apply          # copy + tag sessions/tickets + verify
 *   node src/scripts/migrateLoginCollections.js --apply --retire-legacy
 *       # …and, only if verification is clean, rename `users` to `legacy_users_<date>`
 *
 * Each old user document is copied once per login role it had (from its
 * `roles`, plus any Partner profile it owns), keeping the same `_id`, so every
 * booking, ledger entry, KYC profile and wallet keeps pointing at it. Safe to
 * re-run: it never overwrites an account that already exists in a login
 * collection. Back up first: `npm run backup`.
 */
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import { ACCOUNT_COLLECTIONS, APP_ACCOUNT_ROLES, APP_ROLES, accountModel } from '../models/auth/accounts.js'

const args = new Set(process.argv.slice(2))
const APPLY = args.has('--apply')
const RETIRE = args.has('--retire-legacy')

const PROFILE_FIELDS = ['phone', 'name', 'email', 'gender', 'dob', 'bloodGroup', 'avatarUrl', 'language', 'status', 'blockedReason', 'profileCompleted', 'lastLoginAt', 'createdAt', 'updatedAt']

/** Every field that points at an app account, and the login collection it must resolve in. */
const REFERENCES = [
  ['ambulancebookings', 'customer', 'customer'],
  ['ambulancebookings', 'driver', 'driver'],
  ['ambulancebookings', 'offer.driver', 'driver'],
  ['ambulancebookings', 'offers.driver', 'driver'],
  ['medicineorders', 'customer', 'customer'],
  ['medicineorders', 'vendor', 'vendor'],
  ['medicineorders', 'offer.vendor', 'vendor'],
  ['medicineorders', 'offers.vendor', 'vendor'],
  ['nursingbookings', 'customer', 'customer'],
  ['nursingbookings', 'caretaker', 'caretaker'],
  ['nursingbookings', 'preferredCaretaker', 'caretaker'],
  ['nursingbookings', 'offer.caretaker', 'caretaker'],
  ['nursingbookings', 'offers.caretaker', 'caretaker'],
  ['labbookings', 'customer', 'customer'],
  ['labbookings', 'labUser', 'lab'],
  ['doctorappointments', 'customer', 'customer'],
  ['bloodrequests', 'customer', 'customer'],
  ['memberships', 'customer', 'customer'],
  ['payments', 'customer', 'customer'],
  ['couponredemptions', 'customer', 'customer'],
  ['driverpresences', 'user', 'driver'],
  ['vendoritems', 'vendor', 'vendor'],
  ['medicines', 'addedBy', 'vendor'],
]

const today = () => new Date().toISOString().slice(0, 10).replace(/-/g, '')

async function main() {
  await connectDB()
  const db = mongoose.connection.db
  const hasUsers = (await db.listCollections({ name: 'users' }).toArray()).length > 0
  console.log(`\n${APPLY ? 'APPLYING' : 'DRY RUN (add --apply to write)'} on database "${db.databaseName}"\n`)

  for (const role of APP_ROLES) await accountModel(role).createIndexes()

  /* ---------------------------------------------------------- 1. accounts */
  const plan = Object.fromEntries(APP_ROLES.map((r) => [r, { copy: 0, exists: 0, conflict: 0 }]))
  const personRoles = new Map() // person id → Set(roles), for tagging sessions / tickets
  const problems = []

  if (hasUsers) {
    const partnerRoles = new Map()
    for (const p of await db.collection('partners').find({}, { projection: { user: 1, role: 1 } }).toArray()) {
      const k = String(p.user)
      partnerRoles.set(k, (partnerRoles.get(k) || new Set()).add(p.role))
    }

    for (const u of await db.collection('users').find().toArray()) {
      const roles = new Set((u.roles || []).filter((r) => APP_ROLES.includes(r)))
      for (const r of partnerRoles.get(String(u._id)) || []) roles.add(r)
      if (!roles.size) roles.add('customer') // the old default role
      personRoles.set(String(u._id), roles)

      for (const role of roles) {
        const coll = db.collection(ACCOUNT_COLLECTIONS[role])
        if (await coll.findOne({ _id: u._id }, { projection: { _id: 1 } })) {
          plan[role].exists++
          continue
        }
        const samePhone = await coll.findOne({ phone: u.phone }, { projection: { _id: 1 } })
        if (samePhone) {
          plan[role].conflict++
          problems.push(`${role}: phone ${u.phone} already has a different account (${samePhone._id}) — old user ${u._id} not copied`)
          continue
        }
        plan[role].copy++
        if (APPLY) {
          const doc = { _id: u._id, role, loginCount: 0 }
          for (const f of PROFILE_FIELDS) if (u[f] !== undefined) doc[f] = u[f]
          await coll.insertOne(doc)
        }
      }
    }
  } else {
    console.log('No legacy `users` collection — nothing to copy.')
  }

  console.log('Accounts per login collection:')
  for (const role of APP_ROLES) console.log(`  ${ACCOUNT_COLLECTIONS[role].padEnd(26)} copy ${plan[role].copy}, already there ${plan[role].exists}, phone conflicts ${plan[role].conflict}`)

  /* ------------------------------------------- 2. sessions + support tickets */
  // Which login an old session / ticket belongs to. Partner app: the person's vendor or caretaker login.
  const roleFor = async (app, personId) => {
    const options = APP_ACCOUNT_ROLES[app] || []
    if (options.length === 1) return options[0]
    const roles = personRoles.get(String(personId))
    if (roles) return options.find((r) => roles.has(r)) || ''
    for (const r of options) if (await accountModel(r).exists({ _id: personId })) return r
    return ''
  }

  let tokens = 0
  let tokensUnknown = 0
  for (const t of await db.collection('refreshtokens').find({ subjectType: 'user', $or: [{ account: { $exists: false } }, { account: '' }] }, { projection: { subject: 1, app: 1 } }).toArray()) {
    const account = await roleFor(t.app, t.subject)
    if (!account) {
      tokensUnknown++
      if (APPLY) await db.collection('refreshtokens').updateOne({ _id: t._id }, { $set: { revokedAt: new Date() } })
      continue
    }
    tokens++
    if (APPLY) await db.collection('refreshtokens').updateOne({ _id: t._id }, { $set: { account } })
  }
  console.log(`\nSessions tagged with their login: ${tokens} (unmatched, revoked: ${tokensUnknown})`)

  let tickets = 0
  for (const t of await db.collection('supporttickets').find({ account: { $exists: false } }, { projection: { user: 1, app: 1 } }).toArray()) {
    const account = (await roleFor(t.app, t.user)) || 'customer'
    tickets++
    if (APPLY) await db.collection('supporttickets').updateOne({ _id: t._id }, { $set: { account } })
  }
  console.log(`Support tickets tagged with their login: ${tickets}`)

  /* -------------------------------------------------------- 3. verification */
  if (APPLY) {
    console.log('\nVerifying every account reference resolves in the right login collection…')
    const exists = async (role, id) => Boolean(await db.collection(ACCOUNT_COLLECTIONS[role]).findOne({ _id: id }, { projection: { _id: 1 } }))

    const check = async (collection, path, role) => {
      const ids = new Set()
      const [head, tail] = path.split('.')
      for (const doc of await db.collection(collection).find({ [path]: { $type: 'objectId' } }, { projection: { [path]: 1 } }).toArray()) {
        const v = doc[head]
        const vals = Array.isArray(v) ? v.map((x) => (tail ? x?.[tail] : x)) : [tail ? v?.[tail] : v]
        for (const id of vals) if (id instanceof mongoose.Types.ObjectId) ids.add(String(id))
      }
      let missing = 0
      for (const id of ids) if (!(await exists(role, new mongoose.Types.ObjectId(id)))) missing++
      if (missing) problems.push(`${collection}.${path}: ${missing} of ${ids.size} id(s) not found in ${ACCOUNT_COLLECTIONS[role]}`)
      return { ids: ids.size, missing }
    }

    for (const [collection, path, role] of REFERENCES) {
      const r = await check(collection, path, role)
      if (r.ids) console.log(`  ${`${collection}.${path}`.padEnd(34)} → ${ACCOUNT_COLLECTIONS[role].padEnd(24)} ${r.ids - r.missing}/${r.ids} ok`)
    }
    // Partner profiles, ledger entries and payouts carry their own role.
    for (const collection of ['partners', 'ledgerentries', 'payouts']) {
      let ok = 0
      let bad = 0
      for (const d of await db.collection(collection).find({}, { projection: { user: 1, role: 1 } }).toArray()) {
        if (APP_ROLES.includes(d.role) && (await exists(d.role, d.user))) ok++
        else {
          bad++
          problems.push(`${collection} ${d._id}: user ${d.user} not found in ${ACCOUNT_COLLECTIONS[d.role] || `(unknown role ${d.role})`}`)
        }
      }
      if (ok + bad) console.log(`  ${`${collection}.user (by role)`.padEnd(34)} → its role's collection    ${ok}/${ok + bad} ok`)
    }
    // Every old user is now in at least one login collection, and its phone in each.
    if (hasUsers) {
      let lost = 0
      for (const u of await db.collection('users').find({}, { projection: { phone: 1 } }).toArray()) {
        let found = 0
        for (const role of APP_ROLES) if (await db.collection(ACCOUNT_COLLECTIONS[role]).findOne({ _id: u._id, phone: u.phone }, { projection: { _id: 1 } })) found++
        if (!found) {
          lost++
          problems.push(`old user ${u._id} (${u.phone}) is in no login collection`)
        }
      }
      console.log(`  every old user present in a login collection: ${lost ? `NO — ${lost} missing` : 'yes'}`)
    }
  }

  if (problems.length) {
    console.log(`\n⚠️  ${problems.length} problem(s):`)
    for (const p of problems) console.log(`  - ${p}`)
  } else {
    console.log(`\n✅ No problems found.`)
  }

  /* ------------------------------------------------------- 4. retire legacy */
  if (RETIRE) {
    if (!APPLY) console.log('\n--retire-legacy needs --apply.')
    else if (problems.length) console.log('\nNot retiring `users`: fix the problems above first.')
    else if (!hasUsers) console.log('\n`users` already retired.')
    else {
      const name = `legacy_users_${today()}`
      await db.collection('users').rename(name)
      console.log(`\nRenamed \`users\` → \`${name}\` (kept as a backup; nothing reads it). Drop it once you are happy.`)
    }
  }
  process.exitCode = problems.length ? 1 : 0
}

main()
  .catch((err) => {
    console.error('❌ Migration failed:', err)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
