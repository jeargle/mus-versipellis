// A creature that walks along the path the pointer has traced.
//
// The pointer lays down waypoints; the follower walks to them in order,
// turning toward each one at a limited rate and hurrying when it falls behind.
// Modes own a follower and draw whatever creature they like at its position.
//
//   const walker = createPathFollower({ baseSpeed: 70 });
//   walker.place(x, y);          // put it somewhere (e.g. on first resize)
//   walker.record(pointer);      // each frame: add a waypoint if the pointer moved
//   walker.step(dt);             // each frame: advance along the path
//   walker.x, walker.y, walker.heading, walker.phase, walker.moving
//
// `phase` counts gait cycles (it grows by 1 every `stride` px walked), and
// `moving` eases between 0 (still) and 1 (walking), for fading leg motion in
// and out. `travelled` is the distance covered in the last step.

const DEFAULTS = {
  spacing: 8, // px between recorded waypoints
  baseSpeed: 90, // px/s when the path ahead is short
  catchUp: 0.6, // extra px/s per px of path still ahead
  maxSpeed: Infinity, // px/s cap on the catch-up speed
  maxTurn: 7, // rad/s
  minAlign: 0.15, // slowest walking fraction while turning sharply
  stride: 22, // px travelled per full gait cycle
  heading: -Math.PI / 2, // starting heading (up the screen)
};

export function createPathFollower(options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const path = [];

  const follower = {
    x: 0,
    y: 0,
    heading: opts.heading,
    phase: 0,
    moving: 0,
    travelled: 0,
    placed: false,
    /** Waypoints still ahead, oldest first: { x, y }. Treat as read-only. */
    path,

    /** Move to (x, y) without walking, and forget the path. */
    place(x, y) {
      follower.x = x;
      follower.y = y;
      follower.placed = true;
      path.length = 0;
    },

    /** Add the pointer's position as a waypoint if it is far enough along. */
    record(pointer) {
      if (!pointer.inside) return;
      follower.addWaypoint(pointer.x, pointer.y);
    },

    addWaypoint(x, y) {
      const last = path.length ? path[path.length - 1] : follower;
      if (Math.hypot(x - last.x, y - last.y) >= opts.spacing) {
        path.push({ x, y });
      }
    },

    /** Length of the path still ahead, from the current position. */
    remainingLength() {
      let len = 0;
      let px = follower.x;
      let py = follower.y;
      for (const p of path) {
        len += Math.hypot(p.x - px, p.y - py);
        px = p.x;
        py = p.y;
      }
      return len;
    },

    step(dt) {
      // Speed up when the path ahead is long so it doesn't lag forever.
      const speed = Math.min(
        opts.maxSpeed,
        opts.baseSpeed + follower.remainingLength() * opts.catchUp,
      );
      let budget = speed * dt;
      let travelled = 0;

      while (budget > 0 && path.length) {
        const target = path[0];
        const dx = target.x - follower.x;
        const dy = target.y - follower.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.5) {
          path.shift();
          continue;
        }
        // Turn toward the target, limited by maxTurn.
        const want = Math.atan2(dy, dx);
        let diff = want - follower.heading;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        const maxTurn = opts.maxTurn * dt;
        follower.heading += Math.max(-maxTurn, Math.min(maxTurn, diff));

        // Walk slower while turning sharply, so corners look natural.
        const align = Math.max(opts.minAlign, Math.cos(diff));
        const move = Math.min(budget * align, dist);
        follower.x += (dx / dist) * move;
        follower.y += (dy / dist) * move;
        budget -= move / align;
        travelled += move;
        if (move >= dist) path.shift();
        if (align < 1) break; // finish turning on the next frame
      }

      follower.travelled = travelled;
      follower.phase += travelled / opts.stride;
      const target = travelled > 0.01 ? 1 : 0;
      follower.moving += (target - follower.moving) * Math.min(1, dt * 10);
    },

    /** Forget the path but stay where it is. */
    clear() {
      path.length = 0;
    },
  };

  return follower;
}

/** Draw the remaining path as a faint dotted line from the follower onward. */
export function drawPath(ctx, follower, color = 'rgba(90, 70, 40, 0.35)') {
  const { path } = follower;
  if (!path.length) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  ctx.moveTo(follower.x, follower.y);
  for (const p of path) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.restore();
}
