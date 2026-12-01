/**
 * react-native-razorpay's API for the web, using Razorpay Checkout.js. Same
 * order id / payment id / signature flow, so the backend needs no change.
 * Rejects with { code: 0 } when the customer closes checkout (like the app SDK).
 */
type Options = Record<string, any>
type Success = {
  razorpay_payment_id: string
  razorpay_order_id?: string
  razorpay_signature: string
}

let loader: Promise<void> | null = null

function loadScript() {
  loader ??= new Promise<void>((resolve, reject) => {
    if ((window as any).Razorpay) return resolve()
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      loader = null
      reject({
        code: 1,
        description:
          'Could not load the payment page. Check your connection and try again.',
      })
    }
    document.head.appendChild(s)
  })
  return loader
}

const RazorpayCheckout = {
  async open(options: Options): Promise<Success> {
    await loadScript()
    return new Promise<Success>((resolve, reject) => {
      const Razorpay = (window as any).Razorpay
      const rz = new Razorpay({
        ...options,
        handler: (res: Success) => resolve(res),
        modal: {
          ...(options.modal ?? {}),
          ondismiss: () => reject({ code: 0, description: 'Payment cancelled by user' }),
        },
      })
      rz.on('payment.failed', (res: any) =>
        reject({ code: 2, description: res?.error?.description || 'Payment failed' })
      )
      rz.open()
    })
  },
  onExternalWalletSelection(_cb: any) {},
}

export default RazorpayCheckout
