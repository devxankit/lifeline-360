import { useRef, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { Btn } from './ui'

/** Image picker that uploads straight away and returns the stored image's URL. */
export default function ImageInput({ value, onChange, error, upload, label = 'Image', hint = 'PNG, JPG or WebP, up to 2 MB.' }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setUploadError('')
    try {
      const res = await upload(file)
      onChange(res.data.url)
    } catch (err) {
      setUploadError(err.fieldErrors?.file || err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink-700">{label}</p>
      <div className="flex items-center gap-3">
        <div className="flex h-20 w-36 items-center justify-center overflow-hidden rounded-lg border border-ink-200 bg-ink-50">
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="text-ink-300" />}
        </div>
        <div className="space-x-2">
          <Btn variant="secondary" loading={busy} onClick={() => input.current?.click()}>{value ? 'Replace' : 'Upload'}</Btn>
          {value ? <Btn variant="ghost" onClick={() => onChange('')}>Remove</Btn> : null}
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={pick} />
          <p className="mt-1 text-xs text-ink-500">{hint}</p>
        </div>
      </div>
      {uploadError || error ? <p className="mt-1 text-xs text-danger">{uploadError || error}</p> : null}
    </div>
  )
}
