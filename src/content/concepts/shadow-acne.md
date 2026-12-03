---
title: Shadow acne
summary: Stripes of shadow on surfaces that should be fully lit.
topic: pitfalls-and-fixes
order: 3
caption: >-
  Two round floors carry the same shapes under one low light. The left side uses no shadow bias,
  so every lit surface is covered in dark stripes that crawl as the light sways. The right side
  uses the bias from the slider. At about 10 centimetres it is clean. Set it to zero and the
  stripes return. Set it high and each shadow comes loose from the shape that casts it.
prompt: >-
  Remove the shadow acne on the main light: add a small slope-scaled depth bias and a normal
  bias of about one shadow map pixel, and raise them only until the stripes on lit surfaces are
  gone. Stop before shadows detach from the feet of objects. Fit the shadow camera tightly
  around the visible area, or raise the map to 2048 pixels, so that a smaller bias is enough.
related: [shadow-maps, surface-normals, z-fighting]
---

## What you see

Surfaces that face the light are covered in thin dark stripes, rings or a fine grid. The pattern crawls when the light or the camera moves. It is strongest where light hits a surface at a low angle, such as the ground at sunset.

Raise the bias too far and the opposite fault appears. Shadows no longer touch the things that cast them, so objects seem to float. This is called [peter-panning](../../glossary/#peter-panning). Thin objects lose their shadow first.

## Why it happens

A [shadow map](../../glossary/#shadow-map) is a picture of the scene taken from the light. Each pixel stores one depth: how far the nearest surface is from the light. To shade a point, the [shader](../../glossary/#shader) asks if that point is further from the light than the stored depth. If so, it is in shadow.

One pixel of the map covers a patch of the surface, often several centimetres wide. On a tilted surface, that patch is not all at one depth, but the map keeps only one value for it. So half of the patch lies a little behind the stored depth, and the test says the surface is in its own shadow. The other half passes. The result is one dark stripe per pixel of the shadow map.

## How to fix it

- Add a [shadow bias](../../glossary/#shadow-bias): treat every surface as slightly closer to the light during the test. Use just enough to remove the stripes.
- Prefer a slope-scaled bias, which grows as the surface tilts away from the light. Surfaces that face the light need almost none.
- Add a normal bias, which moves the tested point a little way along the surface [normal](../../glossary/#normal). It removes stripes with much less floating than a plain depth bias.
- Make the pixels smaller. A tighter shadow camera or a larger map means less depth error, so less bias is needed.
- Draw back faces into the shadow map for closed objects. The error then lands on the dark side, where nobody sees it.
