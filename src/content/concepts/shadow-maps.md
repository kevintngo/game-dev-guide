---
title: Shadow maps
summary: A shadow is a picture taken from the light.
topic: light-and-surfaces
order: 3
caption: >-
  A lamp lights a small scene. The dotted box is the area that the lamp's shadow map covers.
  Lower the resolution and the shadow edges break into blocks. Widen the covered area and the
  same pixels are spread over more ground, so the shadows get rough again.
prompt: >-
  Set up shadow mapping for the main directional light: fit the shadow camera tightly around the
  area the player can see, use a 2048 pixel map with soft filtering, and add a small normal bias
  to remove stripes on lit surfaces. Use cascades for large outdoor views, and let only the
  objects that matter cast shadows.
related: [surface-normals, level-of-detail]
---

## How it works

To know if a point is in shadow, the engine first draws the scene from the light's point of view. It keeps only the depth: how far away the nearest surface is in each pixel. That picture is the shadow map.

Later, while drawing the real image, each pixel asks the map one question: is something closer to the light than I am? If so, the pixel is in shadow.

Shadow quality is a budget. The map has a fixed number of pixels, and they are spread over the area the light covers. A tight area gives crisp shadows. A wide area gives blocky ones.

## Where you use it

- Sunlight and moonlight in outdoor scenes.
- Spotlights, torches and car headlights.
- Grounding characters, so they look like they stand on the floor and do not float.

## Watch out for

- Stripes on lit surfaces, often called shadow acne, come from rounding in the depth values. A small bias fixes them.
- Too much bias makes the shadow slide away from the object's feet.
- Every light that casts shadows draws the scene one more time. Give that job to one or two lights only.
- A soft round blob under a character is far cheaper than a real shadow, and is often enough on mobile.
