import { sendPrivateFile } from '../../services/partner.service.js'
import { readFileToken } from '../../utils/signedLink.js'
import { ApiError } from '../../utils/ApiError.js'

/** GET /api/v1/public/files/:token — a private file through a short-lived signed link (lab reports). */
export async function signedFile(req, res) {
  const fileId = readFileToken(req.params.token)
  if (!fileId) throw new ApiError(410, 'This link has expired. Open the report again from the app.', { code: 'LINK_EXPIRED' })
  await sendPrivateFile(res, fileId, { purpose: 'lab_report' })
}
