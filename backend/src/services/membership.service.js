import crypto from 'node:crypto'
import Membership from '../models/finance/Membership.js'
import { MembershipPlan } from '../models/catalog/index.js'
import { getSetting } from './settings.service.js'
import { emitToUser } from '../sockets/index.js'
import { ApiError } from '../utils/ApiError.js'
import { notify } from './notify.service.js'

/**
 * Memberships (Phase 9). Buy or renew a plan from the catalogue (Admin →
 * Membership); it activates when paid. Members get a percentage off lab tests
 * and doctor consultations (Admin → Settings → Membership).
 */

const DISCOUNT_KEY = { lab: 'membership.labDiscountPercent', doctor: 'membership.consultDiscountPercent' }

/** The customer's membership that is active right now (expired ones are marked on the way). */
export async function activeMembership(customerId) {
  if (!customerId) return null
  const now = new Date()
  await Membership.updateMany({ customer: customerId, status: 'active', validTill: { $lt: now } }, { status: 'expired' })
  return Membership.findOne({ customer: customerId, status: 'active', startsAt: { $lte: now }, validTill: { $gte: now } }).sort({ validTill: -1 })
}

/** Rupees off for members on this service (0 for non-members or services without a member price). */
export async function memberDiscount(customerId, service, amount) {
  const key = DISCOUNT_KEY[service]
  if (!key || !amount) return 0
  const pct = Number(await getSetting(key)) || 0
  if (!pct || !(await activeMembership(customerId))) return 0
  return Math.floor((amount * pct) / 100)
}

export function membershipOut(m) {
  if (!m) return null
  return {
    id: m._id,
    memberId: m.memberId,
    plan: m.plan,
    status: m.status,
    startsAt: m.startsAt,
    validTill: m.validTill,
    autoRenew: m.autoRenew,
    members: m.members,
    payment: m.payment?.status ? { status: m.payment.status, amount: m.payment.amount } : null,
    createdAt: m.createdAt,
  }
}

async function newMemberId() {
  for (let i = 0; i < 10; i++) {
    const id = `LL-MEM-${crypto.randomInt(100000, 1000000)}`
    if (!(await Membership.exists({ memberId: id }))) return id
  }
  throw new ApiError(500, 'Could not create a member ID')
}

/** Starts a purchase or renewal; the app then pays for it (service "membership"). */
export async function startMembership(customerId, { plan: planCode, members = [], autoRenew = false }) {
  if ((await getSetting('service.membership.enabled')) === false) throw new ApiError(503, 'Memberships are paused right now.', { code: 'SERVICE_OFF' })
  const plan = await MembershipPlan.findOne({ code: planCode, active: true }).lean()
  if (!plan) throw ApiError.validation('Please correct the highlighted fields.', { plan: 'Choose a plan' })
  if (plan.price == null) throw new ApiError(409, 'Membership prices are announced at launch.', { code: 'PRICE_NOT_SET' })
  const extra = Math.max(0, (plan.familyMembers || 1) - 1)
  if (members.length > extra) throw ApiError.validation('Please correct the highlighted fields.', { members: extra ? `This plan covers up to ${extra} family members` : 'This plan covers only you' })
  const current = await activeMembership(customerId)
  // Drop any unpaid attempt so only one pending purchase exists.
  await Membership.deleteMany({ customer: customerId, status: 'pending' })
  return Membership.create({
    customer: customerId,
    memberId: current?.memberId ? `${current.memberId}-R${Date.now().toString(36)}` : await newMemberId(),
    plan: { code: plan.code, name: plan.name, price: plan.price, durationDays: plan.durationDays, familyMembers: plan.familyMembers || 1 },
    members: members.length ? members : current?.members ?? [],
    autoRenew,
    renewalOf: current?._id,
  })
}

/** Payment confirmed: activate (or extend the current membership for a renewal). */
export async function activateMembership(membershipId, payment) {
  const m = await Membership.findById(membershipId)
  if (!m || m.status !== 'pending') return m
  const days = m.plan.durationDays || 30
  const paid = { status: 'paid', method: payment.method, paymentId: payment._id, amount: payment.amount, discount: payment.discount }
  if (m.renewalOf) {
    const cur = await Membership.findById(m.renewalOf)
    if (cur && cur.status === 'active') {
      cur.validTill = new Date(Math.max(cur.validTill.getTime(), Date.now()) + days * 86400000)
      cur.plan = m.plan
      cur.members = m.members
      cur.autoRenew = m.autoRenew
      await cur.save()
      m.status = 'cancelled'
      m.cancelReason = 'Merged into the active membership as a renewal'
      m.payment = paid
      await m.save()
      emitToUser(String(m.customer), 'membership:update', membershipOut(cur))
      notify('membership.activated', m.customer, { plan: cur.plan.name, until: cur.validTill.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) }, { dedupeKey: `membership.activated:${m._id}` })
      return cur
    }
  }
  m.status = 'active'
  m.startsAt = new Date()
  m.validTill = new Date(Date.now() + days * 86400000)
  m.memberId = m.memberId.replace(/-R[a-z0-9]+$/, '')
  m.payment = paid
  await m.save()
  emitToUser(String(m.customer), 'membership:update', membershipOut(m))
  notify('membership.activated', m.customer, { plan: m.plan.name, until: m.validTill.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) }, { dedupeKey: `membership.activated:${m._id}` })
  return m
}
