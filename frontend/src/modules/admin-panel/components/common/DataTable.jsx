import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Spinner } from './ui'

/**
 * Server-paginated table used by every admin list.
 * columns: [{ key, header, render?(row), className? }]
 */
export function DataTable({ columns, rows, loading, error, meta, page, onPage, empty = 'Nothing here yet.', rowKey = 'id' }) {
  return (
    <div className="overflow-hidden rounded-xl border border-ink-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-ink-200 bg-ink-50 text-xs font-semibold tracking-wide text-ink-500 uppercase">
            <tr>
              {columns.map((col) => (
                <th key={col.key} scope="col" className={cn('px-4 py-3 whitespace-nowrap', col.className)}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {loading ? (
              <tr>
                <td colSpan={columns.length}>
                  <Spinner />
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-danger">
                  {error}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-ink-500">
                  {empty}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row[rowKey] ?? row._id} className="hover:bg-ink-50/60">
                  {columns.map((col) => (
                    <td key={col.key} className={cn('px-4 py-3 text-ink-800', col.className)}>
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {meta && meta.pages > 1 ? (
        <div className="flex items-center justify-between border-t border-ink-100 px-4 py-2.5 text-sm text-ink-600">
          <span>
            Page {meta.page} of {meta.pages} · {meta.total} total
          </span>
          <div className="flex gap-1">
            <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-md p-1.5 hover:bg-ink-100 disabled:opacity-40" aria-label="Previous page">
              <ChevronLeft size={18} />
            </button>
            <button type="button" disabled={page >= meta.pages} onClick={() => onPage(page + 1)} className="rounded-md p-1.5 hover:bg-ink-100 disabled:opacity-40" aria-label="Next page">
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function SearchBox({ value, onChange, placeholder = 'Search…' }) {
  return (
    <label className="relative block w-full max-w-xs">
      <span className="sr-only">{placeholder}</span>
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-400" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-lg border border-ink-200 bg-white pr-3 pl-9 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none"
      />
    </label>
  )
}
