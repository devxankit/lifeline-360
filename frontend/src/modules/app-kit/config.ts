import { env } from '@/config/env'

/**
 * Backend API base for the web apps. Same setting as the admin panel:
 * VITE_API_URL (default '/api/v1', which the Vite dev proxy forwards to the
 * backend, so no CORS setup is needed in development).
 */
export const API_URL: string = env.apiUrl

/** Turns a picked file (web File, or a blob: URL) into something FormData accepts. */
export async function formFile(file: {
  uri: string
  name: string
  type: string
  file?: File
}): Promise<Blob> {
  if (file.file) return file.file
  const blob = await fetch(file.uri).then((r) => r.blob())
  return new File([blob], file.name, { type: file.type || blob.type })
}
