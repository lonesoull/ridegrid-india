/** The one 'more buttons' chevron on the map: opens the extra map buttons and (Daily) the quick actions together. */
export const fold = {
  open: false,
  listeners: new Set<() => void>(),
  set(v: boolean) { if (v === this.open) return; this.open = v; this.listeners.forEach((f) => f()); },
};
