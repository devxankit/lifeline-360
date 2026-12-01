import MedicineOrder from '../../models/bookings/MedicineOrder.js'
import VendorItem from '../../models/partners/VendorItem.js'
import { Partner } from '../../models/partners/index.js'
import { Medicine, MedicineCategory } from '../../models/catalog/index.js'
import { acceptOrder, requoteOrder, endOffer, markDelivered, markReady, offerWaitingOrders, orderOut, rejectOrder } from '../../services/medicine.service.js'
import { sendPrivateFile } from '../../services/partner.service.js'
import { ApiError } from '../../utils/ApiError.js'

/** Vendor endpoints need an approved pharmacy. */
async function vendor(req, { approved = true } = {}) {
  if (!req.user.roles.includes('vendor')) throw new ApiError(403, 'Pharmacies only', { code: 'NOT_VENDOR' })
  const p = await Partner.findOne({ user: req.user._id, role: 'vendor' })
  if (!p) throw new ApiError(403, 'Finish signing up first', { code: 'NOT_VENDOR' })
  if (approved && p.status !== 'approved') throw new ApiError(403, 'Your pharmacy must be verified first', { code: 'NOT_APPROVED' })
  return p
}

const view = async (o) => orderOut(await o.populate('customer', 'name'), 'vendor')

/** GET /api/v1/partner/vendor/store */
export async function getStore(req, res) {
  const p = await vendor(req, { approved: false })
  res.json({ success: true, data: { open: p.storeOpen, status: p.status } })
}

/** POST /api/v1/partner/vendor/store  { open } — closing passes on any order waiting for you. */
export async function setStore(req, res) {
  const p = await vendor(req)
  p.storeOpen = req.body.open
  await p.save()
  if (!p.storeOpen) {
    const waiting = await MedicineOrder.find({ status: 'new', 'offer.vendor': req.user._id }).select('_id').lean()
    for (const o of waiting) await endOffer(o._id, req.user._id, 'rejected', 'store closed')
  } else {
    setImmediate(() => offerWaitingOrders().catch(console.error))
  }
  res.json({ success: true, data: { open: p.storeOpen } })
}

/** GET /api/v1/partner/vendor/catalogue — the master catalogue with this pharmacy's price and stock. */
export async function catalogue(req, res) {
  await vendor(req, { approved: false })
  const [meds, cats, mine] = await Promise.all([
    Medicine.find({ active: true }).sort({ sortOrder: 1 }).lean(),
    MedicineCategory.find({ active: true }).sort({ sortOrder: 1 }).lean(),
    VendorItem.find({ vendor: req.user._id }).lean(),
  ])
  const byCode = new Map(mine.map((v) => [v.medicine, v]))
  res.json({
    success: true,
    data: {
      categories: cats.map((c) => ({ id: c.code, label: c.label })),
      items: meds.map((m) => {
        const v = byCode.get(m.code)
        return { id: m.code, name: m.name, maker: m.maker, category: m.category, pack: m.pack, mrp: m.mrp, rx: m.rx, price: v?.price ?? m.price, stock: v?.stock ?? 0, lowStockAt: v?.lowStockAt ?? 5, inStock: Boolean(v?.inStock && v.stock > 0), stocked: Boolean(v) }
      }),
    },
  })
}

/** PUT /api/v1/partner/vendor/catalogue/:code  { price, stock, lowStockAt, inStock } */
export async function updateItem(req, res) {
  await vendor(req, { approved: false })
  const med = await Medicine.findOne({ code: req.params.code, active: true }).lean()
  if (!med) throw new ApiError(404, 'Only medicines in the Lifeline 360 catalogue can be stocked. Ask support to add a new one.', { code: 'NOT_IN_CATALOGUE' })
  if (req.body.price > med.mrp) throw ApiError.validation('Please correct the highlighted fields.', { price: `Can’t be more than the MRP (₹${med.mrp})` })
  const item = await VendorItem.findOneAndUpdate({ vendor: req.user._id, medicine: med.code }, { ...req.body, vendor: req.user._id, medicine: med.code }, { upsert: true, returnDocument: 'after' })
  res.json({ success: true, data: { id: med.code, price: item.price, stock: item.stock, lowStockAt: item.lowStockAt, inStock: item.inStock && item.stock > 0 } })
}

/** GET /api/v1/partner/vendor/orders — waiting offers, active orders and the last 50 closed ones. */
export async function orders(req, res) {
  await vendor(req)
  const me = req.user._id
  const list = await MedicineOrder.find({ $or: [{ status: 'new', 'offer.vendor': me }, { vendor: me }] })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('customer', 'name')
  res.json({ success: true, data: list.map((o) => orderOut(o, 'vendor')) })
}

export async function accept(req, res) {
  await vendor(req)
  res.json({ success: true, data: await view(await acceptOrder(req.user._id, req.params.id, req.body)) })
}
/** POST /vendor/orders/:id/quote — changes found while packing go back to the customer. */
export async function requote(req, res) {
  await vendor(req)
  res.json({ success: true, data: await view(await requoteOrder(req.user._id, req.params.id, req.body)) })
}
export async function reject(req, res) {
  await vendor(req)
  await rejectOrder(req.user._id, req.params.id, req.body.reason)
  res.json({ success: true })
}
export async function ready(req, res) {
  await vendor(req)
  res.json({ success: true, data: await view(await markReady(req.user._id, req.params.id)) })
}
export async function delivered(req, res) {
  await vendor(req)
  res.json({ success: true, data: await view(await markDelivered(req.user._id, req.params.id, req.body)) })
}

/** GET /api/v1/partner/vendor/orders/:id/prescription — only while the order is offered to or with this pharmacy. */
export async function prescription(req, res) {
  await vendor(req)
  const o = await MedicineOrder.findOne({ _id: req.params.id, $or: [{ 'offer.vendor': req.user._id }, { vendor: req.user._id }] }).select('prescription').lean()
  if (!o?.prescription?.file) throw new ApiError(404, 'No prescription on this order')
  await sendPrivateFile(res, o.prescription.file)
}
