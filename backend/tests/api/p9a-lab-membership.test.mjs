const B = (process.env.API_ORIGIN || 'http://localhost:5099') + '/api/v1'; let fails = 0
const ok = (n, c, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n} ${c ? '' : (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 300)}`); if (!c) fails++ }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const jar = {}
const save = (h) => { for (const c of h.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1) } }
const ck = () => Object.entries(jar).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join('; ')
const j = async (m, p, b, h = {}) => { const r = await fetch(B + p, { method: m, headers: { 'Content-Type': 'application/json', ...h }, body: b ? JSON.stringify(b) : undefined }); save(r.headers); const t = await r.text(); let body; try { body = JSON.parse(t) } catch { body = t } return { s: r.status, b: body } }
const A = (m, p, b) => j(m, '/admin' + p, b, { Cookie: ck(), 'X-Requested-With': 'XMLHttpRequest' })
const signIn = async (phone, app) => { await j('POST', '/auth/otp/send', { phone, app }); return (await j('POST', '/auth/otp/verify', { phone, app, code: '123456' })).b.data.accessToken }
const T = (t) => ({ Authorization: 'Bearer ' + t })
const ADDR = { line: '12 Barakhamba Road, Connaught Place', area: 'CP', city: 'New Delhi', pincode: '110001', location: { lat: 28.6315, lng: 77.2167 } }
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const PATIENT = { name: 'Asha Verma', age: 54, gender: 'Female', relation: 'Self' }
await j('POST', '/admin/auth/login', { email: 'admin@lifeline360.in', password: 'Admin@123456' })
const cust = await signIn('9855555701', 'user'), other = await signIn('9855555702', 'user')
const pay = async (tok, service, id) => { const s = (await j('POST', '/app/payments/start', { service, bookingId: id }, T(tok))).b.data; return j('POST', `/app/payments/${s?.paymentId}/confirm`, { providerPaymentId: 'mock_pay_' + Date.now(), signature: 'mock_success' }, T(tok)) }

// ---- LAB
let r = await j('GET', `/app/lab/slots?date=${day(1)}`, null, T(cust)); ok('slots with places left', r.b.data?.length === 6 && r.b.data[0].left === 20, r.b)
r = await j('POST', '/app/lab/price', { items: ['l2', 't1'] }, T(cust)); ok('price: no member discount yet', r.b.data?.totals.total === 799 + 299 && r.b.data.totals.memberDiscount === 0, r.b)
r = await j('POST', '/app/lab/bookings', { items: ['l2'], slotDate: day(-1), slot: 's1', patient: PATIENT, address: ADDR }, T(cust)); ok('past date refused', r.s === 422 && r.b.fieldErrors?.slotDate)
r = await j('POST', '/app/lab/bookings', { items: ['nope'], slotDate: day(1), slot: 's1', patient: PATIENT, address: ADDR }, T(cust)); ok('unknown test refused', r.s === 422)
r = await j('POST', '/app/lab/bookings', { items: ['l2', 't1'], slotDate: day(1), slot: 's1', patient: PATIENT, address: ADDR, paymentMethod: 'online' }, T(cust)); const L1 = r.b.data
ok('lab booked', r.s === 201 && L1.code.startsWith('LL-L-') && L1.slotLabel && L1.totals.total === 1098, r.b)
r = await j('GET', `/app/lab/slots?date=${day(1)}`, null, T(cust)); ok('slot place used', r.b.data[0].left === 19)
await A('PATCH', '/settings', { values: { 'lab.slotCapacity': 1 } })
r = await j('POST', '/app/lab/bookings', { items: ['t1'], slotDate: day(1), slot: 's1', patient: PATIENT, address: ADDR }, T(other)); ok('full slot refused', r.s === 422 && r.b.fieldErrors?.slot, r.b)
await A('PATCH', '/settings', { values: { 'lab.slotCapacity': 20 } })
r = await j('GET', `/app/lab/bookings/${L1.id}`, null, T(other)); ok('other customer can’t see it', r.s === 404)
r = await A('POST', `/bookings/lab/${L1.id}/collected`); ok('can’t collect before agent assigned', r.s === 409)
r = await A('POST', `/bookings/lab/${L1.id}/assign`, { name: 'Sunil Phlebo', phone: '9811122233' }); ok('agent assigned', r.b.data?.status === 'agent_assigned', r.b)
r = await j('GET', `/app/lab/bookings/${L1.id}`, null, T(cust)); ok('customer sees agent', r.b.data.agent?.name === 'Sunil Phlebo')
r = await A('POST', `/bookings/lab/${L1.id}/collected`); ok('sample collected', r.b.data?.status === 'sample_collected')
r = await j('POST', `/app/lab/bookings/${L1.id}/cancel`, {}, T(cust)); ok('can’t cancel after collection', r.s === 409)
r = await j('GET', `/app/lab/bookings/${L1.id}/report-link`, null, T(cust)); ok('no report link before upload', r.s === 404)
const fd = new FormData(); fd.append('file', new Blob([PNG], { type: 'image/png' }), 'report.png'); fd.append('note', 'All values normal')
r = await fetch(`${B}/admin/bookings/lab/${L1.id}/report`, { method: 'POST', headers: { Cookie: ck(), 'X-Requested-With': 'XMLHttpRequest' }, body: fd }); const rep = await r.json()
ok('report uploaded → report ready', rep.data?.status === 'report_ready', rep)
r = await j('GET', `/app/lab/bookings/${L1.id}/report-link`, null, T(cust)); const link = r.b.data?.url
ok('signed report link', /\/public\/files\//.test(link || ''), r.b)
r = await fetch(link); ok('report opens through the link (no login)', r.status === 200 && r.headers.get('content-type') === 'image/png', r.status)
r = await fetch(link.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A'))); ok('tampered link refused', r.status === 410, r.status)
r = await fetch(`${B}/public/files/${encodeURIComponent('x.1.y')}`); ok('junk token refused', r.status === 410)
r = await pay(cust, 'lab', L1.id); ok('lab paid online', r.b.data?.status === 'paid', r.b)
r = await j('POST', '/app/lab/bookings', { items: ['t2'], slotDate: day(2), slot: 's2', patient: PATIENT, address: ADDR, paymentMethod: 'cash' }, T(cust)); const L2 = r.b.data
r = await A('POST', `/bookings/lab/${L2.id}/cash`); ok('cash recorded by staff', r.b.data?.payment?.status === 'paid' && r.b.data.payment.method === 'cash', r.b)
r = await j('POST', `/app/lab/bookings/${L2.id}/cancel`, { reason: 'Travelling' }, T(cust)); ok('customer cancels before collection', r.b.data?.status === 'cancelled')
r = await A('GET', '/bookings/lab?status=report_ready'); ok('admin lab list', r.b.data?.some((x) => x.id === L1.id), r.b)

// ---- double payment: two checkouts paid → second refunded automatically
r = await j('POST', '/app/lab/bookings', { items: ['t1'], slotDate: day(3), slot: 's3', patient: PATIENT, address: ADDR }, T(cust)); const L3 = r.b.data
const s1 = (await j('POST', '/app/payments/start', { service: 'lab', bookingId: L3.id }, T(cust))).b.data
const s2 = (await j('POST', '/app/payments/start', { service: 'lab', bookingId: L3.id }, T(cust))).b.data
r = await j('POST', `/app/payments/${s1.paymentId}/confirm`, { providerPaymentId: 'mock_pay_dup1', signature: 'mock_success' }, T(cust)); ok('first checkout paid', r.b.data?.status === 'paid', r.b)
r = await j('POST', `/app/payments/${s2.paymentId}/confirm`, { providerPaymentId: 'mock_pay_dup2', signature: 'mock_success' }, T(cust)); ok('second checkout refunded automatically', r.b.data?.status === 'refunded' && r.b.data.refundedAmount === r.b.data.amount, r.b)
r = await j('POST', '/app/payments/start', { service: 'lab', bookingId: L3.id }, T(cust)); ok('no third checkout once paid', r.s === 409 && r.b.code === 'ALREADY_PAID', r.b)

// ---- MEMBERSHIP
r = await j('GET', '/app/membership', null, T(cust)); ok('no membership yet', r.b.data?.active === null, r.b)
r = await j('POST', '/app/membership', { plan: 'monthly', members: [{ name: 'Aman' }, { name: 'Bela' }, { name: 'Chetan' }] }, T(cust)); ok('too many family members refused', r.s === 422 && r.b.fieldErrors?.members, r.b)
r = await j('POST', '/app/membership', { plan: 'monthly', members: [{ name: 'Ravi Verma', relation: 'Husband', age: 58 }] }, T(cust)); const M1 = r.b.data
ok('membership pending payment', r.s === 201 && M1.status === 'pending' && M1.memberId.startsWith('LL-MEM-'), r.b)
r = await pay(cust, 'membership', M1.id); ok('paid', r.b.data?.status === 'paid', r.b)
r = await j('GET', '/app/membership', null, T(cust)); const act = r.b.data?.active
ok('active for 30 days', act?.status === 'active' && Math.round((new Date(act.validTill) - Date.now()) / 86400000) === 30, act)
r = await j('POST', '/app/lab/price', { items: ['l2'] }, T(cust)); ok('member gets 10% off lab', r.b.data?.totals.memberDiscount === 79 && r.b.data.totals.total === 720, r.b.data?.totals)
r = await j('POST', '/app/lab/price', { items: ['l2'] }, T(other)); ok('non-member pays full', r.b.data?.totals.memberDiscount === 0)
r = await j('POST', '/app/membership', { plan: 'annual' }, T(cust)); const M2 = r.b.data
r = await pay(cust, 'membership', M2.id)
r = await j('GET', '/app/membership', null, T(cust)); const ren = r.b.data?.active
ok('renewal extends the same membership (+365 days)', ren?.memberId === act.memberId && Math.round((new Date(ren.validTill) - Date.now()) / 86400000) === 395 && ren.plan.code === 'annual', ren)
ok('family member kept on renewal', ren?.members?.[0]?.name === 'Ravi Verma')
r = await A('GET', '/memberships?expiring=400'); ok('admin: renewals due list', r.b.data?.length === 1 && r.b.meta.active === 1, r.b)
r = await A('POST', `/memberships/${ren.id}/cancel`, { reason: 'Customer request' }); ok('admin cancels membership', r.b.data?.status === 'cancelled', r.b)
r = await j('POST', '/app/lab/price', { items: ['l2'] }, T(cust)); ok('discount stops after cancellation', r.b.data?.totals.memberDiscount === 0)

console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0)
