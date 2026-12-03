---
title: Transparency sorting
summary: See-through surfaces drawn in the wrong order hide what is behind them.
topic: pitfalls-and-fixes
order: 4
caption: >-
  Two turning platforms each carry three tinted glass panes, numbered 1 to 3, and a solid ball.
  The left platform always draws the panes in the order 1, 2, 3. For half of each turn the
  nearest pane is drawn first, and the panes behind it vanish where it covers them. The right
  platform sorts the panes from far to near every frame, so all three always show through each
  other. Turn off depth writing and the left panes come back, but their colours mix wrongly.
prompt: >-
  Fix the transparency sorting: draw all opaque objects first, then draw transparent objects
  sorted from far to near by distance to the camera, every frame. Keep depth testing on for
  transparent materials but turn depth writing off. Use alpha testing with a cutoff of 0.5,
  not blending, for foliage and fences, and split large transparent meshes that cross each other.
related: [overdraw, z-fighting, particle-systems]
---

## What you see

A window, a puff of smoke or a pane of water cuts a hole in the things behind it. Another transparent object is behind it, but that object is missing where the two overlap. The fault comes and goes as the camera moves round. From one side all looks right, and from the other side parts vanish.

A milder form shows no holes, but the colours are wrong. The glass that is further away seems to lie on top.

## Why it happens

Solid objects can be drawn in any order. The [depth buffer](../../glossary/#depth-buffer) keeps the nearest surface in each pixel and throws the rest away.

Transparent objects break that rule in two ways. First, a see-through pixel is a mix of its own colour and the colour already on screen. This is [alpha blending](../../glossary/#alpha-blending). The mix only looks right if the things behind were drawn first. Second, if the glass also writes its depth, the depth buffer treats it as a solid wall. Anything drawn later behind it is thrown away, even though you should see it through the glass.

So the result depends on the draw order. A fixed order is right from some viewpoints and wrong from the others. Solid objects are safe either way, because they are drawn before any glass.

## How to fix it

- Draw every solid object first. Then draw the transparent ones.
- Sort the transparent objects from far to near, every [frame](../../glossary/#frame), by their distance to the camera.
- Turn off depth writing for transparent materials, and leave depth testing on. A wrong order then gives a small colour error and not a hole.
- For leaves, hair and fences, use alpha testing: each pixel is either fully solid or absent. These need no sorting at all.
- Sorting works per object. Two transparent shapes that pass through each other cannot be sorted, so split them or keep them apart.
