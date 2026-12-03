---
title: Level of detail
summary: Use a cheaper mesh when the object is far away.
topic: performance
order: 3
caption: >-
  A rock glides away from a camera and back. Each time it crosses a dotted distance line, it
  swaps to a mesh with fewer triangles. The readout shows the triangle count and how much of the
  camera's view the rock fills.
prompt: >-
  Add level of detail to the props: make three versions of each mesh at about 100, 30 and 8
  percent of the triangles, switch by how much of the screen height the object covers and not by
  raw distance, and overlap the switch points by 10 percent so a mesh on the border does not
  flicker between two levels.
related: [instancing, frustum-culling]
---

## How it works

A model that fills the screen needs many triangles to look smooth. The same model far away covers a handful of pixels, and most of those triangles are wasted work. Level of detail, or <abbr title="level of detail">LOD</abbr>, keeps several versions of a [mesh](../../glossary/#mesh) and shows a simpler one as the object gets smaller on screen.

Good switch points are set by size on screen, not by distance. That way a huge building and a small barrel both switch at the moment their detail stops being visible.

## Where you use it

- Rocks, trees and buildings in open worlds.
- Characters in crowds.
- Terrain, which is often split into tiles with their own levels.
- Generated meshes: many image-to-3D models can output a low-triangle version directly.

## Watch out for

- A visible jump at the switch is called popping. Fade between levels, or keep the outline of each level close to the last.
- A mesh that sits right on a switch point can flicker. Add a small overlap, known as [hysteresis](../../glossary/#hysteresis).
- The outline matters more than the inside. Remove inner detail first.
- Every level takes memory and time to make. Three levels are enough for most props.
