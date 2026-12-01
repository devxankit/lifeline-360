/** Base class for animated values, kept separate so the style engine can detect them without a cycle. */
export class AnimatedNode {
  protected listeners = new Map<string, (state: { value: number }) => void>()
  private nextId = 0

  __getValue(): any {
    return 0
  }

  addListener(cb: (state: { value: number }) => void): string {
    const id = String(this.nextId++)
    this.listeners.set(id, cb)
    return id
  }

  removeListener(id: string) {
    this.listeners.delete(id)
  }

  removeAllListeners() {
    this.listeners.clear()
  }

  /** Subscribes to changes; returns an unsubscribe function. */
  __subscribe(cb: () => void): () => void {
    const id = this.addListener(cb)
    return () => this.removeListener(id)
  }

  protected __notify() {
    const value = this.__getValue()
    for (const cb of this.listeners.values()) cb({ value })
  }
}
