/** Laboratory panel (/api/v1/lab): registration → KYC → catalogue → home collection → report → money. */
const B = (process.env.API_ORIGIN || 'http://localhost:5099') + '/api/v1'; let fails = 0
const ok = (n, c, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n} ${c ? '' : (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 400)}`); if (!c) fails++ }
const jar = {}
const save = (h) => { for (const c of h.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1) } }
const ck = () => Object.entries(jar).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join('; ')
const j = async (m, p, b, h = {}) => { const r = await fetch(B + p, { method: m, headers: { 'Content-Type': 'application/json', ...h }, body: b ? JSON.stringify(b) : undefined }); save(r.headers); const t = await r.text(); let body; try { body = JSON.parse(t) } catch { body = t } return { s: r.status, b: body } }
const A = (m, p, b) => j(m, '/admin' + p, b, { Cookie: ck(), 'X-Requested-With': 'XMLHttpRequest' })
const signIn = async (phone, app) => { await j('POST', '/auth/otp/send', { phone, app }); return (await j('POST', '/auth/otp/verify', { phone, app, code: '123456' })).b.data.accessToken }
const T = (t) => ({ Authorization: 'Bearer ' + t })
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const ADDR = { line: '12 Barakhamba Road, Connaught Place', area: 'CP', city: 'New Delhi', pincode: '110001' }
const PATIENT = { name: 'Asha Verma', age: 54, gender: 'Female', relation: 'Self' }
const upload = async (t, path, fields = {}) => {
  const fd = new FormData(); for (const [k, v] of Object.entries(fields)) fd.append(k, v); fd.append('file', new Blob([PNG], { type: 'image/png' }), 'doc.png')
  const r = await fetch(B + path, { method: 'POST', headers: T(t), body: fd }); return { s: r.status, b: await r.json() }
}
const PROFILE = { displayName: 'Prime Diagnostics', city: 'New Delhi', area: 'Connaught Place', details: { ownerName: 'Dr Meera Kapoor', pathologist: 'Dr Arjun Rao, MD', registrationNo: 'DL-CEA-2291', accreditation: 'NABL MC-5521', gstin: '', phone: '01123456789', email: 'lab@example.com', address: '14 Janpath, Connaught Place', pincode: '110001', homeCollection: true, collectionRadiusKm: 12, slotCapacity: 2 } }

await j('POST', '/admin/auth/login', { email: 'admin@lifeline360.in', password: 'Admin@123456' })

// ---- registration & KYC
let r = await j('POST', '/auth/otp/send', { phone: '9722200001', app: 'lab' }); ok('lab app accepted for OTP', r.s === 200, r.b)
const lab = await signIn('9722200001', 'lab'), lab2 = await signIn('9722200002', 'lab')
const cust = await signIn('9722200003', 'user')
r = await j('GET', '/partner/me', null, T(lab)); ok('new lab is a draft with lab documents', r.b.data?.partner.role === 'lab' && r.b.data.partner.status === 'draft' && r.b.data.documents.some((d) => d.type === 'cea'), r.b)
r = await j('GET', '/lab/bookings', null, T(lab)); ok('bookings locked until verified', r.s === 403 && r.b.code === 'NOT_APPROVED', r.b)
r = await j('GET', '/lab/dashboard', null, T(cust)); ok('customers can’t open the lab API', r.s === 403, r.b)
// Half-filled registration is kept on the server (PUT /partner/profile/draft) and merged, without completing the profile.
r = await j('PUT', '/partner/profile/draft', { displayName: 'Prime Diag', details: { ownerName: 'Dr Meera Kapoor', pincode: '12', bogus: 'x', collectors: ['hack'] } }, T(lab))
ok('draft saved without full validation', r.s === 200 && r.b.data.partner.profileCompleted === false && r.b.data.partner.displayName === 'Prime Diag' && r.b.data.partner.details.pincode === '12', r.b)
ok('draft drops unknown / managed keys', r.b.data?.partner.details.bogus === undefined && r.b.data.partner.details.collectors === undefined, r.b.data?.partner.details)
r = await j('PUT', '/partner/profile/draft', { details: { pathologist: 'Dr Arjun Rao, MD' } }, T(lab))
ok('second draft merges with the first', r.b.data?.partner.details.ownerName === 'Dr Meera Kapoor' && r.b.data.partner.details.pathologist === 'Dr Arjun Rao, MD', r.b)
r = await j('GET', '/partner/me', null, T(lab)); ok('draft is there on the next sign-in', r.b.data?.partner.details.pathologist === 'Dr Arjun Rao, MD' && r.b.data.partner.status === 'draft', r.b)
r = await j('PUT', '/partner/profile/draft', { details: { ownerName: { $gt: '' } } }, T(lab)); ok('draft refuses non-plain values', r.s === 422, r.b)
r = await A('GET', '/partners?role=lab&status=draft'); const draftRow = r.b.data?.find((p) => p.displayName === 'Prime Diag')
ok('admin sees how far the draft got', draftRow?.progress?.stage === 'profile' && draftRow.updatedAt, draftRow || r.b)
r = await j('PUT', '/partner/profile', { ...PROFILE, details: { ...PROFILE.details, pincode: '12' } }, T(lab)); ok('profile validation', r.s === 422 && r.b.fieldErrors?.['details.pincode'], r.b)
r = await j('PUT', '/partner/profile', PROFILE, T(lab)); ok('lab profile saved', r.b.data?.partner.profileCompleted === true && r.b.data.partner.details.slotCapacity === 2, r.b)
r = await j('POST', '/partner/submit', {}, T(lab)); ok('can’t submit with documents missing', r.s === 422, r.b)
r = await j('PUT', '/partner/profile/draft', { details: { pincode: '1' } }, T(lab)); ok('no draft saves once the profile is complete', r.s === 409 && r.b.code === 'PROFILE_COMPLETE', r.b)
r = await A('GET', '/partners?role=lab&status=draft'); ok('admin progress moves to documents', r.b.data?.find((p) => p.displayName === 'Prime Diagnostics')?.progress?.stage === 'documents', r.b.data?.map((p) => p.progress))
for (const [type, f] of [['cea', { number: 'DL-CEA-2291', expiryDate: day(400) }], ['pathologist', { number: 'DMC-88231' }], ['owner_id', { number: 'ABCDE1234F' }], ['lab_photo', {}]]) {
  r = await upload(lab, `/partner/documents/${type}`, f); if (r.s !== 201) ok(`upload ${type}`, false, r.b)
}
r = await j('POST', '/partner/submit', {}, T(lab)); ok('KYC submitted', r.b.data?.partner.status === 'pending', r.b)
const labId = r.b.data.partner.id
r = await A('GET', '/partners?role=lab&status=pending'); ok('admin KYC queue lists the lab', r.b.data?.some((p) => p.id === labId || p._id === labId), r.b)
for (const t of ['cea', 'pathologist', 'owner_id', 'lab_photo']) await A('POST', `/partners/${labId}/documents/${t}/review`, { decision: 'approve' })
r = await A('POST', `/partners/${labId}/review`, { decision: 'approve' }); ok('admin approves the lab', r.b.data?.partner?.status === 'approved' || r.b.data?.status === 'approved', r.b)
r = await j('GET', '/me/notifications', null, T(lab)); ok('lab gets the approval in its inbox', r.b.data?.some?.((n) => n.title === 'Account verified') || r.b.data?.items?.some((n) => n.title === 'Account verified'), r.b)

// ---- catalogue
r = await j('GET', '/lab/categories', null, T(lab)); ok('categories', r.b.data?.some((c) => c.id === 'diabetes'), r.b)
r = await j('POST', '/lab/tests', { name: 'HbA1c', category: 'nope', price: 400, mrp: 600 }, T(lab)); ok('unknown category refused', r.s === 422 && r.b.fieldErrors?.category, r.b)
r = await j('POST', '/lab/tests', { name: 'HbA1c', category: 'diabetes', price: 700, mrp: 600 }, T(lab)); ok('price above MRP refused', r.s === 422 && r.b.fieldErrors?.price, r.b)
r = await j('POST', '/lab/tests', { name: 'HbA1c', category: 'diabetes', price: 400, mrp: 600, sample: 'Blood', turnaround: 'Same day' }, T(lab)); const T1 = r.b.data
ok('test added', r.s === 201 && T1.code && T1.active, r.b)
r = await j('POST', '/lab/tests', { name: 'hba1c', category: 'diabetes', price: 400, mrp: 600 }, T(lab)); ok('duplicate name refused', r.s === 422, r.b)
r = await j('POST', '/lab/tests', { name: 'Diabetes Basic', kind: 'package', category: 'diabetes', price: 900, mrp: 1500, includes: ['HbA1c'] }, T(lab)); ok('package needs 2+ tests', r.s === 422 && r.b.fieldErrors?.includes, r.b)
r = await j('POST', '/lab/tests', { name: 'Diabetes Basic', kind: 'package', category: 'diabetes', price: 900, mrp: 1500, includes: ['HbA1c', 'Fasting sugar', 'Lipid profile'] }, T(lab)); const P1 = r.b.data
ok('package added', r.s === 201 && P1.testsCount === 3, r.b)
r = await j('PUT', `/lab/tests/${T1.id}`, { name: 'HbA1c', category: 'diabetes', price: 450, mrp: 600, sample: 'Blood' }, T(lab)); ok('price updated', r.b.data?.price === 450, r.b)
r = await j('PUT', `/lab/tests/${T1.id}`, { name: 'Hacked', price: 1, mrp: 2 }, T(lab2)); ok('another lab can’t edit it', r.s === 404 || r.s === 403, r.b)
r = await j('GET', '/public/catalog/lab-tests'); let pub = r.b.data?.find((x) => x.id === T1.code)
ok('test is public with its lab', pub?.labName === 'Prime Diagnostics' && pub.labId === labId && pub.price === 450, pub || r.b)

// ---- booking routed to the lab
r = await j('POST', '/app/lab/price', { items: [T1.code, 't1'] }, T(cust)); ok('can’t mix labs in one booking', r.s === 422 && /different labs/.test(r.b.fieldErrors?.items), r.b)
r = await j('GET', `/app/lab/slots?date=${day(1)}&lab=${labId}`, null, T(cust)); ok('lab’s own slot capacity', r.b.data?.[0]?.left === 2, r.b)
r = await j('POST', '/app/lab/bookings', { items: [T1.code, P1.code], slotDate: day(1), slot: 's1', patient: PATIENT, address: ADDR, paymentMethod: 'cash' }, T(cust)); const L1 = r.b.data
ok('customer books the lab’s tests', r.s === 201 && L1.labName === 'Prime Diagnostics' && L1.totals.items === 1350, r.b)
r = await j('POST', '/app/lab/bookings', { items: [T1.code], slotDate: day(1), slot: 's1', patient: PATIENT, address: ADDR, paymentMethod: 'online' }, T(cust)); const L2 = r.b.data
r = await j('POST', '/app/lab/bookings', { items: [T1.code], slotDate: day(1), slot: 's1', patient: PATIENT, address: ADDR }, T(cust)); ok('lab slot full after 2', r.s === 422 && r.b.fieldErrors?.slot, r.b)
r = await j('GET', '/me/notifications', null, T(lab)); const inbox = r.b.data?.items || r.b.data || []
ok('lab notified of the new booking', inbox.some((n) => n.title === 'New home collection booking'), r.b)
r = await j('GET', '/lab/bookings?status=new', null, T(lab)); ok('lab sees new bookings with customer contact', r.b.data?.length === 2 && r.b.data[0].customer?.phone === '+919722200003' && r.b.meta.counts.new === 2, r.b)
r = await A('GET', `/bookings/lab/${L1.id}`); ok('admin sees the lab on the booking', r.b.data?.labName === 'Prime Diagnostics', r.b.data?.labName)

// ---- collection team & schedule
r = await j('POST', '/lab/collectors', { name: 'Ravi Phlebo', phone: '98111 22233' }, T(lab)); const C1 = r.b.data; ok('collector added', r.s === 201 && C1.phone === '9811122233', r.b)
r = await j('POST', '/lab/collectors', { name: 'Dup', phone: '9811122233' }, T(lab)); ok('duplicate collector refused', r.s === 422, r.b)
r = await j('GET', `/lab/schedule?date=${day(1)}`, null, T(lab)); ok('schedule groups bookings by slot', r.b.data?.slots.find((s) => s.id === 's1')?.bookings.length === 2 && r.b.data.week[0].bookings === 2, r.b)
r = await j('POST', `/lab/bookings/${L1.id}/collected`, {}, T(lab)); ok('can’t collect before assigning', r.s === 409, r.b)
r = await j('POST', `/lab/bookings/${L1.id}/assign`, { collectorId: 'nope' }, T(lab)); ok('unknown collector refused', r.s === 422, r.b)
r = await j('POST', `/lab/bookings/${L1.id}/assign`, { collectorId: C1.id }, T(lab)); ok('collector assigned', r.b.data?.status === 'agent_assigned' && r.b.data.agent.name === 'Ravi Phlebo', r.b)
r = await j('GET', `/app/lab/bookings/${L1.id}`, null, T(cust)); ok('customer sees the collector', r.b.data?.agent?.phone === '9811122233', r.b)
r = await j('POST', `/lab/bookings/${L1.id}/assign`, { collectorId: C1.id }, T(lab2)); ok('other lab can’t touch it', r.s === 403 || r.s === 404, r.b)
r = await j('DELETE', `/lab/collectors/${C1.id}`, null, T(lab)); ok('busy collector can’t be removed', r.s === 409, r.b)
r = await j('POST', `/lab/bookings/${L1.id}/reschedule`, { slotDate: day(2), slot: 's2' }, T(lab)); ok('rescheduled', r.b.data?.slotDate === day(2) && r.b.data.rescheduled.length === 1, r.b)
r = await j('POST', `/lab/bookings/${L1.id}/collected`, {}, T(lab)); ok('sample collected', r.b.data?.status === 'sample_collected', r.b)
r = await j('POST', `/lab/bookings/${L1.id}/cancel`, { reason: 'Customer unwell' }, T(lab)); ok('can’t cancel after collection', r.s === 409, r.b)
r = await j('POST', `/lab/bookings/${L1.id}/processing`, {}, T(lab)); ok('processing', r.b.data?.status === 'processing', r.b)
r = await upload(lab, `/lab/bookings/${L1.id}/report`, { note: 'All normal' }); ok('report blocked until cash recorded', r.s === 409 && r.b.code === 'CASH_DUE', r.b)
r = await j('POST', `/lab/bookings/${L1.id}/cash`, {}, T(lab)); ok('cash recorded', r.b.data?.payment?.status === 'paid' && r.b.data.payment.method === 'cash', r.b)
r = await upload(lab, `/lab/bookings/${L1.id}/report`, { note: 'All normal' }); ok('report uploaded → ready', r.b.data?.status === 'report_ready' && r.b.data.hasReport, r.b)
r = await fetch(`${B}/lab/bookings/${L1.id}/report`, { headers: T(lab) }); ok('lab opens its report', r.status === 200 && r.headers.get('content-type') === 'image/png', r.status)
r = await j('GET', `/app/lab/bookings/${L1.id}/report-link`, null, T(cust)); ok('customer gets the digital report', /\/public\/files\//.test(r.b.data?.url || ''), r.b)
r = await upload(lab, `/lab/bookings/${L1.id}/report`, { note: 'Corrected' }); ok('report can be replaced', r.b.data?.reportNote === 'Corrected', r.b)
r = await j('GET', '/lab/reports?status=ready', null, T(lab)); ok('report desk', r.b.data?.length === 1 && r.b.meta.ready === 1, r.b)

// ---- money
r = await j('GET', '/lab/transactions', null, T(lab)); const tx = r.b.data
ok('earning recorded once (cash held by the lab)', tx?.summary.gross === L1.totals.total && tx.summary.cashHeld === L1.totals.total && tx.ledger.filter((e) => e.kind === 'earning').length === 1, tx)
ok('balance = share − cash held (lab owes commission)', tx?.balance === tx.summary.earned - tx.summary.cashHeld && tx.balance < 0, tx)
r = await j('POST', '/app/payments/start', { service: 'lab', bookingId: L2.id }, T(cust)); const s = r.b.data
r = await j('POST', `/app/payments/${s?.paymentId}/confirm`, { providerPaymentId: 'mock_pay_lab1', signature: 'mock_success' }, T(cust)); ok('customer pays online', r.b.data?.status === 'paid', r.b)
r = await j('GET', '/lab/transactions', null, T(lab)); ok('online payment shows for the lab', r.b.data?.summary.collectedOnline === L2.totals.total, r.b.data?.summary)

// ---- cancellations, patients, dashboard, hiding
r = await j('POST', `/app/lab/bookings/${L2.id}/cancel`, { reason: 'Travelling' }, T(cust)); ok('customer cancels', r.b.data?.status === 'cancelled', r.b)
r = await j('GET', '/me/notifications', null, T(lab)); ok('lab told about the cancellation', (r.b.data?.items || r.b.data || []).some((n) => n.title === 'Booking cancelled'), r.b)
r = await j('GET', '/lab/patients', null, T(lab)); ok('patients list', r.b.data?.[0]?.bookings === 2 && r.b.data[0].patients[0].name === 'Asha Verma', r.b)
r = await j('GET', '/lab/dashboard', null, T(lab)); ok('dashboard', r.b.data?.counts.report_ready === 1 && r.b.data.counts.cancelled === 1 && r.b.data.catalogue.tests === 1 && r.b.data.catalogue.packages === 1, r.b.data)
r = await j('PATCH', `/lab/tests/${P1.id}`, { active: false }, T(lab)); ok('package hidden', r.b.data?.active === false, r.b)
r = await j('GET', '/public/catalog/lab-tests'); ok('hidden package not public', !r.b.data.some((x) => x.id === P1.code) && r.b.data.some((x) => x.id === T1.code))
r = await A('POST', `/partners/${labId}/review`, { decision: 'suspend', reason: 'Audit' }); r = await j('GET', '/public/catalog/lab-tests'); ok('suspended lab’s tests disappear', !r.b.data.some((x) => x.id === T1.code))
r = await j('GET', '/lab/dashboard', null, T(lab)); ok('suspended lab locked out', r.s === 403 && r.b.code === 'SUSPENDED', r.b)
await A('POST', `/partners/${labId}/review`, { decision: 'reinstate' })
r = await j('GET', '/public/catalog/lab-tests'); ok('reinstated: tests back', r.b.data.some((x) => x.id === T1.code))

console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0)
