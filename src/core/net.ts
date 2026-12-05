/**
 * Real internet check. The phone's own flag says "online" on Wi-Fi without internet or a dead mobile
 * connection, so RideGrid pings Google: offline maps, search and routing take over only when the internet is
 * really gone, and Google comes back as soon as it returns. Everything in the app that reads
 * navigator.onLine — and listens for 'online' / 'offline' — gets this real state.
 */
const proto = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine');
const deviceOnLine = (): boolean => (proto?.get ? proto.get.call(navigator) : true);
// Google Maps' own server first (that's what must work), then two general Google checks — any answer = online
const PROBES = ['https://maps.googleapis.com/generate_204', 'https://www.google.com/generate_204', 'https://connectivitycheck.gstatic.com/generate_204'];
const realFetch = window.fetch.bind(window);

export const net = {
  online: deviceOnLine(),
  listeners: new Set<(on: boolean) => void>(),
  probing: false,
  set(on: boolean) {
    if (on === this.online) return;
    this.online = on;
    this.listeners.forEach((f) => f(on));
    window.dispatchEvent(new Event(on ? 'online' : 'offline'));
  },
  /** Proof the internet works (a ping answered, a Google request succeeded, the Google map drew its images). */
  ok() { lastOk = Date.now(); fails = 0; this.set(true); },
  /** One ping to Google. Mobile data is often slow for a moment, so "offline" needs 3 failed pings in a row
   *  (~20 s of real silence) — unless the phone itself says it has no network, which counts at once. */
  async probe(): Promise<boolean> {
    if (!deviceOnLine()) { this.set(false); return false; }
    if (this.probing) return this.online;
    this.probing = true;
    try {
      const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 10000);
      await Promise.any(PROBES.map((u) => realFetch(`${u}?t=${Date.now()}`, { mode: 'no-cors', cache: 'no-store', signal: ac.signal })));
      ac.abort();
      clearTimeout(t);
      this.ok();
    } catch {
      fails++;
      if (fails >= 3 || !this.online) this.set(false);
      else setTimeout(() => void this.probe(), 3000); // re-check soon instead of switching on one slow ping
    } finally { this.probing = false; }
    return this.online;
  },
};
let lastOk = Date.now();
let fails = 0;

// the whole app sees the real state through navigator.onLine
try { Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => net.online }); } catch { /* keep the device flag */ }

// the device's own events: no network at all = offline at once; "back" is believed only after a successful ping
window.addEventListener('offline', (e) => { if (e.isTrusted) { fails = 3; net.set(false); } }, true);
window.addEventListener('online', (e) => { if (e.isTrusted) { e.stopImmediatePropagation(); void net.probe(); } }, true);
// keep checking: every ~30 s while online (if nothing else proved it), every 10 s while the internet is down
setInterval(() => { if (!net.online || Date.now() - lastOk > 30000) void net.probe(); }, 10000);
// requests to other servers (Google, routing) bypass the app's offline cache: an answer proves the internet works;
// a network error → check soon
window.fetch = async (...args: Parameters<typeof fetch>) => {
  try {
    const r = await realFetch(...args);
    try { const u = new URL(typeof args[0] === 'string' ? args[0] : (args[0] as any).url ?? String(args[0]), location.href); if (u.origin !== location.origin && /^https?:/.test(u.protocol)) net.ok(); } catch { /* ignore */ }
    return r;
  } catch (e: any) { if (e?.name !== 'AbortError') void net.probe(); throw e; }
};
void net.probe();
