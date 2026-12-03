---
title: Instancing
summary: Draw one mesh thousands of times in a single call.
topic: performance
order: 2
caption: >-
  A forest built from a single tree. With instancing on, every trunk is drawn in one call and
  every crown in another, so the whole forest takes two draw calls. Switch it off and each tree
  needs its own two calls. Raise the tree count and watch the readout.
prompt: >-
  Render repeated objects with GPU instancing: use one shared mesh and one material per object
  type, store a transform matrix and an optional colour for each instance, and submit them all in
  a single instanced draw call. Group instances into chunks so they can be culled, and update
  only the instances that changed.
related: [level-of-detail, frustum-culling]
---

## How it works

Each time the <abbr title="central processing unit">CPU</abbr> tells the <abbr title="graphics processing unit">GPU</abbr> to draw a mesh with a material, that is one [draw call](../../glossary/#draw-call). The drawing itself is fast. The telling is slow. A thousand separate trees means a thousand rounds of setup, and the frame rate drops long before the graphics chip is busy.

Instancing sends the [mesh](../../glossary/#mesh) once, along with a list of positions, rotations and scales. The graphics chip stamps out a copy for every entry in the list, all in one call. Every copy shares the same mesh and material, but each can have its own [transform](../../glossary/#transform) and colour.

## Where you use it

- Grass, trees and rocks.
- Crowds and large armies.
- Bullets, debris and particles.
- Tiles, bricks and other building blocks.

## Watch out for

- A different material breaks the batch. Vary instances with a colour per instance, not with new materials.
- Thousands of instances in one batch are culled as one. Split a large field into chunks so off-screen chunks can be skipped.
- Moving every instance every frame means rebuilding the whole list on the processor. Move them in a [shader](../../glossary/#shader) when you can.
