---
title: Anti-aliasing
summary: Smooth the stair-steps on slanted edges.
topic: drawing-the-frame
order: 4
caption: >-
  Two coarse screens show the same slowly turning triangle. On the left each pixel takes one
  sample at its centre, so it is fully on or fully off, and the edges form steps that crawl as
  the shape turns. On the right each pixel takes several samples and is shaded by the share of
  them that the shape covers. One pixel is shown enlarged with its sample points, drawn large
  where the shape covers them.
prompt: >-
  Turn on multisample anti-aliasing with 4 samples per pixel for the main render target and
  resolve it before any post-processing. If the frame budget is too tight for that, switch to
  temporal anti-aliasing: shift the camera projection by less than one pixel each frame, blend
  about 10 percent of the new frame into the history, and drop the history wherever its colour
  is far from the new frame.
related: [rasterisation, texture-shimmer, post-processing]
---

## How it works

A [pixel](../../glossary/#pixel) can show only one flat colour, and a plain renderer decides that colour from a single point at the centre. A slanted edge therefore turns into a row of steps. This is [aliasing](../../glossary/#aliasing). When the shape moves, the steps crawl along the edge, and the eye catches it at once.

Anti-aliasing tests several points inside each pixel. If the shape covers three points out of four, the pixel gets three quarters of the shape's colour and one quarter of what lies behind. The steps are still there, but they are soft enough to read as a straight line.

There are several ways to get the extra samples:

- Supersampling draws the whole picture at a larger size and shrinks it. It looks best and costs the most.
- Multisampling takes extra samples only to find how much of a pixel a triangle covers. The colour is still worked out once per pixel.
- Post-process methods look for edges in the finished picture and blur along them. They are cheap and a little soft.
- Temporal methods take one sample per pixel, move it slightly every [frame](../../glossary/#frame) and blend the result with earlier frames.

## Where you use it

- Thin things: wires, fences, railings, hair and distant roof lines.
- Slow camera moves, where crawling edges are easiest to see.
- Screens with large pixels, such as a low resolution handheld or a headset close to the eye.
- A graphics setting, so players can trade sharpness for speed.

## Watch out for

- The cost climbs with the sample count. Four samples mean four times the coverage tests and a much larger frame in memory.
- Multisampling smooths the edges of triangles only. It does nothing for shimmer inside a [texture](../../glossary/#texture), for cut-out leaves or for bright glints.
- Temporal methods can leave a faint trail behind moving objects and blur the picture in motion.
- Post-process methods soften text and fine detail along with the edges. Draw the menus after this step.
