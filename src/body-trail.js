// The recent path of a creature's head, for bending a long body along it.
//
// A path follower only knows where the head is. Long creatures (the slug, the
// centipede) also need to know where the rest of the body is, which is simply
// where the head has been. This keeps about one body length of that history
// and samples it into evenly spaced spine points.
//
//   const body = createBodyTrail({ length: 66 });
//   body.reset(x, y);               // a straight body trailing behind (x, y)
//   body.add(walker.x, walker.y);   // each frame, after walker.step(dt)
//   const pts = body.spine(28);     // nose (index 0) to tail tip
//
// Each spine point is { x, y, tx, ty }, where (tx, ty) is the unit tangent
// pointing forward, toward the head.

const DEFAULTS = {
  length: 60, // px, nose to tail tip
  spacing: 2, // px between remembered positions
  slack: 20, // px of history kept beyond one body length
};

export function createBodyTrail(options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const history = []; // oldest first

  return {
    length: opts.length,

    /**
     * Forget the history and lay the body out straight behind (x, y), with the
     * head facing `heading` (default: up the screen).
     */
    reset(x, y, heading = -Math.PI / 2) {
      history.length = 0;
      const bx = -Math.cos(heading);
      const by = -Math.sin(heading);
      for (let d = opts.length + 10; d >= 0; d -= opts.spacing) {
        history.push({ x: x + bx * d, y: y + by * d });
      }
    },

    /**
     * Record the head at (x, y) if it has moved far enough. Returns the new
     * point, or null if it hadn't.
     */
    add(x, y) {
      const last = history[history.length - 1];
      if (last && Math.hypot(x - last.x, y - last.y) < opts.spacing) return null;
      const p = { x, y };
      history.push(p);
      // Keep a little more than one body length.
      let len = 0;
      for (let i = history.length - 1; i > 0; i--) {
        len += Math.hypot(history[i].x - history[i - 1].x, history[i].y - history[i - 1].y);
        if (len > opts.length + opts.slack) {
          history.splice(0, i - 1);
          break;
        }
      }
      return p;
    },

    /** `samples` evenly spaced points along the body, nose first. */
    spine(samples) {
      return sampleSpine(history, opts.length, samples);
    },
  };
}

function sampleSpine(history, length, samples) {
  const step = length / (samples - 1);
  const pts = [];
  let i = history.length - 1;
  let x = history[i].x;
  let y = history[i].y;
  pts.push({ x, y });
  let want = step;
  let walked = 0;
  while (pts.length < samples) {
    let prev = history[i - 1];
    if (!prev) {
      // Ran out of history: continue straight back.
      const a = pts[pts.length - 2] || { x, y: y - 1 };
      const dx = x - a.x;
      const dy = y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      prev = { x: x + (dx / d) * 1000, y: y + (dy / d) * 1000 };
    }
    const seg = Math.hypot(prev.x - x, prev.y - y);
    if (walked + seg >= want) {
      const f = (want - walked) / seg;
      x += (prev.x - x) * f;
      y += (prev.y - y) * f;
      pts.push({ x, y });
      walked = 0;
      want = step;
    } else {
      walked += seg;
      x = prev.x;
      y = prev.y;
      i--;
    }
  }
  for (let k = 0; k < pts.length; k++) {
    const a = pts[Math.min(k + 1, pts.length - 1)];
    const b = pts[Math.max(k - 1, 0)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    pts[k].tx = dx / d;
    pts[k].ty = dy / d;
  }
  return pts;
}
