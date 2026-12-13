// A beetle walks along the path the pointer has traced, turning to face its
// direction of travel. The pointer lays down waypoints; the beetle follows
// them in order, hurrying when it falls behind.

const WAYPOINT_SPACING = 8; // px between recorded path points
const BASE_SPEED = 90; // px/s when the path is short
const MAX_TURN = 7; // rad/s
const STRIDE = 22; // px travelled per full leg cycle

export function createBeetle() {
  const path = [];
  const beetle = { x: 0, y: 0, heading: -Math.PI / 2, phase: 0, moving: 0 };
  let placed = false;

  function remainingLength() {
    let len = 0;
    let px = beetle.x;
    let py = beetle.y;
    for (const p of path) {
      len += Math.hypot(p.x - px, p.y - py);
      px = p.x;
      py = p.y;
    }
    return len;
  }

  function step(dt) {
    // Speed up when the path ahead is long so the beetle doesn't lag forever.
    const ahead = remainingLength();
    const speed = BASE_SPEED + ahead * 0.6;
    let budget = speed * dt;
    let travelled = 0;

    while (budget > 0 && path.length) {
      const target = path[0];
      const dx = target.x - beetle.x;
      const dy = target.y - beetle.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.5) {
        path.shift();
        continue;
      }
      // Turn toward the target, limited by MAX_TURN.
      const want = Math.atan2(dy, dx);
      let diff = want - beetle.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const maxTurn = MAX_TURN * dt;
      beetle.heading += Math.max(-maxTurn, Math.min(maxTurn, diff));

      // Walk slower while turning sharply, so corners look natural.
      const align = Math.max(0.15, Math.cos(diff));
      const move = Math.min(budget * align, dist);
      beetle.x += (dx / dist) * move;
      beetle.y += (dy / dist) * move;
      budget -= move / align;
      travelled += move;
      if (move >= dist) path.shift();
      if (align < 1) break; // finish turning on the next frame
    }

    beetle.phase += travelled / STRIDE;
    const target = travelled > 0.01 ? 1 : 0;
    beetle.moving += (target - beetle.moving) * Math.min(1, dt * 10);
  }

  return {
    name: 'Beetle',

    resize(width, height) {
      if (!placed) {
        beetle.x = width / 2;
        beetle.y = height / 2;
        placed = true;
      }
    },

    frame(ctx, pointer, dt, width, height) {
      if (pointer.inside) {
        const last = path.length ? path[path.length - 1] : beetle;
        if (Math.hypot(pointer.x - last.x, pointer.y - last.y) >= WAYPOINT_SPACING) {
          path.push({ x: pointer.x, y: pointer.y });
        }
      }
      step(dt);

      ctx.fillStyle = '#e8dcc2';
      ctx.fillRect(0, 0, width, height);
      drawPath(ctx, beetle, path);
      drawBeetle(ctx, beetle);
    },

    dispose() {
      path.length = 0;
    },
  };
}

function drawPath(ctx, beetle, path) {
  if (!path.length) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(90, 70, 40, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  ctx.moveTo(beetle.x, beetle.y);
  for (const p of path) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.restore();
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
