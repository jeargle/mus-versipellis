// Tracks the pointer and derives velocity and heading from recent samples.
//
// Positions are in CSS pixels relative to the target element. Velocity is in
// pixels per second, measured across the last `windowMs` of motion, so it is
// smooth and falls to zero shortly after the pointer stops.

export class PointerTracker {
  constructor(target, { windowMs = 100, historyMs = 1000 } = {}) {
    this.windowMs = windowMs;
    this.historyMs = historyMs;

    /** Recent raw samples, oldest first: { x, y, t } with t in ms. */
    this.samples = [];

    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    /** Direction of motion in radians (0 = +x, clockwise since y points down). */
    this.heading = 0;
    this.inside = false;
    this.down = false;

    this._onMove = this._onMove.bind(this);
    target.addEventListener('pointermove', this._onMove);
    target.addEventListener('pointerdown', (e) => {
      this.down = true;
      this._onMove(e);
    });
    target.addEventListener('pointerup', () => (this.down = false));
    target.addEventListener('pointercancel', () => (this.down = false));
    target.addEventListener('pointerenter', () => (this.inside = true));
    target.addEventListener('pointerleave', () => {
      this.inside = false;
      this.down = false;
    });
  }

  _onMove(e) {
    this.inside = true;
    // Coalesced events give every hardware sample, not just one per frame.
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    const list = events.length ? events : [e];
    for (const ev of list) {
      this.samples.push({ x: ev.offsetX, y: ev.offsetY, t: ev.timeStamp });
    }
    const last = list[list.length - 1];
    this.x = last.offsetX;
    this.y = last.offsetY;
  }

  /** Call once per frame with the frame's timestamp (performance.now()). */
  update(now) {
    const s = this.samples;
    // Drop samples older than the history window.
    let drop = 0;
    while (drop < s.length && now - s[drop].t > this.historyMs) drop++;
    if (drop) s.splice(0, drop);

    // Velocity over the recent window.
    let i = s.length - 1;
    while (i > 0 && now - s[i - 1].t <= this.windowMs) i--;
    const a = s[i];
    const b = s[s.length - 1];
    if (a && b && b !== a && now - b.t <= this.windowMs) {
      const dt = (b.t - a.t) / 1000;
      if (dt > 0) {
        this.vx = (b.x - a.x) / dt;
        this.vy = (b.y - a.y) / dt;
      }
    } else {
      this.vx = 0;
      this.vy = 0;
    }
    this.speed = Math.hypot(this.vx, this.vy);
    // Keep the last heading while still, so things don't snap to 0.
    if (this.speed > 1) this.heading = Math.atan2(this.vy, this.vx);
  }
}
