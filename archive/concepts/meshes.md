---
title: Meshes and triangles
summary: Every 3D shape is a skin of triangles.
topic: drawing-the-frame
order: 1
caption: >-
  A rock turns slowly, drawn as flat triangles with their edges marked. The view can switch to
  edges only or to corner points only, and the detail control adds triangles, so the rock gets
  rounder while the counts climb. Beside it a hollow half shell turns. With backface culling on,
  its inside vanishes whenever the open side faces the viewer.
prompt: >-
  Build the model as an indexed triangle mesh: one shared list of vertices with position, normal
  and UV, and an index list with three entries per triangle. Wind every triangle anticlockwise
  when seen from outside and leave backface culling on. Keep this prop under 2,000 triangles, and
  make the material double sided only for thin things such as leaves and cloth.
related: [rasterisation, surface-normals, level-of-detail]
---

## How it works

A [mesh](../../glossary/#mesh) is a list of points in space and a list of triangles that join them. Each point is a [vertex](../../glossary/#vertex). Three vertices make a triangle, and many triangles side by side make a surface. There is nothing inside. The model is a thin skin, like a paper lantern.

Triangles are used because three points always lie flat, and a [GPU](../../glossary/#gpu) is built to draw them fast. A curve is made of many small flat faces. More triangles give a rounder shape and take longer to draw.

Each triangle has a front and a back, set by the order of its three corners. [Backface culling](../../glossary/#backface-culling) skips every triangle that shows its back to the camera. On a closed model those triangles are hidden anyway, so about half of the work is saved.

## Where you use it

- Every character, prop and piece of terrain you see in a 3D game.
- Collision, with a second, much simpler mesh that the player never sees.
- Lower detail versions of a model for when it is far away. See [LOD](../../glossary/#lod).
- Carrying extra data. Each vertex can also hold a [normal](../../glossary/#normal), a [UV](../../glossary/#uv) position and a colour.
- Saving memory: neighbouring triangles share their corners through an index list.

## Watch out for

- A shape with one skin, such as a leaf, a flag or a cape, vanishes when seen from behind. Make its material double sided.
- Faces that point the wrong way look like holes. Flip them in the modelling tool, and do not turn culling off for the whole model to hide them.
- A hard edge needs two copies of each vertex, one for each face direction. The vertex count in the game is often higher than the modelling tool shows.
- Triangles smaller than a pixel, and long thin slivers, cost time and add nothing you can see.
- Faces with four or more sides are split into triangles on export. Check that the split did not bend a flat face.
