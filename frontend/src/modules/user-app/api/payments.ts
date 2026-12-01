import { Alert } from '@/modules/app-kit/rn';
import RazorpayCheckout from '@/modules/app-kit/native/razorpay';
import { ApiError, api } from './client';

/**
 * Paying for a completed booking (Phase 6): quote (with optional coupon) →
 * start (gateway order) → checkout → confirm. In the backend's test mode
 * ("mock") the app asks for a test confirmation instead of opening Razorpay.
 */

export type Quote = { bookingCode: string; gross: number; discount: number; amount: number; couponCode: string | null; provider: 'mock' | 'razorpay' };
type Started = { paymentId: string; provider: 'mock' | 'razorpay'; orderId: string; amountPaise: number; currency: string; keyId: string | null; amount: number; bookingCode: string };

export const paymentsApi = {
  quote: (service: string, bookingId: string, couponCode?: string) =>
    api<{ data: Quote }>('POST', '/app/payments/quote', { service, bookingId, couponCode: couponCode || undefined }).then((r) => r.data),
  start: (service: string, bookingId: string, couponCode?: string) =>
    api<{ data: Started }>('POST', '/app/payments/start', { service, bookingId, couponCode: couponCode || undefined }).then((r) => r.data),
  confirm: (paymentId: string, providerPaymentId: string, signature: string) =>
    api<{ data: { status: string; amount: number } }>('POST', `/app/payments/${paymentId}/confirm`, { providerPaymentId, signature }).then((r) => r.data),
};

const askTestPayment = (amount: number) =>
  new Promise<boolean>((resolve) =>
    Alert.alert('Test payment', `Payments are in test mode — no money will move.\n\nPay ₹${amount.toLocaleString('en-IN')}?`, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Pay (test)', onPress: () => resolve(true) },
    ]),
  );

/**
 * Runs the whole payment. Resolves true when paid, false if the customer
 * closed checkout. Throws ApiError for anything else.
 */
export async function payForBooking(service: string, bookingId: string, opts: { couponCode?: string; phone?: string; email?: string; name?: string } = {}): Promise<boolean> {
  const s = await paymentsApi.start(service, bookingId, opts.couponCode);
  if (s.provider === 'mock') {
    if (!(await askTestPayment(s.amount))) return false;
    await paymentsApi.confirm(s.paymentId, `mock_pay_${Date.now()}`, 'mock_success');
    return true;
  }
  let result: { razorpay_payment_id: string; razorpay_signature: string };
  try {
    result = await RazorpayCheckout.open({
      key: s.keyId!,
      order_id: s.orderId,
      amount: s.amountPaise,
      currency: s.currency,
      name: 'Lifeline 360',
      description: `Booking ${s.bookingCode}`,
      prefill: { contact: opts.phone, email: opts.email, name: opts.name },
      theme: { color: '#0E8A7E' },
    });
  } catch (e: any) {
    // Code 0 / 2 = closed by the customer; anything else is a real failure.
    if (e?.code === 0 || e?.code === 2 || /cancel/i.test(e?.description || '')) return false;
    throw new ApiError(e?.description || 'Payment failed. No money was taken — please try again.', 402, 'PAYMENT_FAILED');
  }
  await paymentsApi.confirm(s.paymentId, result.razorpay_payment_id, result.razorpay_signature);
  return true;
}
