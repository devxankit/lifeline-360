import { useCallback, useEffect, useState } from 'react'

/**
 * Loads a paginated admin list and reloads when page / filters change.
 * Search is debounced so typing doesn't fire a request per keystroke.
 */
export function useList(fetcher, initialFilters = {}) {
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState(initialFilters)
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [state, setState] = useState({ rows: [], meta: null, loading: true, error: '' })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    let active = true
    setState((s) => ({ ...s, loading: true, error: '' }))
    fetcher({ page, search: debounced || undefined, ...filters })
      .then((res) => active && setState({ rows: res.data, meta: res.meta, loading: false, error: '' }))
      .catch((err) => active && setState({ rows: [], meta: null, loading: false, error: err.message }))
    return () => {
      active = false
    }
  }, [fetcher, page, debounced, filters, version])

  const setFilter = useCallback((key, value) => {
    setFilters((f) => ({ ...f, [key]: value || undefined }))
    setPage(1)
  }, [])

  return {
    ...state,
    page,
    setPage,
    search,
    setSearch,
    filters,
    setFilter,
    reload: useCallback(() => setVersion((v) => v + 1), []),
  }
}
