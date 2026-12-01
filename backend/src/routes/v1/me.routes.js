import { Router } from 'express'
import { protect } from '../../middleware/authMiddleware.js'
import { validate } from '../../middleware/validate.js'
import * as me from '../../controllers/me.controller.js'
import { createTicketSchema, deviceSchema, rateTicketSchema, replySchema } from '../../validation/supportSchemas.js'

/** Anyone signed in to any app: inbox, push registration, support (Phase 10). */
const router = Router()
router.use(protect)

router.get('/notifications', me.notifications)
router.post('/notifications/read', me.markRead)
router.post('/devices', validate(deviceSchema), me.registerDevice)

router.post('/support/tickets', validate(createTicketSchema), me.createTicket)
router.get('/support/tickets', me.tickets)
router.get('/support/tickets/:id', me.ticket)
router.post('/support/tickets/:id/reply', validate(replySchema), me.reply)
router.post('/support/tickets/:id/rate', validate(rateTicketSchema), me.rate)

export default router
