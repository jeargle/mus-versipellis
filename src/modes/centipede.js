// A centipede runs along the path the pointer has traced, its long body
// bending to follow the head.
//
// Centipedes walk with a metachronal wave: each leg steps a little after the
// one in front of it, so waves of stepping legs ripple down the body from the
// head toward the tail (a "retrograde" wave, opposite to millipedes, whose
// waves run forward). The two legs of a segment step half a cycle apart. Legs
// on the ground push back while the body moves forward over them, so planted
// feet stay put on the ground. At speed the body also starts to swing from
// side to side, in time with the leg waves.

import { createBodyTrail } from '../body-trail.js';
import { createPathFollower, drawPath } from '../path-follower.js';

const BACKGROUND = '#e4dccb';
const SEGMENTS = 21; // leg-bearing trunk segments
const SEG_LEN = 8.5; // px between segment centres
const STRIDE = 18; // px walked per full step cycle
const DUTY = 0.6; // fraction of a cycle each foot spends on the ground
const WAVE_SEGMENTS = 7; // segments per leg wave, head to tail
const LEG_SWEEP = STRIDE * DUTY; // px each foot sweeps while planted

const HEAD = '#7a2e12';
const TERGITE = '#5a2210';
const TERGITE_LIGHT = '#8a3d1c';
const TERGITE_EDGE = '#2a0f06';
const LEG = '#d29a3a';
const LEG_DARK = '#8a5a1a';

export function createCentipede() {
  const centipede = createPathFollower({
    spacing: 8,
    baseSpeed: 110, // brisk
    catchUp: 0.8,
    maxTurn: 5, // a long body turns smoothly, not on the spot
    stride: STRIDE,
  });
  const body = createBodyTrail({ length: SEGMENTS * SEG_LEN, spacing: 2 });
  let speed = 0; // smoothed px/s
  let time = 0;

  return {
    name: 'Centipede',

    resize(width, height) {
      if (!centipede.placed) {
        centipede.place(width / 2, height / 2 - (SEGMENTS * SEG_LEN) / 2);
        body.reset(centipede.x, centipede.y, centipede.heading);
      }
    },

    frame(ctx, pointer, dt, width, height) {
      time += dt;
      centipede.record(pointer);
      centipede.step(dt);
      body.add(centipede.x, centipede.y);
      const v = dt > 0 ? centipede.travelled / dt : 0;
      speed += (v - speed) * Math.min(1, dt * 4);

      ctx.fillStyle = BACKGROUND;
      ctx.fillRect(0, 0, width, height);
      drawPath(ctx, centipede);
      const spine = undulate(body.spine(SEGMENTS + 1), centipede.phase, speed);
      drawCentipede(ctx, centipede, spine, time);
    },

    dispose() {
      centipede.clear();
    },
  };
}

// --- Body shape -----------------------------------------------------------------

// Swing the trunk from side to side as it speeds up: a wave that travels from
// head to tail with the leg waves. The head stays on the path.
function undulate(pts, phase, speed) {
  const amp = 3.5 * Math.min(1, Math.max(0, (speed - 90) / 220));
  if (amp > 0.01) {
    for (let k = 1; k < pts.length; k++) {
      const ramp = Math.min(1, k / 6);
      const off = amp * ramp * Math.sin((phase - k / WAVE_SEGMENTS) * Math.PI * 2);
      pts[k].x -= pts[k].ty * off;
      pts[k].y += pts[k].tx * off;
    }
    retangent(pts);
  }
  return pts;
}

function retangent(pts) {
  for (let k = 0; k < pts.length; k++) {
    const a = pts[Math.min(k + 1, pts.length - 1)];
    const b = pts[Math.max(k - 1, 0)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    pts[k].tx = dx / d;
    pts[k].ty = dy / d;
  }
}

// Half-width of the trunk at segment k (1 = just behind the head).
function halfWidth(k) {
  const t = (k - 1) / (SEGMENTS - 1);
  if (t < 0.15) return 5.4 + t * 8;
  return 6.6 - Math.max(0, t - 0.6) * 5;
}

// Local segment coordinates (lx forward, ly to the left) to world.
function toWorld(p, lx, ly) {
  return { x: p.x + p.tx * lx - p.ty * ly, y: p.y + p.ty * lx + p.tx * ly };
}

// --- Drawing --------------------------------------------------------------------

function drawCentipede(ctx, c, pts, time) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Shadow
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.lineWidth = 13;
  ctx.beginPath();
  pts.forEach((p, k) => (k ? ctx.lineTo(p.x + 1.5, p.y + 3) : ctx.moveTo(p.x + 1.5, p.y + 3)));
  ctx.stroke();

  for (let k = 1; k <= SEGMENTS; k++) {
    if (k === SEGMENTS) drawUltimateLegs(ctx, pts[k], time);
    else drawLegPair(ctx, c, pts[k], k);
  }
  for (let k = SEGMENTS; k >= 1; k--) drawTergite(ctx, pts, k);
  drawHead(ctx, c, pts[0], time);

  ctx.restore();
}

// Where a foot is in its step cycle: forward/back offset along the body and
// how high it's lifted, for cycle position u in [0, 1). The foot sweeps back
// at a steady rate while planted (matching the body's forward motion), then
// lifts and swings quickly forward again.
function footCycle(u) {
  if (u < DUTY) {
    return { dx: LEG_SWEEP * (0.5 - u / DUTY), lift: 0 };
  }
  const v = (u - DUTY) / (1 - DUTY);
  const ease = v * v * (3 - 2 * v);
  return { dx: LEG_SWEEP * (ease - 0.5), lift: Math.sin(v * Math.PI) };
}

function drawLegPair(ctx, c, p, k) {
  const w = halfWidth(k);
  const len = 13 + k * 0.25; // rear legs are a little longer
  const restX = -1.5 - k * 0.12; // and sit a little further back
  for (const side of [-1, 1]) {
    // Each segment steps 1/WAVE_SEGMENTS of a cycle after the one in front,
    // so the wave runs tailward; the right leg is half a cycle off the left.
    let u = c.phase - k / WAVE_SEGMENTS + (side === 1 ? 0.5 : 0);
    u -= Math.floor(u);
    const { dx, lift } = footCycle(u);
    const sweep = dx * c.moving;
    const up = lift * c.moving;

    const root = toWorld(p, 0, side * (w - 1));
    // A lifted foot looks drawn in toward the body from above.
    const reach = w + len * (0.92 - up * 0.18);
    const foot = toWorld(p, restX + sweep, side * reach);
    // Knee: up and out from the line between root and foot.
    const kneeOut = w + len * 0.55;
    const knee = toWorld(p, restX * 0.3 + sweep * 0.45 + 1.5, side * kneeOut);

    ctx.strokeStyle = up > 0.05 ? LEG : LEG_DARK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(root.x, root.y);
    ctx.lineTo(knee.x, knee.y);
    ctx.lineTo(foot.x, foot.y);
    ctx.stroke();
    // Upper leg in the lighter colour over the top.
    ctx.strokeStyle = LEG;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(root.x, root.y);
    ctx.lineTo(knee.x, knee.y);
    ctx.stroke();
  }
}

// The last pair of legs is long, held back and out like a second pair of
// antennae, and drags with a slow sway instead of stepping.
function drawUltimateLegs(ctx, p, time) {
  const w = halfWidth(SEGMENTS);
  for (const side of [-1, 1]) {
    const sway = Math.sin(time * 1.6 + side) * 0.08;
    // Angles out from straight back: the femur splays, the rest folds in.
    const a1 = 0.55 + sway;
    const a2 = 0.2 + sway * 1.5;
    const ry = side * (w - 1);
    const mx = -2 - Math.cos(a1) * 12;
    const my = ry + side * Math.sin(a1) * 12;
    const root = toWorld(p, -2, ry);
    const mid = toWorld(p, mx, my);
    const tip = toWorld(p, mx - Math.cos(a2) * 16, my + side * Math.sin(a2) * 16);
    ctx.strokeStyle = LEG;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(root.x, root.y);
    ctx.lineTo(mid.x, mid.y);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mid.x, mid.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
  }
}

// A trunk plate: a rounded rectangle across segment k, with a dark hind edge.
// Alternate plates are slightly shorter, as in real centipedes.
function drawTergite(ctx, pts, k) {
  const p = pts[k];
  const w = halfWidth(k);
  const half = SEG_LEN * (k % 2 ? 0.62 : 0.56);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.ty, p.tx));

  const grad = ctx.createLinearGradient(0, -w, 0, w);
  grad.addColorStop(0, TERGITE);
  grad.addColorStop(0.45, TERGITE_LIGHT);
  grad.addColorStop(1, TERGITE);
  ctx.fillStyle = grad;
  ctx.strokeStyle = TERGITE_EDGE;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.roundRect(-half, -w, half * 2, w * 2, Math.min(3, w));
  ctx.fill();
  ctx.stroke();

  // Dark band along the hind edge, and a faint midline.
  ctx.fillStyle = 'rgba(30, 10, 4, 0.45)';
  ctx.fillRect(-half + 0.4, -w + 1, 1.6, w * 2 - 2);
  ctx.strokeStyle = 'rgba(255, 200, 140, 0.18)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-half + 2, 0);
  ctx.lineTo(half - 1, 0);
  ctx.stroke();
  ctx.restore();
}

// A flat, rounded head with long antennae that feel around in front, and
// the forcipules (the venom claws) curving in beneath it.
function drawHead(ctx, c, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.ty, p.tx));

  // Forcipules
  ctx.strokeStyle = '#2a0f06';
  ctx.lineWidth = 1.8;
  const pinch = 0.12 * Math.max(0, Math.sin(time * 3.1));
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(3, side * 3.5);
    ctx.quadraticCurveTo(10, side * (5.5 - pinch * 10), 11.5, side * (1.2 + pinch * 4));
    ctx.stroke();
  }

  // Antennae: many short segments, each bending a little more than the last,
  // waving out of step with each other.
  ctx.strokeStyle = LEG_DARK;
  ctx.lineWidth = 1.3;
  for (const side of [-1, 1]) {
    const wave = Math.sin(time * 2.3 + side * 1.7) * 0.025;
    let ang = side * 0.5;
    let x = 6;
    let y = side * 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < 14; i++) {
      ang += -side * 0.02 + wave;
      x += Math.cos(ang) * 2;
      y += Math.sin(ang) * 2;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Head plate
  const grad = ctx.createLinearGradient(0, -6, 0, 6);
  grad.addColorStop(0, TERGITE);
  grad.addColorStop(0.45, HEAD);
  grad.addColorStop(1, TERGITE);
  ctx.fillStyle = grad;
  ctx.strokeStyle = TERGITE_EDGE;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-4, -5);
  ctx.quadraticCurveTo(4, -6.5, 8, -3);
  ctx.quadraticCurveTo(9.5, 0, 8, 3);
  ctx.quadraticCurveTo(4, 6.5, -4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eye clusters
  ctx.fillStyle = '#140804';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(5, side * 3.2, 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
