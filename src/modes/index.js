// Mode registry. A mode module exports a factory that returns an object with:
//
//   name:     display name
//   resize?(width, height)            called on start and whenever the canvas resizes
//   frame(ctx, pointer, dt, width, height)
//                                     draw one frame; dt is seconds since last frame
//   dispose?()                        called when switching away
//
// Coordinates are CSS pixels; the device-pixel-ratio scaling is already
// applied to ctx. Each mode owns clearing the canvas, so it can choose to
// clear fully or leave fading trails.

import { createBeetle } from './beetle.js';
import { createCentipede } from './centipede.js';
import { createScorpion } from './scorpion.js';
import { createSlug } from './slug.js';
import { createSparks } from './sparks.js';

export const modes = [
  { id: 'beetle', name: 'Beetle', create: createBeetle },
  { id: 'sparks', name: 'Sparks', create: createSparks },
  { id: 'scorpion', name: 'Scorpion', create: createScorpion },
  { id: 'slug', name: 'Slug', create: createSlug },
  { id: 'centipede', name: 'Centipede', create: createCentipede },
];
