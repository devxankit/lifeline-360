/**
 * Reads ?page, ?limit, ?sort from the query string. Every admin list uses this
 * so the panel's DataTable can page and sort any endpoint the same way.
 *
 * sort is "field" (ascending) or "-field" (descending), limited to `allowedSort`.
 */
export function parseListQuery(query, { allowedSort = ['createdAt'], defaultSort = '-createdAt', maxLimit = 100 } = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1)
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query.limit, 10) || 20))
  const requested = String(query.sort || defaultSort)
  const field = requested.replace(/^-/, '')
  const sortKey = allowedSort.includes(field) ? requested : defaultSort
  const sort = { [sortKey.replace(/^-/, '')]: sortKey.startsWith('-') ? -1 : 1 }
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : ''
  return { page, limit, skip: (page - 1) * limit, sort, search }
}

export const listMeta = ({ page, limit }, total) => ({
  page,
  limit,
  total,
  pages: Math.max(1, Math.ceil(total / limit)),
})

/** Escapes user input for use inside a RegExp (search boxes). */
export const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
