// A slug creeps slowly along the path the pointer has traced, leaving a slime
// trail that never fades. Where the path crosses itself, the newer slime is
// laid over the older.
//
// The screen is cleared every frame, so the slime lives on its own offscreen
// canvas (see createSlimeLayer) that only ever has new slime added to it, and
// that keeps its contents when the window is resized.

import { createPathFollower, drawPath } from '../path-follower.js';

const BACKGROUND = '#2f332c';
const BODY_LENGTH = 66; // px, nose to tail tip
const BODY_HALF_WIDTH = 9; // px at the widest
const HISTORY_SPACING = 2; // px between remembered positions
const SPINE_SAMPLES = 28;

// Slime is drawn as three opaque strokes, widest first, so that every new bit
// of trail fully covers whatever was underneath it. The rim is drawn along the
// new segment only, so it goes over older slime where the path crosses itself;
// the inner layers then re-stroke the last `redraw` px, enough to cover where
// the rim (and each wider layer's round end cap) spilled back over the trail
// just laid.
const SLIME = [
  { width: 15, color: '#454c45', redraw: 0 }, // rim
  { width: 11, color: '#59645c', redraw: 12 }, // body
  { width: 5, color: '#76857c', redraw: 18 }, // sheen
];
const SLIME_KEEP = 20; // px of recent trail to remember, >= the largest redraw

export function createSlug() {
  const slug = createPathFollower({
    spacing: 8,
    baseSpeed: 22, // px/s: slow
    catchUp: 0.05, // only a little hurry when the path ahead is long...
    maxSpeed: 45, // ...and never fast
    maxTurn: 4,
    stride: 34, // px per peristaltic wave
  });
  const slime = createSlimeLayer();

  // Recent positions, oldest first, for bending the body along the path.
  const history = [];
  // The last stretch of slime drawn, oldest first (see SLIME).
  let trail = [];
  let time = 0;

  function start(x, y) {
    slug.place(x, y);
    // A straight body behind the starting point, pointing up the screen.
    history.length = 0;
    for (let d = BODY_LENGTH + 10; d >= 0; d -= HISTORY_SPACING) {
      history.push({ x, y: y + d });
    }
    trail = [{ x, y }];
  }

  function remember() {
    const last = history[history.length - 1];
    if (Math.hypot(slug.x - last.x, slug.y - last.y) < HISTORY_SPACING) return;
    const p = { x: slug.x, y: slug.y };
    history.push(p);
    // Keep a little more than one body length.
    let len = 0;
    for (let i = history.length - 1; i > 0; i--) {
      len += Math.hypot(history[i].x - history[i - 1].x, history[i].y - history[i - 1].y);
      if (len > BODY_LENGTH + 20) {
        history.splice(0, i - 1);
        break;
      }
    }
    trail = slime.extend(trail, p);
  }

  return {
    name: 'Slug',

    resize(width, height) {
      slime.ensureSize(width, height);
      if (!slug.placed) start(width / 2, height / 2);
    },

    frame(ctx, pointer, dt, width, height) {
      time += dt;
      slug.record(pointer);
      slug.step(dt);
      remember();

      ctx.fillStyle = BACKGROUND;
      ctx.fillRect(0, 0, width, height);
      slime.draw(ctx);
      drawPath(ctx, slug, 'rgba(200, 210, 190, 0.3)');
      drawSlug(ctx, slug, spine(history), time);
    },

    dispose() {
      slug.clear();
    },
  };
}

// --- Slime layer ----------------------------------------------------------------

// An offscreen canvas in device pixels. It only grows: shrinking the window
// keeps the slime that's now off-screen, ready for when the window grows back.
function createSlimeLayer() {
  const scale = window.devicePixelRatio || 1;
  let canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d');

  function setup(c) {
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.lineCap = 'round';
    c.lineJoin = 'round';
  }
  setup(ctx);

  function stroke(points, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
  }

  return {
    ensureSize(width, height) {
      const w = Math.max(canvas.width, Math.ceil(width * scale));
      const h = Math.max(canvas.height, Math.ceil(height * scale));
      if (w === canvas.width && h === canvas.height) return;
      const next = document.createElement('canvas');
      next.width = w;
      next.height = h;
      const nextCtx = next.getContext('2d');
      if (canvas.width && canvas.height) nextCtx.drawImage(canvas, 0, 0);
      canvas = next;
      ctx = nextCtx;
      setup(ctx);
    },

    /**
     * Lay slime from the end of `recent` to `p`. Returns the new `recent`:
     * the last SLIME_KEEP px of trail, ending at `p`.
     */
    extend(recent, p) {
      const points = [...recent, p];
      for (const layer of SLIME) {
        stroke(tail(points, layer.redraw), layer.width, layer.color);
      }
      return tail(points, SLIME_KEEP);
    },

    /** Draw onto a context that is scaled to CSS pixels. */
    draw(target) {
      if (!canvas.width) return;
      target.drawImage(canvas, 0, 0, canvas.width / scale, canvas.height / scale);
    },
  };
}

// The last `length` px of a polyline (at least its final segment), cut
// exactly so each layer's end cap lands where intended.
function tail(points, length) {
  let len = 0;
  for (let i = points.length - 1; i > 0; i--) {
    const a = points[i - 1];
    const b = points[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (len + seg >= length) {
      if (i === points.length - 1) return [a, b];
      const f = (length - len) / seg;
      return [{ x: b.x + (a.x - b.x) * f, y: b.y + (a.y - b.y) * f }, ...points.slice(i)];
    }
    len += seg;
  }
  return points;
}

// --- Body -----------------------------------------------------------------------

// Evenly spaced points along the remembered path, from the nose (index 0) back
// to the tail tip, each with a unit tangent (tx, ty) pointing forward.
function spine(history) {
  const step = BODY_LENGTH / (SPINE_SAMPLES - 1);
  const pts = [];
  let i = history.length - 1;
  let x = history[i].x;
  let y = history[i].y;
  pts.push({ x, y });
  let want = step;
  let walked = 0;
  while (pts.length < SPINE_SAMPLES) {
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

// Half-width at fraction t from nose (0) to tail (1): a rounded snout, an even
// body, and a long taper to the tail tip.
function halfWidth(t) {
  if (t < 0.1) {
    const u = (0.1 - t) / 0.1;
    return BODY_HALF_WIDTH * (0.25 + 0.75 * Math.sqrt(1 - u * u));
  }
  if (t < 0.45) return BODY_HALF_WIDTH;
  return BODY_HALF_WIDTH * Math.pow(1 - (t - 0.45) / 0.55, 0.75);
}

const SKIN_EDGE = '#4d3219';
const SKIN = '#8f6436';
const SKIN_LIGHT = '#b48552';
const MANTLE = '#76502b';

function drawSlug(ctx, s, pts, time) {
  const n = pts.length;
  // A slow wave rolls from tail to head while it moves.
  const outline = (dx = 0, dy = 0, widen = 0) => {
    const left = [];
    const right = [];
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1);
      const wave = 1 + 0.07 * Math.sin((s.phase + t * 1.5) * Math.PI * 2) * s.moving;
      const w = halfWidth(t) * wave + widen;
      const p = pts[k];
      // Normal: tangent rotated 90 degrees.
      left.push({ x: p.x - p.ty * w + dx, y: p.y + p.tx * w + dy });
      right.push({ x: p.x + p.ty * w + dx, y: p.y - p.tx * w + dy });
    }
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (const q of left) ctx.lineTo(q.x, q.y);
    for (let k = n - 1; k >= 0; k--) ctx.lineTo(right[k].x, right[k].y);
    ctx.closePath();
  };

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  outline(1.5, 2.5, 1);
  ctx.fill();

  drawTentacles(ctx, s, pts[0], time);

  // Body
  ctx.fillStyle = SKIN;
  ctx.strokeStyle = SKIN_EDGE;
  ctx.lineWidth = 1.5;
  outline();
  ctx.fill();
  ctx.stroke();

  // Ridge along the back of the tail
  ctx.strokeStyle = SKIN_LIGHT;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let k = Math.round(n * 0.48); k < n - 1; k++) {
    if (k === Math.round(n * 0.48)) ctx.moveTo(pts[k].x, pts[k].y);
    else ctx.lineTo(pts[k].x, pts[k].y);
  }
  ctx.stroke();

  // Spots, at fixed places along the body so they travel with it.
  ctx.fillStyle = 'rgba(60, 38, 18, 0.55)';
  for (const [t, side, r] of SPOTS) {
    const k = Math.round(t * (n - 1));
    const p = pts[k];
    const off = side * halfWidth(t) * 0.55;
    ctx.beginPath();
    ctx.arc(p.x - p.ty * off, p.y + p.tx * off, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mantle: the saddle just behind the head.
  const m = pts[Math.round(0.22 * (n - 1))];
  const ma = Math.atan2(m.ty, m.tx);
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(ma);
  ctx.fillStyle = MANTLE;
  ctx.strokeStyle = SKIN_EDGE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, BODY_HALF_WIDTH - 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Fine ridges on the mantle
  ctx.strokeStyle = 'rgba(40, 25, 10, 0.35)';
  ctx.lineWidth = 0.8;
  for (const r of [0.45, 0.75]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 11 * r, (BODY_HALF_WIDTH - 0.5) * r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Breathing pore on the right side, opening and closing slowly.
  const open = 0.6 + 0.4 * Math.sin(time * 1.3);
  ctx.fillStyle = '#2a1a0b';
  ctx.beginPath();
  ctx.ellipse(-2, BODY_HALF_WIDTH - 3, 1.6, 1.2 * open, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Wet sheen along one side
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let k = 2; k < Math.round(n * 0.8); k++) {
    const t = k / (n - 1);
    const off = -halfWidth(t) * 0.5;
    const x = pts[k].x - pts[k].ty * off;
    const y = pts[k].y + pts[k].tx * off;
    if (k === 2) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.restore();
}

// [t along the body, side (-1..1), radius]
const SPOTS = [
  [0.48, -0.6, 1.4],
  [0.52, 0.7, 1.1],
  [0.58, -0.1, 1.2],
  [0.63, 0.5, 1.5],
  [0.69, -0.7, 1.0],
  [0.74, 0.2, 1.2],
  [0.8, -0.4, 1.0],
  [0.86, 0.4, 0.9],
];

// Two long eye stalks and two short feelers. The stalks stretch out while it
// moves and draw in a little when it stops.
function drawTentacles(ctx, s, nose, time) {
  const a = Math.atan2(nose.ty, nose.tx);
  const reach = 0.6 + 0.4 * s.moving;
  ctx.save();
  ctx.translate(nose.x, nose.y);
  ctx.rotate(a);
  ctx.strokeStyle = SKIN_EDGE;
  ctx.lineCap = 'round';

  // Lower feelers
  ctx.lineWidth = 2.5;
  for (const side of [-1, 1]) {
    const ang = side * 0.75;
    ctx.beginPath();
    ctx.moveTo(-1, side * 2);
    ctx.lineTo(Math.cos(ang) * 5 * reach, side * 2 + Math.sin(ang) * 5 * reach);
    ctx.stroke();
  }

  // Eye stalks, each waving on its own.
  for (const side of [-1, 1]) {
    const sway = Math.sin(time * 1.7 + side * 1.9) * 0.18;
    const ang = side * 0.32 + sway;
    const len = 14 * reach;
    const bx = -2;
    const by = side * 3;
    const ex = bx + Math.cos(ang) * len;
    const ey = by + Math.sin(ang) * len;
    ctx.strokeStyle = SKIN_EDGE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + Math.cos(ang - side * 0.2) * len * 0.6, by + Math.sin(ang - side * 0.2) * len * 0.6, ex, ey);
    ctx.stroke();
    ctx.fillStyle = '#1b1108';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
