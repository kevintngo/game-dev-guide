---
title: Texture shimmer
summary: Fine patterns crawl and sparkle in the distance.
topic: pitfalls-and-fixes
order: 5
caption: >-
  Two long tiled floors run into the distance and slide slowly toward the viewer. The left
  floor has no filtering. Its far part sparkles and forms false wavy patterns that are not in
  the texture. The right floor uses the filtering you choose. With mipmaps it is calm, but it
  blurs early. With anisotropic filtering as well, it stays calm and sharp much further away.
prompt: >-
  Stop the textures from shimmering in the distance: generate mipmaps for every texture, sample
  them with trilinear filtering, and turn on anisotropic filtering at 8 times or more for
  ground, roads and walls seen at a shallow angle. Use texture sizes that are powers of two,
  and keep nearest filtering only for magnified pixel art.
related: [uv-mapping, level-of-detail, texture-atlases]
---

## What you see

A brick wall, a fence or a tiled floor looks fine up close. Further away it sparkles as the camera moves. Thin lines flicker on and off. Regular patterns turn into slow, wavy bands that are not part of the [texture](../../glossary/#texture) at all. These false bands are a [moiré pattern](../../glossary/#moire). The effect is strongest on surfaces seen at a shallow angle, such as the ground ahead of you.

## Why it happens

Far away, many [texels](../../glossary/#texel) fall inside one pixel on screen. A pixel can show only one colour. With no filtering, the [GPU](../../glossary/#gpu) picks a single texel near the centre of the pixel and ignores the rest.

Which texel wins depends on tiny changes in the camera position. One frame it is a light square, the next it is a dark one, so the pixel flickers. Across the surface, these picks line up into false patterns. This fault is called [aliasing](../../glossary/#aliasing).

## How to fix it

- Turn on [mipmaps](../../glossary/#mipmap). The texture is stored again at half size, quarter size and so on, each one already averaged. The GPU reads the copy whose texels are about one pixel wide.
- Use trilinear filtering, so the change from one copy to the next is a smooth blend and not a visible line.
- Add [anisotropic filtering](../../glossary/#anisotropic-filtering) for floors and roads. Plain mipmaps blur a surface seen at a shallow angle, because one pixel covers a long, thin strip of it. Anisotropic filtering takes several samples along that strip and keeps it sharp.
- Avoid very fine, high-contrast detail in textures that will be seen from far away.
- Mipmaps need about one third more memory. That is almost always worth it.
