---
title: Z-fighting
summary: Two surfaces at the same depth flicker against each other.
topic: pitfalls-and-fixes
order: 1
caption: >-
  Two purple decals lie on a table that rocks slowly. The left decal sits in the same plane as
  the table top, so it breaks into torn stripes that crawl as the view changes. The right decal
  is drawn with a depth offset and stays solid. Widen the gap to make the left decal solid too,
  then shrink the near plane to see that the same gap is no longer enough.
prompt: >-
  Fix the z-fighting on the decals: draw each decal with a depth offset (polygon offset) so it
  always wins against the surface under it, or lift it at least 2 millimetres along the surface
  normal. Set the camera's near plane to 0.1 metres or more and keep the far plane as close as
  the level allows. Delete faces that are hidden under another face in the same plane.
related: [shadow-acne, frustum-culling]
---

## What you see

Part of a surface flickers between two colours. The pattern looks like torn stripes or the teeth of a saw, and it crawls when the camera moves. It shows up where two surfaces lie in the same plane: a [decal](../../glossary/#decal) on a wall, a road on the ground, two floor pieces that overlap.

It gets worse with distance. A poster that looks fine up close can start to flicker when you walk away from it.

## Why it happens

For every pixel, the [GPU](../../glossary/#gpu) keeps the distance to the nearest surface drawn so far. This store is the [depth buffer](../../glossary/#depth-buffer). A new surface is drawn only where it is nearer than the stored value.

The stored value has limited precision. When two surfaces are closer together than the smallest step the buffer can hold, the test can go either way. Tiny rounding errors decide the winner, and they differ from pixel to pixel and from [frame](../../glossary/#frame) to frame.

The steps are not spread evenly. Most of them sit just in front of the camera, right behind the [near plane](../../glossary/#clipping-planes). Far away, one step can be several centimetres deep. A very small near plane distance wastes even more steps on the first few millimetres.

## How to fix it

- Do not put two surfaces in the same plane. Lift the decal a little along the surface [normal](../../glossary/#normal), or delete the face under it.
- Draw decals with a depth offset, also called [polygon offset](../../glossary/#polygon-offset). It nudges the depth value, not the shape, so the decal always wins.
- Push the near plane out as far as the game allows. Going from 1 centimetre to 10 centimetres gives ten times finer steps in the distance.
- Pull the far plane in. It helps less than the near plane, but it is free.
- For very large views, ask your engine for a reversed depth buffer. It spreads the precision far more evenly.
