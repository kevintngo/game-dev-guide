---
title: Baked lighting
summary: Work the lighting out once and store it in a texture.
topic: light-and-surfaces
order: 8
caption: >-
  One lamp lights a floor with pillars. On the left half the shadows are worked out every frame.
  On the right half they are read from the image standing behind it, the lightmap, which was
  painted once. A red block walks on each half. The left one casts a shadow. The right one casts
  none, because it was not there when the image was made.
prompt: >-
  Bake the static lighting: mark the level geometry and its lights as static, give each mesh a
  second UV set with no overlaps, and bake direct light, shadows and bounced light into
  lightmaps at about 10 texels per metre. Keep one real-time shadow map for moving characters,
  and place light probes so that they pick up the baked light as they move.
related: [ambient-occlusion, shadow-maps, uv-mapping]
---

## How it works

A wall that never moves, lit by a lamp that never moves, looks the same in every [frame](../../glossary/#frame). So the light on it can be worked out once, before the game runs, and stored in a [texture](../../glossary/#texture) called a [lightmap](../../glossary/#lightmap).

A program called a baker does the work. For every [texel](../../glossary/#texel) of the lightmap it finds the matching point on the surface, tests for a clear line to each light and adds up the light that arrives. The baker is allowed to be slow, so it can also follow light as it bounces off other surfaces, which is far too costly to do live.

While the game runs, the surface only multiplies its colour by the lightmap. That is one texture lookup: no shadow map and no loop over the lights.

## Where you use it

- Buildings, terrain and props that stay where they are.
- Phones and headsets, where live shadows cost too much.
- Soft bounced light indoors.
- Rooms with many lamps. Once baked, a hundred lights cost the same as one.
- Mixed set-ups: baked light for the level, plus one live light and shadow for the characters.

## Watch out for

- Nothing baked can change. A lamp that is switched off still lights its wall, and a door that opens leaves its shadow behind. Turn on "Move the lamp" in the demo to see it.
- Moving objects get no baked shadow and no baked light. They need a live shadow and light probes, which are stored samples of the baked light in open space.
- Every surface needs its own area of the lightmap. That takes a second [UV](../../glossary/#uv) set with no overlaps and a few texels of padding, or light bleeds across.
- Size is a trade. Too few texels make blocky shadow edges. Too many use a lot of memory.
- A bake of a large level can take minutes or hours, and any change to the level needs a new bake.
