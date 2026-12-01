/** Minimal types for react-native-razorpay (the package ships none). */
declare module 'react-native-razorpay' {
  export type CheckoutOptions = {
    key: string;
    order_id: string;
    amount: number; // paise
    currency: string;
    name?: string;
    description?: string;
    image?: string;
    prefill?: { contact?: string; email?: string; name?: string };
    theme?: { color?: string };
  };
  export type CheckoutSuccess = { razorpay_payment_id: string; razorpay_order_id?: string; razorpay_signature: string };
  /** Rejects with { code, description } when the customer closes checkout or the payment fails. */
  const RazorpayCheckout: { open(options: CheckoutOptions): Promise<CheckoutSuccess> };
  export default RazorpayCheckout;
}
