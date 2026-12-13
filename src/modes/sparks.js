// Sparks fly off the pointer in its direction of motion. Faster strokes throw
// more sparks, further and faster. Trails fade instead of clearing.

const MAX_SPARKS = 4000;

export function createSparks() {
  const sparks = [];
  let carry = 0; // fractional spark count carried between frames

  function spawn(pointer, count) {
    const baseSpeed = pointer.speed;
    for (let i = 0; i < count && sparks.length < MAX_SPARKS; i++) {
      // Spread narrows as the pointer speeds up.
      const spread = 0.15 + 0.6 / (1 + baseSpeed / 400);
      const angle = pointer.heading + (Math.random() - 0.5) * 2 * spread;
      const speed = baseSpeed * (0.4 + Math.random() * 0.9);
      // Jitter the origin back along the stroke so fast moves don't clump.
      const back = Math.random() * 0.016;
      sparks.push({
        x: pointer.x - pointer.vx * back,
        y: pointer.y - pointer.vy * back,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.9,
        hue: 30 + Math.random() * 25,
      });
    }
  }

  return {
    name: 'Sparks',

    frame(ctx, pointer, dt, width, height) {
      // Fade the previous frame toward black.
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.fillRect(0, 0, width, height);

      if (pointer.inside && pointer.speed > 20) {
        carry += pointer.speed * dt * 0.25; // about one spark per 4 px of travel
        const n = Math.floor(carry);
        carry -= n;
        spawn(pointer, n);
      }

      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const drag = Math.pow(0.12, dt); // velocity multiplier per frame
      const gravity = 300;

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks[i] = sparks[sparks.length - 1];
          sparks.pop();
          continue;
        }
        const px = s.x;
        const py = s.y;
        s.vx *= drag;
        s.vy = s.vy * drag + gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        const k = s.life / s.maxLife; // 0 → 1 over its life
        const light = 90 - 45 * k;
        ctx.strokeStyle = `hsla(${s.hue - 30 * k}, 100%, ${light}%, ${1 - k})`;
        ctx.lineWidth = 2.2 * (1 - k) + 0.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    },

    dispose() {
      sparks.length = 0;
    },
  };
}
