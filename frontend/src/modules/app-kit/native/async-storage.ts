/** AsyncStorage for the web: the same promise API over localStorage. */
const ls = () => (typeof window === 'undefined' ? null : window.localStorage)

const AsyncStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      return ls()?.getItem(key) ?? null
    } catch {
      return null
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    try {
      ls()?.setItem(key, value)
    } catch {
      /* storage full or blocked (private mode) */
    }
  },
  async removeItem(key: string): Promise<void> {
    try {
      ls()?.removeItem(key)
    } catch {
      /* ignore */
    }
  },
  async mergeItem(key: string, value: string): Promise<void> {
    const prev = await AsyncStorage.getItem(key)
    const merged = prev
      ? { ...JSON.parse(prev), ...JSON.parse(value) }
      : JSON.parse(value)
    await AsyncStorage.setItem(key, JSON.stringify(merged))
  },
  async clear(): Promise<void> {
    try {
      ls()?.clear()
    } catch {
      /* ignore */
    }
  },
  async getAllKeys(): Promise<string[]> {
    const s = ls()
    if (!s) return []
    return Array.from({ length: s.length }, (_, i) => s.key(i)!).filter(Boolean)
  },
  async multiGet(keys: string[]): Promise<[string, string | null][]> {
    return Promise.all(
      keys.map(async (k) => [k, await AsyncStorage.getItem(k)] as [string, string | null])
    )
  },
  async multiSet(pairs: [string, string][]): Promise<void> {
    for (const [k, v] of pairs) await AsyncStorage.setItem(k, v)
  },
  async multiRemove(keys: string[]): Promise<void> {
    for (const k of keys) await AsyncStorage.removeItem(k)
  },
}

export default AsyncStorage
