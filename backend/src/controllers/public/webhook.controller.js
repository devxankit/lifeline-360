import { Payment } from '../../models/finance/index.js'
import { verifyWebhook } from '../../services/paymentProvider.js'
import { settlePayment } from '../../services/payments.service.js'

/**
 * POST /api/v1/public/webhooks/razorpay — Razorpay tells us about payments even
 * if the customer's app closed before confirming. Signed with the webhook secret.
 * Always answers 200 once the signature is valid, so Razorpay doesn't retry forever.
 */
export async function razorpay(req, res) {
  if (!verifyWebhook(req.rawBody, req.get('x-razorpay-signature'))) {
    return res.status(400).json({ success: false, message: 'Invalid signature' })
  }
  const event = req.body?.event
  const entity = req.body?.payload?.payment?.entity
  try {
    if ((event === 'payment.captured' || event === 'order.paid') && entity?.order_id) {
      const payment = await Payment.findOne({ providerOrderId: entity.order_id })
      if (payment && payment.status === 'created') await settlePayment(payment, entity.id)
    } else if (event === 'payment.failed' && entity?.order_id) {
      await Payment.updateOne({ providerOrderId: entity.order_id, status: 'created' }, { failureReason: entity.error_description || 'Payment failed' })
    }
  } catch (err) {
    console.error('[webhook] razorpay', event, err.message)
  }
  res.json({ success: true })
}
