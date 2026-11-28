import { SETTINGS_GROUPS } from '../../config/settingsRegistry.js'
import { getAllSettings, updateSettings } from '../../services/settings.service.js'
import { audit } from '../../services/audit.service.js'

/** GET /api/v1/admin/settings — the registry (to draw the forms) plus current values. */
export async function get(req, res) {
  res.json({ success: true, data: { groups: SETTINGS_GROUPS, values: await getAllSettings() } })
}

/** PATCH /api/v1/admin/settings  { values: { key: value } } */
export async function update(req, res) {
  const { before, after } = await updateSettings(req.body?.values, req.admin._id)
  await audit(req, { action: 'settings.update', entity: 'Setting', entityId: Object.keys(after).join(','), before, after })
  res.json({ success: true, message: 'Settings saved', data: { values: await getAllSettings() } })
}
