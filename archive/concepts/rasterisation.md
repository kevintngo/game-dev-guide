---
title: Rasterisation
summary: Turn a triangle into pixels, one covered square at a time.
topic: drawing-the-frame
order: 2
caption: >-
  A camera looks past a floating triangle at a panel of large squares that stands for the screen.
  A red marker visits the squares one by one and fills each square whose centre the triangle
  covers. In rasterise mode the corners are projected onto the screen and only the box of squares
  around them is tested, while in ray trace mode one ray leaves the eye through every square in
  turn. Both end with the same picture.
prompt: >-
  Write a software rasteriser for one triangle. Project its three corners to screen space, find
  their bounding box in whole pixels and clamp it to the screen. For each pixel in the box, test
  the pixel centre at (x + 0.5, y + 0.5) against the three edge functions and fill the pixel when
  all three have the same sign. Apply the top-left rule so a pixel on an edge shared by two
  triangles is drawn exactly once.
related: [meshes, anti-aliasing, fragment-shaders]
---

## How it works

A screen is a grid of small squares called [pixels](../../glossary/#pixel). A triangle is three points joined by straight edges. Rasterisation is the step that decides which pixels a triangle covers.

First the three corners are projected onto the screen. Then, for each pixel near the triangle, the [GPU](../../glossary/#gpu) asks one question: is the centre of this pixel on the inner side of all three edges? If it is, the pixel belongs to the triangle and gets a colour.

[Ray tracing](../../glossary/#ray-tracing) asks from the other end. Rasterisation takes each triangle and finds its pixels. Ray tracing takes each pixel, sends a ray from the eye through it and finds the triangle the ray hits. Rasterisation is faster, because a triangle only looks at the pixels around it. Ray tracing costs more, but a ray can carry on to find reflections and shadows.

## Where you use it

- Almost every real-time game draws this way. It runs on the GPU for every triangle in every [frame](../../glossary/#frame).
- Menus, text and sprites. A flat rectangle is two triangles and goes through the same step.
- Pictures drawn off screen, such as the depth picture behind a shadow.
- Ray tracing alongside it, for reflections and soft shadows, where the extra cost pays off.
- Judging cost. One huge triangle is cheap to set up and fills many pixels. A thousand tiny ones fill few pixels and still cost a thousand set-ups.

## Watch out for

- Only the centre of a pixel counts. A thin shape can pass between the centres and vanish, then pop back as it moves.
- Slanted edges come out as stair-steps. Anti-aliasing softens them.
- A triangle fills its pixels even where a nearer surface has already been drawn, unless the [depth buffer](../../glossary/#depth-buffer) rejects them first. Filling the same pixel many times is called [overdraw](../../glossary/#overdraw), and it wastes work.
- Two triangles that should meet along an edge must share the same corner positions. If they do not, single pixels along the join are left empty.
