import Media from '../../models/content/Media.js'
import { ApiError } from '../../utils/ApiError.js'
import { audit } from '../../services/audit.service.js'

/** Detect the real image type from its first bytes (never trust the browser's label). */
function sniff(buf) {
  if (buf.length > 8 && buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG') return 'image/png'
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  return null
}

/** POST /api/v1/admin/media (multipart, field "file") → { id, url } */
export async function upload(req, res) {
  if (!req.file) throw ApiError.validation('Please correct the highlighted fields.', { file: 'Choose an image' })
  const contentType = sniff(req.file.buffer)
  if (!contentType) throw ApiError.validation('Please correct the highlighted fields.', { file: 'That file is not a PNG, JPG or WebP image.' })

  const media = await Media.create({
    filename: req.file.originalname.slice(0, 200),
    contentType,
    size: req.file.size,
    data: req.file.buffer,
    uploadedBy: req.admin._id,
  })
  await audit(req, { action: 'media.upload', entity: 'Media', entityId: media._id, meta: { filename: media.filename, size: media.size } })
  res.status(201).json({ success: true, data: { id: media._id, url: `/api/v1/public/media/${media._id}` } })
}
