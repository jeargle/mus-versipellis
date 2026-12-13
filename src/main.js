import { PointerTracker } from './pointer.js';
import { modes } from './modes/index.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const hud = document.getElementById('hud');

let width = 0;
let height = 0;

// Size the backing store to the window in device pixels, and scale the
// context so drawing code works in CSS pixels.
function resize() {
  const dpr = window.devicePixelRatio || 1;
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  current?.resize?.(width, height);
}

const pointer = new PointerTracker(canvas);

// --- Mode switching ---------------------------------------------------------

let current = null;
let currentIndex = -1;

function setMode(index) {
  if (index < 0 || index >= modes.length || index === currentIndex) return;
  current?.dispose?.();
  currentIndex = index;
  current = modes[index].create();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  resize();
  history.replaceState(null, '', '#' + modes[index].id);
  renderHud();
}

function renderHud() {
  hud.innerHTML = '';
  modes.forEach((m, i) => {
    const b = document.createElement('button');
    b.textContent = `${i + 1} ${m.name}`;
    b.className = i === currentIndex ? 'active' : '';
    b.addEventListener('click', () => setMode(i));
    hud.appendChild(b);
  });
  const hint = document.createElement('span');
  hint.textContent = 'H hides this';
  hud.appendChild(hint);
}

window.addEventListener('keydown', (e) => {
  if (e.key >= '1' && e.key <= '9') setMode(Number(e.key) - 1);
  else if (e.key === 'h' || e.key === 'H') hud.hidden = !hud.hidden;
});

window.addEventListener('resize', resize);

function modeFromHash() {
  return modes.findIndex((m) => m.id === location.hash.slice(1));
}
window.addEventListener('hashchange', () => setMode(modeFromHash()));
setMode(Math.max(0, modeFromHash()));

// --- Animation loop -----------------------------------------------------------

let last = performance.now();
function loop(now) {
  // Clamp dt so a backgrounded tab doesn't cause a huge jump on return.
  const dt = Math.min((now - last) / 1000, 1 / 20);
  last = now;
  pointer.update(now);
  current.frame(ctx, pointer, dt, width, height);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
