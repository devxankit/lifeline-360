// Phase 8: nursing bookings — matching, preferred caretaker, decline, overlap, schedule, geofence, tasks, completion code, ledger, pay, ratings, moderation, admin.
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
const at = (daysAhead, hour) => { const d = new Date(); d.setDate(d.getDate() + daysAhead); d.setHours(hour, 0, 0, 0); return d.toISOString() }
const PATIENT = { name: 'Kamla Devi', age: 78, gender: 'Female', relation: 'Mother', condition: 'Hip fracture recovery' }

await j('POST', '/admin/auth/login', { email: 'admin@lifeline360.in', password: 'Admin@123456' })
const cust = await signIn('9855555601', 'user'), other = await signIn('9855555602', 'user')
const c = {}; for (const n of [1, 2, 3, 4, 5, 6]) c[n] = await signIn('960000000' + n, 'partner')
const me = async (t) => (await j('GET', '/auth/me', null, T(t))).b.data.user.id
const ids = {}; for (const n of [1, 2, 5]) ids[n] = await me(c[n])
const waitReq = async (tok, id) => { for (let i = 0; i < 25; i++) { const l = (await j('GET', '/partner/caretaker/bookings', null, T(tok))).b.data || []; const x = l.find((y) => y.id === id && y.status === 'requested'); if (x) return x; await sleep(200) } return null }
const book = (body, tok = cust) => j('POST', '/app/nursing/bookings', { service: 'n1', package: 'p1', patient: PATIENT, address: ADDR, notes: 'Diabetic diet\nNeeds walker', ...body }, T(tok))

let r = await j('GET', '/app/nursing/caretakers?service=n1', null, T(cust))
ok('caretaker list: approved only', r.s === 200 && r.b.data.length === 5 && !r.b.data.some((x) => x.name.includes('Pending')), r.b.data?.map((x) => x.name))
r = await j('GET', '/app/nursing/caretakers?service=n2', null, T(cust)); ok('list filters by service offered', !r.b.data.some((x) => x.name.includes('ElderOnly')))
r = await book({ startAt: new Date(Date.now() + 10 * 60000).toISOString() }); ok('start time must be ≥1 h away', r.s === 422 && r.b.fieldErrors?.startAt, r.b)
r = await book({ package: 'zz', startAt: at(1, 9) }); ok('unknown plan rejected', r.s === 422 && r.b.fieldErrors?.package)

// booking 1: preferred C2 → declines → C1 accepts
r = await book({ startAt: at(1, 9), caretakerId: ids[2], paymentMethod: 'online' }); const b1 = r.b.data
ok('booking created with hours from plan', r.s === 201 && b1.code.startsWith('LL-N-') && b1.hours === 12 && b1.amount === 1200, r.b)
let rq = await waitReq(c[2], b1.id); ok('preferred caretaker asked first', Boolean(rq))
ok('request shows area only, payout, deadline', rq && !rq.address.line && rq.address.area === 'CP' && rq.payout === 1020 && rq.respondBy, rq)
ok('request hides customer phone', rq && !JSON.stringify(rq).includes('98555'))
r = await j('GET', '/partner/caretaker/bookings', null, T(c[1])); ok('only one caretaker asked at a time', !(r.b.data || []).some((x) => x.id === b1.id))
r = await j('POST', `/partner/caretaker/bookings/${b1.id}/accept`, null, T(c[6])); ok('unapproved caretaker blocked', r.s === 403)
await j('POST', `/partner/caretaker/bookings/${b1.id}/decline`, { reason: 'Too far' }, T(c[2]))
rq = await waitReq(c[1], b1.id); ok('declined → nearest available caretaker', Boolean(rq))
r = await j('POST', `/partner/caretaker/bookings/${b1.id}/accept`, null, T(c[1])); ok('accepted, full address now', r.b.data?.status === 'accepted' && r.b.data.address.line, r.b)
r = await j('GET', `/app/nursing/bookings/${b1.id}`, null, T(cust)); const cb1 = r.b.data
ok('customer sees caretaker + completion code', cb1.caretaker?.name === 'C1 Near All' && /^\d{4}$/.test(cb1.completionOtp || ''), cb1)
ok('care notes split into lines', cb1.careNotes?.length === 2)

// overlap + schedule
r = await book({ startAt: at(1, 10) }); const b2 = r.b.data
rq = await waitReq(c[2], b2.id); ok('busy caretaker (overlapping shift) skipped', Boolean(rq), 'not offered to C2')
await j('POST', `/partner/caretaker/bookings/${b2.id}/decline`, {}, T(c[2]))
await sleep(600); r = await j('GET', `/app/nursing/bookings/${b2.id}`, null, T(cust))
ok('night-only caretaker not offered a morning shift → no caretaker', r.b.data.status === 'no_caretaker', r.b.data.status)
r = await j('POST', `/app/nursing/bookings/${b2.id}/cancel`, { reason: 'Found someone' }, T(cust)); ok('customer cancels', r.b.data?.status === 'cancelled')
r = await book({ service: 'n2', startAt: at(2, 21) }); const b3 = r.b.data
rq = await waitReq(c[1], b3.id) || (await waitReq(c[5], b3.id)); ok('night shift offered (not to ElderOnly)', Boolean(rq))
await j('POST', `/app/nursing/bookings/${b3.id}/cancel`, {}, T(cust))

// shift: travel, geofence, tasks, complete
r = await j('POST', `/partner/caretaker/bookings/${b1.id}/travel`, null, T(c[1])); ok('on the way', r.b.data?.status === 'on_the_way', r.b)
r = await j('POST', `/partner/caretaker/bookings/${b1.id}/check-in`, { location: { lat: 28.70, lng: 77.30 } }, T(c[1])); ok('check-in far away refused', r.s === 422 && r.b.code === 'TOO_FAR', r.b)
r = await j('POST', `/partner/caretaker/bookings/${b1.id}/check-in`, { location: { lat: 28.6317, lng: 77.2169 } }, T(c[1])); ok('check-in at the address', r.b.data?.status === 'in_progress' && r.b.data.checkInDistanceM < 100, r.b)
r = await j('POST', `/partner/caretaker/bookings/${b1.id}/shift`, { taskId: 't1', done: true, notes: 'BP 130/85' }, T(c[1])); ok('task ticked + notes', r.b.data?.tasks[0].done && r.b.data.shiftNotes === 'BP 130/85', r.b)
r = await j('GET', `/app/nursing/bookings/${b1.id}`, null, T(cust)); ok('family sees task progress', r.b.data.tasks[0].done && r.b.data.shiftNotes === 'BP 130/85')
r = await j('POST', `/app/nursing/bookings/${b1.id}/cancel`, {}, T(cust)); ok('can’t cancel once started', r.s === 409)
r = await j('POST', `/partner/caretaker/bookings/${b1.id}/complete`, { otp: cb1.completionOtp === '1111' ? '2222' : '1111' }, T(c[1])); ok('wrong completion code refused', r.s === 422 && r.b.fieldErrors?.otp)
r = await j('POST', `/partner/caretaker/bookings/${b1.id}/complete`, { otp: cb1.completionOtp }, T(c[1])); ok('completed, payment due', r.b.data?.status === 'completed', r.b)
r = await j('GET', '/partner/earnings', null, T(c[1])); ok('earning in ledger (85%)', r.b.data?.balance === 1020, r.b.data)
r = await j('POST', '/app/payments/start', { service: 'nursing', bookingId: b1.id }, T(cust)); const pay = r.b.data
r = await j('POST', `/app/payments/${pay?.paymentId}/confirm`, { providerPaymentId: 'mock_pay_n1', signature: 'mock_success' }, T(cust)); ok('paid online', r.b.data?.status === 'paid', r.b)
r = await j('GET', `/app/nursing/bookings/${b1.id}`, null, T(cust)); ok('booking shows paid; code hidden after completion', r.b.data.payment?.status === 'paid' && !r.b.data.completionOtp)

// ratings + moderation
r = await j('POST', `/app/nursing/bookings/${b1.id}/rate`, { stars: 5, text: 'Very kind' }, T(other)); ok('other customer can’t rate', r.s === 404)
r = await j('POST', `/app/nursing/bookings/${b1.id}/rate`, { stars: 5, text: 'Very kind' }, T(cust)); ok('customer rates', r.b.data?.rating?.stars === 5, r.b)
r = await j('POST', `/app/nursing/bookings/${b1.id}/rate`, { stars: 1 }, T(cust)); ok('rate only once', r.s === 409)
r = await j('GET', '/partner/caretaker/state', null, T(c[1])); ok('caretaker rating 5.0 (1 review)', r.b.data.rating === 5 && r.b.data.reviews === 1, r.b.data)
r = await A('POST', `/bookings/nursing/${b1.id}/review`, { hidden: true, reason: 'Contains phone number' }); ok('admin hides review', r.b.data?.rating?.hidden === true, r.b)
r = await j('GET', '/partner/caretaker/state', null, T(c[1])); ok('hidden review not counted', r.b.data.reviews === 0)
r = await j('GET', '/app/nursing/caretakers?service=n1', null, T(cust)); ok('hidden review not in public rating', r.b.data.find((x) => x.name === 'C1 Near All').reviews === 0)

// cash booking
r = await book({ startAt: at(3, 9), paymentMethod: 'cash' }); const b4 = r.b.data
rq = await waitReq(c[1], b4.id) || (await waitReq(c[2], b4.id)); const who = rq && (await waitReq(c[1], b4.id)) ? c[1] : c[2]
await j('POST', `/partner/caretaker/bookings/${b4.id}/accept`, null, T(who))
const otp4 = (await j('GET', `/app/nursing/bookings/${b4.id}`, null, T(cust))).b.data.completionOtp
await j('POST', `/partner/caretaker/bookings/${b4.id}/check-in`, {}, T(who))
r = await j('POST', `/partner/caretaker/bookings/${b4.id}/complete`, { otp: otp4, cashCollected: true }, T(who)); ok('cash shift complete, recorded paid in cash', r.b.data?.status === 'completed' && r.b.data.cashCollected === true, r.b)
r = await j('GET', `/app/nursing/bookings/${b4.id}`, null, T(cust)); ok('customer sees cash payment', r.b.data.payment?.method === 'cash' && r.b.data.payment.status === 'paid', r.b.data.payment)

// availability: switch off passes request on; leave day; services
r = await book({ startAt: at(4, 9) }); const b5 = r.b.data
const first = (await waitReq(c[1], b5.id)) ? 1 : 2
await j('POST', '/partner/caretaker/available', { available: false }, T(c[first]))
ok('going unavailable passes the request on', Boolean(await waitReq(c[first === 1 ? 2 : 1], b5.id)))
await j('POST', '/partner/caretaker/available', { available: true }, T(c[first]))
await j('POST', `/app/nursing/bookings/${b5.id}/cancel`, {}, T(cust))
const leave = at(5, 9).slice(0, 10)
const leaveLocal = (() => { const d = new Date(at(5, 9)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })()
r = await j('PUT', '/partner/caretaker/availability', { leaveDates: [leaveLocal] }, T(c[1])); ok('leave saved', r.b.data?.leaveDates?.includes(leaveLocal), r.b)
r = await j('PUT', '/partner/caretaker/availability', { leaveDates: [leaveLocal] }, T(c[2]))
r = await book({ startAt: at(5, 9) }); const b6 = r.b.data
await sleep(800); r = await j('GET', `/app/nursing/bookings/${b6.id}`, null, T(cust)); ok('caretakers on leave not offered', r.b.data.status === 'no_caretaker', r.b.data.status)
await j('PUT', '/partner/caretaker/availability', { leaveDates: [] }, T(c[1]))
r = await j('POST', `/app/nursing/bookings/${b6.id}/retry`, null, T(cust)); ok('retry after leave removed → offered', ['requested', 'searching'].includes(r.b.data?.status), r.b)

// admin
r = await A('GET', '/bookings/nursing?status=active'); ok('admin list', r.s === 200 && r.b.data.some((x) => x.id === b6.id), r.b)
r = await A('GET', `/bookings/nursing/${b1.id}`); ok('admin detail: commission, offers, review', r.b.data?.commission === 180 && r.b.data.offers.length === 2 && r.b.data.rating?.stars === 5, r.b.data)
r = await A('GET', '/bookings/nursing?status=reviews'); ok('reviews filter', r.b.data.length === 1)
r = await A('POST', `/bookings/nursing/${b6.id}/cancel`, { reason: 'Customer called' }); ok('admin cancels', r.b.data?.status === 'cancelled', r.b)
r = await A('GET', '/dashboard'); ok('dashboard counts nursing', typeof (r.b.data?.nursingActive ?? r.b.data?.stats?.nursingActive) === 'number', r.b.data)

console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0)
