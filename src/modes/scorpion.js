// A scorpion walks along the path the pointer has traced, like the beetle,
// with eight legs, snapping pincers and a tail curled up over its back that
// sways from side to side.

import { createPathFollower, drawPath } from '../path-follower.js';

export function createScorpion() {
  const scorpion = createPathFollower({
    baseSpeed: 75, // a bit more deliberate than the beetle
    maxTurn: 6,
    stride: 26,
  });
  let time = 0;

  return {
    name: 'Scorpion',

    resize(width, height) {
      if (!scorpion.placed) scorpion.place(width / 2, height / 2);
    },

    frame(ctx, pointer, dt, width, height) {
      time += dt;
      scorpion.record(pointer);
      scorpion.step(dt);

      ctx.fillStyle = '#ecdcb8';
      ctx.fillRect(0, 0, width, height);
      drawPath(ctx, scorpion);
      drawScorpion(ctx, scorpion, time);
    },

    dispose() {
      scorpion.clear();
    },
  };
}

const LEG = '#3a2814';
const SHELL_DARK = '#5a3d1c';
const SHELL = '#8a6230';
const SHELL_LIGHT = '#b08445';

// Body points along +x in local space. The body is about 40 px long; the
// pincers reach about 36 px ahead of centre and the tail curls up behind.
function drawScorpion(ctx, s, time) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.heading);

  const tail = tailPoints(s, time);

  // Shadows: body on the ground, tail cast further away the higher it is.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
  ctx.beginPath();
  ctx.ellipse(-1, 3, 21, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.beginPath();
  tail.forEach((p, i) => {
    const sx = p.x + p.z * 0.1;
    const sy = p.y + 3 + p.z * 0.18;
    if (i) ctx.lineTo(sx, sy);
    else ctx.moveTo(sx, sy);
  });
  ctx.stroke();

  drawLegs(ctx, s);
  drawPincers(ctx, s, time);
  drawBody(ctx);
  drawTail(ctx, tail);

  ctx.restore();
}

// Eight legs, four per side, in an alternating gait: legs 1 and 3 on one side
// step with legs 2 and 4 on the other, half a cycle apart from the rest.
function drawLegs(ctx, s) {
  ctx.strokeStyle = LEG;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const roots = [9, 5, 1, -3]; // attachment x, front to back
  const reach = [19, 9, -3, -15]; // where each foot rests, x
  const spread = [17, 21, 21, 18]; // how far out each foot rests, y
  for (let i = 0; i < 4; i++) {
    for (const side of [-1, 1]) {
      const group = (i + (side === 1 ? 1 : 0)) % 2 ? 0.5 : 0;
      const cycle = (s.phase + group) * Math.PI * 2;
      const swing = Math.sin(cycle) * 5 * s.moving;
      const lift = Math.max(0, Math.cos(cycle)) * 1.5 * s.moving;
      const rootX = roots[i];
      const rootY = side * 5;
      const footX = reach[i] + swing;
      const footY = side * (spread[i] - lift);
      // Two bends: a high knee near the body, then the lower leg angling down.
      const kneeX = rootX + (footX - rootX) * 0.35 + (i < 2 ? 2 : -2);
      const kneeY = side * (spread[i] - 3);
      const ankleX = rootX + (footX - rootX) * 0.75;
      const ankleY = side * (spread[i] + 1);
      ctx.beginPath();
      ctx.moveTo(rootX, rootY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(ankleX, ankleY);
      ctx.lineTo(footX, footY);
      ctx.stroke();
    }
  }
}

// Pedipalps: an arm from the front of the carapace to a swollen claw whose
// two fingers open and close, each side at its own rhythm.
function drawPincers(ctx, s, time) {
  for (const side of [-1, 1]) {
    const bob = Math.sin(s.phase * Math.PI * 2 + side) * 1.2 * s.moving;
    const open = 0.15 + 0.3 * Math.max(0, Math.sin(time * 2.1 + side * 1.3));
    const shoulderX = 15;
    const shoulderY = side * 4;
    const elbowX = 20 + bob;
    const elbowY = side * 15;
    const wristX = 27 + bob;
    const wristY = side * 12;

    ctx.strokeStyle = SHELL_DARK;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(wristX, wristY);
    ctx.stroke();

    ctx.save();
    ctx.translate(wristX, wristY);
    ctx.rotate(-side * 0.35); // claws angle in toward each other

    // Fingers: the fixed one on the inside, the movable one swings outward.
    ctx.strokeStyle = SHELL_DARK;
    ctx.lineWidth = 2.2;
    for (const [angle, len] of [
      [-side * 0.12, 10],
      [side * open, 9],
    ]) {
      ctx.save();
      ctx.translate(5, 0);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.6, -side * 1.5, len, side * 0.5);
      ctx.stroke();
      ctx.restore();
    }

    // Hand
    ctx.fillStyle = SHELL;
    ctx.beginPath();
    ctx.ellipse(2, 0, 5.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.ellipse(2, -side * 1.2, 3, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Carapace in front, then the segmented mesosoma tapering toward the tail.
function drawBody(ctx) {
  // Mesosoma: seven plates from x = 4 back to x = -19.
  const plates = 7;
  for (let i = plates - 1; i >= 0; i--) {
    const x = 4 - i * 3.3;
    const w = 9 - Math.max(0, i - 3) * 1.2;
    const grad = ctx.createLinearGradient(0, -w, 0, w);
    grad.addColorStop(0, SHELL_DARK);
    grad.addColorStop(0.5, SHELL);
    grad.addColorStop(1, SHELL_DARK);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x - 1.5, 0, 2.6, w, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(x - 1.5, 0, 2.6, w, 0, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  }

  // Carapace: rounded at the back, squared off at the front.
  const grad = ctx.createLinearGradient(0, -8, 0, 8);
  grad.addColorStop(0, SHELL_DARK);
  grad.addColorStop(0.5, SHELL_LIGHT);
  grad.addColorStop(1, SHELL_DARK);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(4, -8);
  ctx.quadraticCurveTo(12, -8.5, 17, -5);
  ctx.quadraticCurveTo(19, 0, 17, 5);
  ctx.quadraticCurveTo(12, 8.5, 4, 8);
  ctx.quadraticCurveTo(1, 0, 4, -8);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#140d06';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(13, side * 1.6, 1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.beginPath();
  ctx.ellipse(-4, -4, 9, 2, -0.05, 0, Math.PI * 2);
  ctx.fill();
}

// The tail (metasoma) as a chain of five segments plus the telson. It rises
// from the back of the body and arches up toward the sting, and it curls to
// one side or the other as it sways. Returns joint positions in local space:
// { x, y, z } with z = height above the ground.
const TAIL_SEGMENTS = [9, 9, 8.5, 8, 7.5]; // lengths, base to tip
const TELSON = 6;

function tailPoints(s, time) {
  const sway = Math.sin(time * 1.2) * 0.8 + Math.sin(time * 0.45) * 0.25;
  const bend = 0.42 * sway; // sideways curl per joint
  const arch = 0.24 + Math.sin(time * 1.7) * 0.03 + s.moving * 0.03; // upward curl per joint
  const points = [{ x: -19, y: 0, z: 2 }];
  let pitch = Math.PI - 0.35; // pointing back and a little up
  let yaw = 0;
  let { x, y, z } = points[0];
  for (const len of [...TAIL_SEGMENTS, TELSON]) {
    const horiz = -Math.cos(pitch) * len; // length along the ground, backward
    x -= horiz * Math.cos(yaw);
    y += horiz * Math.sin(yaw);
    z += Math.sin(pitch) * len;
    points.push({ x, y, z });
    pitch -= arch;
    yaw += bend;
  }
  return points;
}

function drawTail(ctx, pts) {
  ctx.lineCap = 'round';
  // Segments get slightly bigger as they rise toward the viewer.
  const scale = (p) => 1 + p.z * 0.012;
  const n = pts.length - 1; // last link is the telson
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const w = (5.2 - i * 0.35) * scale(b);
    ctx.strokeStyle = SHELL_DARK;
    ctx.lineWidth = w + 1.4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = i % 2 ? SHELL : SHELL_LIGHT;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Telson: a bulb with a hooked stinger at the end.
  const a = pts[n - 1];
  const b = pts[n];
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const len = Math.max(2, Math.hypot(b.x - a.x, b.y - a.y));
  const k = scale(b);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(angle);
  ctx.fillStyle = SHELL_LIGHT;
  ctx.strokeStyle = SHELL_DARK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(len * 0.45, 0, len * 0.55 + 1, 3.2 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // The sting hooks forward, toward the head, whichever way the tail curls.
  ctx.strokeStyle = '#24170a';
  ctx.lineWidth = 1.6 * k;
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.quadraticCurveTo(b.x + 3 * k, b.y - 1 * k, b.x + 4.5 * k, b.y + 1.5 * k);
  ctx.stroke();
}
