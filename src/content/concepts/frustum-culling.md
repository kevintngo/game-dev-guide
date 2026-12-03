---
title: Frustum culling
summary: Skip everything the camera cannot see.
topic: scenes-and-space
order: 4
caption: >-
  A camera in the middle of a field turns slowly. The dotted wedge is its frustum, the space it
  can see. Blocks inside the wedge are drawn solid. Blocks outside are skipped and shown as faint
  outlines. The readout counts how many are drawn.
prompt: >-
  Add frustum culling: each frame, build the camera frustum from its view and projection
  matrices, test every object's bounding sphere against the six planes, and skip both drawing and
  animating anything that is fully outside. Keep the bounds slightly generous so objects do not
  pop in at the edge of the screen.
related: [level-of-detail, instancing]
---

## How it works

The [frustum](../../glossary/#frustum) is the region a camera can see. It is a pyramid with the tip cut off: narrow at the near plane, close to the lens, and wide at the far plane.

Culling means skipping work. Before drawing, the engine wraps each object in a simple shape, its [bounding volume](../../glossary/#bounding-volume), and tests that shape against the six flat sides of the frustum. If the shape is fully outside, the object is never sent to the <abbr title="graphics processing unit">GPU</abbr>.

Most engines do this for you. It is still worth knowing, because it only works when objects are separate and their bounds are correct.

## Where you use it

- Any scene with more objects than fit on screen at once.
- Skipping animation and effects for characters nobody can see.
- Deciding which chunks of a large world to load.

## Watch out for

- One huge merged mesh cannot be partly culled. If any corner is on screen, all of it is drawn.
- If a [shader](../../glossary/#shader) or an animation moves a mesh outside its bounds, the object vanishes at the screen edge. Grow the bounds to fit.
- Frustum culling does not know about walls. Objects hidden behind other objects are still drawn. Skipping those is a separate technique called occlusion culling.
