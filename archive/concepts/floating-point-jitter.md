---
title: Floating-point jitter
summary: Positions turn coarse when the numbers get large.
topic: pitfalls-and-fixes
order: 8
caption: >-
  A small figure built from separate blocks walks in a circle, and a cart rolls slowly beside it.
  Every position is rounded to the nearest value a 32-bit number can hold at the chosen distance
  from the world origin. At 4,000 kilometres the steps are 250 millimetres wide and are drawn as
  lines on the floor: the limbs jump and pull away from the body, and the cart moves in jerks.
  With the floating origin on, the world is centred on the walker and everything moves smoothly
  at any distance.
prompt: >-
  Fix the floating-point jitter far from the world origin with a floating origin. When the player
  is more than 2,000 metres from the origin, subtract the player's position from every object,
  the camera, the physics bodies and the particle systems in the same frame, and add it to a
  world offset stored in 64-bit numbers. Use that offset for saving, networking and anything else
  that needs true coordinates.
related: [z-fighting, transform-hierarchy, chunk-streaming]
---

## What you see

Far from the centre of the world, things start to shake. A character's hands and head tremble while it stands still. Slow objects move in small jumps. Parts that should touch pull apart and snap back, and the camera shudders as it follows. The further you travel, the worse it gets. Back near the origin, the same scene is steady.

## Why it happens

Most engines store a position as three 32-bit floating-point numbers. A number of this kind keeps about seven digits, and those digits have to cover the whole value. A coordinate of 2.345678 has six digits left for the part after the point. A coordinate of 2,345,678 has almost none.

So the gap between one value that can be stored and the next grows with the size of the number. At 10 metres from the origin the gap is about a thousandth of a millimetre. At 10 kilometres it is about a millimetre. At 4,000 kilometres it is 250 millimetres, and nothing can sit in between.

Each object is rounded to the nearest step by itself. Its parts land on different steps, and they shift against each other from one [frame](../../glossary/#frame) to the next.

## How to fix it

- Use a floating origin. When the player gets far from the origin, move the whole world so that the player is back near zero. Positions near the player are small numbers again, and small numbers are precise.
- Shift everything in the same frame: objects, camera, physics bodies, particles and trails. Anything left behind will jump.
- Keep the true position in 64-bit numbers somewhere else, for saving and for the map.
- Build a large world from pieces that each have their own origin, and store positions in the [local space](../../glossary/#local-space) of the piece. No stored number is ever large.
- Work out where each object is relative to the camera before the numbers are cut down to 32 bits, and send the [GPU](../../glossary/#gpu) that small result.
- With one unit as one metre, trouble starts a few kilometres out. Plan for it before the world grows.
