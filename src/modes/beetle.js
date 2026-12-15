// A beetle walks along the path the pointer has traced, turning to face its
// direction of travel. The path following lives in ../path-follower.js; this
// file only draws the beetle.

import { createPathFollower, drawPath } from '../path-follower.js';

export function createBeetle() {
  const beetle = createPathFollower({
    spacing: 8, // px between recorded path points
    baseSpeed: 90, // px/s when the path is short
    maxTurn: 7, // rad/s
    stride: 22, // px travelled per full leg cycle
  });

  return {
    name: 'Beetle',

    resize(width, height) {
      if (!beetle.placed) beetle.place(width / 2, height / 2);
    },

    frame(ctx, pointer, dt, width, height) {
      beetle.record(pointer);
      beetle.step(dt);

      ctx.fillStyle = '#e8dcc2';
      ctx.fillRect(0, 0, width, height);
      drawPath(ctx, beetle);
      drawBeetle(ctx, beetle);
    },

    dispose() {
      beetle.clear();
    },
  };
}

// Body points along +x in local space. Roughly 44 px long.
function drawBeetle(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.heading);

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
  ctx.beginPath();
  ctx.ellipse(-1, 3, 20, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs: tripod gait. Legs alternate between two groups half a cycle apart.
  ctx.strokeStyle = '#1d1712';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const roots = [8, 0, -8]; // front, middle, back attachment x
  const reach = [16, 2, -16]; // where each foot rests, x
  for (let i = 0; i < 3; i++) {
    for (const side of [-1, 1]) {
      // Tripod: front & back on one side move with the middle on the other.
      const group = (i === 1) === (side === 1) ? 0 : 0.5;
      const swing = Math.sin((b.phase + group) * Math.PI * 2) * 6 * b.moving;
      const rootX = roots[i];
      const rootY = side * 6;
      const footX = reach[i] + swing;
      const footY = side * 19;
      const kneeX = (rootX + footX) / 2 + (i - 1) * -2;
      const kneeY = side * 15;
      ctx.beginPath();
      ctx.moveTo(rootX, rootY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();
    }
  }

  // Antennae
  ctx.lineWidth = 1.2;
  for (const side of [-1, 1]) {
    const wiggle = Math.sin(b.phase * 3 + side) * 1.5;
    ctx.beginPath();
    ctx.moveTo(19, side * 3);
    ctx.quadraticCurveTo(26, side * 7, 30 + wiggle, side * 11);
    ctx.stroke();
  }

  // Abdomen / wing cases
  const grad = ctx.createLinearGradient(0, -12, 0, 12);
  grad.addColorStop(0, '#2b4a3a');
  grad.addColorStop(0.5, '#4f8a63');
  grad.addColorStop(1, '#1f3a2c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(-4, 0, 16, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Seam between the wing cases
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-19, 0);
  ctx.stroke();

  // Thorax
  ctx.fillStyle = '#23332a';
  ctx.beginPath();
  ctx.ellipse(12, 0, 5, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = '#16201a';
  ctx.beginPath();
  ctx.ellipse(18, 0, 3.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.ellipse(-2, -5, 9, 2.5, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
