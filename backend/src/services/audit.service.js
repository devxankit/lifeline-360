import AuditLog from '../models/system/AuditLog.js'

const REDACT = ['password', 'twoFactorSecret', 'resetTokenHash', 'resetTokenExpires']

function clean(doc) {
  if (!doc) return undefined
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc }
  for (const field of REDACT) delete plain[field]
  return plain
}

/**
 * Records an admin action. Never throws — a failed audit write is logged but
 * must not undo the action the admin just took.
 */
export async function audit(req, { action, entity, entityId, before, after, meta, actor }) {
  const who = actor || req.admin
  try {
    await AuditLog.create({
      actor: who?._id,
      actorName: who?.name,
      actorEmail: who?.email,
      action,
      entity,
      entityId: entityId ? String(entityId) : undefined,
      before: clean(before),
      after: clean(after),
      meta,
      ip: req.ip,
      userAgent: req.get('user-agent')?.slice(0, 300),
    })
  } catch (err) {
    console.error('[audit] failed to record', action, err.message)
  }
}
