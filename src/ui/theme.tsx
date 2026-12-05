import { useEffect, useState } from 'react';
import { ui } from './state';
import { Icon } from './Icon';

/**
 * App theme, like other apps' Settings → Theme: same as the phone, light, dark, or automatic by
 * sunrise / sunset (for riding). The map follows it (night map in dark).
 */
export type ThemePref = 'system' | 'light' | 'dark' | 'sun';
const KEY = 'ridegrid.theme';
const mq = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: dark)') : null;
const listeners = new Set<() => void>();

export const theme = {
  get pref(): ThemePref { try { return (localStorage.getItem(KEY) as ThemePref) || 'system'; } catch { return 'system'; } },
  set(p: ThemePref) { try { localStorage.setItem(KEY, p); } catch { /* ignore */ } this.apply(); listeners.forEach((f) => f()); },
  /** light / dark now, from the choice (automatic: the sunset check in mapExtras sets it) */
  apply() {
    const p = this.pref;
    if (p === 'system') ui.set({ night: !!mq?.matches });
    else if (p === 'light') ui.set({ night: false });
    else if (p === 'dark') ui.set({ night: true });
    else sunCheck?.();
  },
};
/** set by the map extras: checks sunrise / sunset at the rider's position */
export let sunCheck: (() => void) | null = null;
export function setSunCheck(f: () => void) { sunCheck = f; }
mq?.addEventListener?.('change', () => { if (theme.pref === 'system') theme.apply(); });

export function ThemePicker() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  const opts: [ThemePref, string, string][] = [['system', 'Same as phone', 'eye'], ['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['sun', 'Sunset / sunrise', 'clock']];
  return (
    <section>
      <h3>Theme</h3>
      <div className="tiles">
        {opts.map(([k, l, ic]) => (
          <button key={k} className={`tile ${theme.pref === k ? 'on' : ''}`} onClick={() => theme.set(k)}><span className="tile-ico"><Icon name={ic} /></span>{l}</button>
        ))}
      </div>
      <p className="hint">The map switches to its night look with the dark theme. “Sunset / sunrise” turns dark after sunset where you are — easy on the eyes when riding at night.</p>
    </section>
  );
}
