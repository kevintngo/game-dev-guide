---
title: Surface normals
summary: The way a surface faces decides how bright it is.
topic: light-and-surfaces
order: 1
caption: >-
  A faceted gem sits under a lamp that circles it. A short line sticks straight out of every
  face. That line is the normal. Faces whose normal points toward the lamp are bright, and faces
  that point away are dark. Switch to smooth normals and the same gem shades like a round ball.
prompt: >-
  Use surface normals for lighting and for gameplay. Light each pixel by the dot product of its
  normal and the direction to the light, clamped at zero. On a collision, reflect the velocity
  around the hit normal to bounce, and treat a surface as walkable ground only when the up
  component of its normal is above 0.7.
related: [pbr-materials, raycasting]
---

## How it works

A [normal](../../glossary/#normal) is an arrow of length one that points straight out of a surface. It answers one question: which way does this bit of surface face?

Lighting compares the normal with the direction to the light. If they point the same way, the surface is fully lit. If they are at a right angle, it gets no light. The comparison is a [dot product](../../glossary/#dot-product), one of the cheapest calculations in graphics.

Normals are stored on each [vertex](../../glossary/#vertex). Give every face its own normals and you get hard, faceted edges. Share and average them between neighbouring faces and the same triangles shade like a smooth curve.

## Where you use it

- Every lit surface in every 3D game.
- Bouncing a ball or a bullet off a wall at the right angle.
- Telling floor from wall from ceiling, for walking and climbing.
- Laying decals, footprints and placed objects flat on the ground.
- Normal maps, which fake fine bumps by storing a normal per [texel](../../glossary/#texel).

## Watch out for

- Flipped normals make faces look dark or disappear, as if the mesh were inside out. This is common in imported and generated models.
- Smooth normals across a sharp corner make the edge look puffy. Split the vertices along hard edges.
- Scaling an object unevenly bends its normals. Normalise them again after the transform.
