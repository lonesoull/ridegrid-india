/**
 * "You are here" on the Google map, drawn like Google Maps: a blue dot with a white ring and a soft direction
 * beam, and the riding arrow while navigating. They are Google's own markers, so they always sit on top of
 * every label and place icon (deck.gl drawings go under Google's labels). The pale accuracy circle stays on the map.
 */
import type { Map as MLMap } from 'maplibre-gl';

declare const google: any;

export class GoogleMe {
  private Marker: any = null;
  private me: { m: any; el: HTMLElement; beam: HTMLElement } | null = null;
  private puck: { m: any; el: HTMLElement } | null = null;
  private offs: (() => void)[] = [];
  private raf = 0;
  private dead = false;
  constructor(private gmap: any, private ml: MLMap) {
    void google.maps.importLibrary('marker').then((lib: any) => {
      if (this.dead) return;
      this.Marker = lib.AdvancedMarkerElement;
      this.schedule();
    }).catch(() => {});
    const onSrc = (e: any) => { if (e.sourceId === 'rg-me' || e.sourceId === 'rg-puck') this.schedule(); };
    ml.on('sourcedata', onSrc);
    const h = gmap.addListener('heading_changed', () => this.schedule());
    this.offs.push(() => ml.off('sourcedata', onSrc), () => h.remove());
  }
  private schedule() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.update(); }); }
  private point(id: string): { p: [number, number]; props: any } | null {
    const d: any = (this.ml.getSource(id) as any)?._data?.geojson;
    const f = d?.type === 'Feature' ? d : d?.features?.[0];
    const c = f?.geometry?.type === 'Point' ? f.geometry.coordinates : null;
    return c ? { p: [c[0], c[1]], props: f.properties ?? {} } : null;
  }
  private update() {
    if (!this.Marker || this.dead) return;
    const mapHd = this.gmap.getHeading?.() ?? 0;
    const pk = this.point('rg-puck');
    const me = pk ? null : this.point('rg-me'); // while riding the arrow replaces the dot
    if (me) {
      if (!this.me) {
        const el = document.createElement('div'); el.className = 'gme';
        const beam = document.createElement('div'); beam.className = 'gme-beam'; el.appendChild(beam);
        const dot = document.createElement('div'); dot.className = 'gme-dot'; el.appendChild(dot);
        this.me = { el, beam, m: new this.Marker({ map: this.gmap, content: el, zIndex: 100000, gmpClickable: false }) };
      }
      this.me.m.position = { lat: me.p[1], lng: me.p[0] };
      const h = me.props.h;
      this.me.beam.style.display = typeof h === 'number' ? '' : 'none';
      if (typeof h === 'number') this.me.beam.style.transform = `rotate(${h - mapHd}deg)`;
    } else if (this.me) { this.me.m.map = null; this.me = null; }
    if (pk) {
      if (!this.puck) {
        const el = document.createElement('div'); el.className = 'gpuck';
        el.innerHTML = '<svg viewBox="0 0 48 48" width="48" height="48"><circle cx="24" cy="24" r="22" fill="#fff"/><circle cx="24" cy="24" r="19" fill="#1a73e8"/><path d="M24 10 L34 34 L24 28.5 L14 34 Z" fill="#fff"/></svg>';
        this.puck = { el, m: new this.Marker({ map: this.gmap, content: el, zIndex: 100001, gmpClickable: false }) };
      }
      this.puck.m.position = { lat: pk.p[1], lng: pk.p[0] };
      this.puck.el.style.transform = `translateY(50%) rotate(${(pk.props.hd ?? 0) - mapHd}deg)`;
    } else if (this.puck) { this.puck.m.map = null; this.puck = null; }
  }
  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf);
    this.offs.forEach((f) => f());
    if (this.me) this.me.m.map = null;
    if (this.puck) this.puck.m.map = null;
  }
}
