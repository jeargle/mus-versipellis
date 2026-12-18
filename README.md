# mus-versipellis

the skin-changing mouse

A browser art toy driven by the mouse pointer. One full-window HTML canvas,
with switchable modes that each turn pointer movement into a different effect.

## Running

It's plain ES modules with no build step, but browsers won't load modules from
`file://`, so serve the folder over HTTP:

```sh
python3 -m http.server 8000
# or: npx serve .
```

Then open <http://localhost:8000>.

## Controls

- Move the pointer (mouse, pen or touch).
- `1`–`9` or the buttons in the corner switch modes. The URL hash (`#sparks`)
  picks the starting mode.
- `H` hides the mode bar.

## Modes

- **Beetle**: a beetle walks along the path you trace, facing its direction of
  travel.
- **Scorpion**: a scorpion follows your path the same way, on eight legs,
  snapping its pincers, with its tail curled over its back and swaying.
- **Slug**: a slug creeps slowly along your path, bending its body to follow
  it, and leaves a slime trail that stays for as long as the mode is on. Where
  the path crosses itself, the new slime goes over the old.
- **Centipede**: a centipede runs along your path, its long body bending to
  follow the head. Its legs step in waves that ripple from head to tail, the
  two legs of each segment half a step apart, with planted feet staying put
  on the ground. At speed its body swings from side to side.
- **Sparks**: sparks fly in the direction you move, with speed and spread
  following the pointer's speed.

## Layout

```
index.html, style.css
src/main.js          canvas sizing (devicePixelRatio), rAF loop, mode switching
src/pointer.js       pointer position, velocity and heading from recent samples
src/path-follower.js a walker that follows the traced path (used by beetle, scorpion, slug, centipede)
src/body-trail.js    where a walker's head has been, for bending long bodies (slug, centipede)
src/modes/index.js   mode registry and the mode interface
src/modes/*.js       one file per mode
```

## Adding a mode

Create `src/modes/yourmode.js` exporting a factory that returns
`{ name, frame(ctx, pointer, dt, width, height), resize?(w, h), dispose?() }`,
then add it to the list in `src/modes/index.js`. Drawing is in CSS pixels;
each mode clears (or fades) the canvas itself. `pointer` exposes `x`, `y`,
`vx`, `vy`, `speed`, `heading`, `inside`, `down` and the raw `samples` from
the last second.

For a creature that walks along the traced path, use `createPathFollower()`
from `src/path-follower.js`: call `record(pointer)` and `step(dt)` each frame,
then draw at its `x`, `y`, `heading`, using `phase` and `moving` for the gait.
Options such as `baseSpeed`, `catchUp` and `maxSpeed` set how fast it goes.
For a long body that bends along the path, add a `createBodyTrail()` from
`src/body-trail.js`: call `add(x, y)` with the walker's position each frame
and draw along the points from `spine(n)`, nose first.
