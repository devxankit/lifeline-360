/**
 * payForBooking: start → checkout (test confirmation or Razorpay) → confirm.
 * The server is faked with fetch; Razorpay with the jest.setup.js mock.
 */
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const mockAlert = jest.fn();
jest.mock('react-native', () => ({ Platform: { OS: 'android' }, Alert: { alert: (...args: any[]) => mockAlert(...args) } }));

const calls: { url: string; body: any }[] = [];
function fakeServer(provider: 'mock' | 'razorpay') {
  calls.length = 0;
  (globalThis as any).fetch = jest.fn(async (url: string, init: any) => {
    const body = init?.body ? JSON.parse(init.body) : undefined;
    calls.push({ url, body });
    const data = url.endsWith('/start')
      ? { paymentId: 'p1', provider, orderId: 'order_1', amountPaise: 120000, currency: 'INR', keyId: provider === 'razorpay' ? 'rzp_test_key' : null, amount: 1200, bookingCode: 'LL-A-12345' }
      : { status: 'paid', amount: 1200 };
    return { ok: true, status: 200, json: async () => ({ success: true, data }) };
  });
}

beforeEach(async () => {
  jest.resetModules();
  mockAlert.mockReset();
  const { saveSession } = require('../src/api/client');
  await saveSession({ accessToken: 'a', refreshToken: 'r' });
});

test('test mode: asks for a test confirmation, then confirms with the mock signature', async () => {
  fakeServer('mock');
  mockAlert.mockImplementation((_t, _m, buttons) => buttons.find((b: any) => b.text === 'Pay (test)').onPress());
  const { payForBooking } = require('../src/api/payments');
  await expect(payForBooking('ambulance', 'b1', { couponCode: 'SAVE10' })).resolves.toBe(true);
  expect(calls[0].body).toEqual({ service: 'ambulance', bookingId: 'b1', couponCode: 'SAVE10' });
  expect(calls[1].url).toMatch(/\/app\/payments\/p1\/confirm$/);
  expect(calls[1].body).toMatchObject({ signature: 'mock_success' });
  expect(calls[1].body.providerPaymentId).toMatch(/^mock_pay_/);
});

test('test mode: cancelling the confirmation pays nothing', async () => {
  fakeServer('mock');
  mockAlert.mockImplementation((_t, _m, buttons) => buttons.find((b: any) => b.text === 'Cancel').onPress());
  const { payForBooking } = require('../src/api/payments');
  await expect(payForBooking('ambulance', 'b1')).resolves.toBe(false);
  expect(calls).toHaveLength(1); // start only, no confirm
});

test('Razorpay: opens checkout with the order and sends back its ids and signature', async () => {
  fakeServer('razorpay');
  const Razorpay = require('react-native-razorpay');
  Razorpay.open.mockResolvedValueOnce({ razorpay_payment_id: 'pay_abc', razorpay_signature: 'sig_xyz' });
  const { payForBooking } = require('../src/api/payments');
  await expect(payForBooking('ambulance', 'b1', { phone: '+919800000001' })).resolves.toBe(true);
  expect(Razorpay.open).toHaveBeenCalledWith(expect.objectContaining({ key: 'rzp_test_key', order_id: 'order_1', amount: 120000, currency: 'INR' }));
  expect(calls[1].body).toEqual({ providerPaymentId: 'pay_abc', signature: 'sig_xyz' });
});

test('Razorpay: customer closing checkout is not an error', async () => {
  fakeServer('razorpay');
  const Razorpay = require('react-native-razorpay');
  Razorpay.open.mockRejectedValueOnce({ code: 0, description: 'Payment Cancelled' });
  const { payForBooking } = require('../src/api/payments');
  await expect(payForBooking('ambulance', 'b1')).resolves.toBe(false);
  expect(calls).toHaveLength(1);
});

test('Razorpay: a real failure is reported', async () => {
  fakeServer('razorpay');
  const Razorpay = require('react-native-razorpay');
  Razorpay.open.mockRejectedValueOnce({ code: 4, description: 'Card declined by bank' });
  const { payForBooking } = require('../src/api/payments');
  await expect(payForBooking('ambulance', 'b1')).rejects.toMatchObject({ message: 'Card declined by bank', code: 'PAYMENT_FAILED' });
});
