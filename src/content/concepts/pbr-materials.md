---
title: Physically based materials
summary: Describe a surface by what it is made of, and it looks right in any light.
topic: light-and-surfaces
order: 2
caption: >-
  One shape under studio lighting. Roughness changes how sharp the reflections are, from mirror
  to chalk. Metalness switches between a painted surface and bare metal. The row of small balls
  at the back shows the full roughness range, from 0 on the left to 1 on the right.
prompt: >-
  Use physically based materials with the metal and roughness workflow: give each surface a base
  colour, a roughness from 0 for a mirror to 1 for chalk, and a metalness of either 0 or 1. Light
  the scene with an environment map so reflections have something to show, and keep base colours
  away from pure black and pure white.
related: [surface-normals, uv-mapping]
---

## How it works

Physically based rendering, or <abbr title="physically based rendering">PBR</abbr>, describes a surface by what it is made of, not by how it should look under one particular light.

Three values do most of the work:

- **Base colour** is the paint.
- **Roughness** says how blurred the reflections are. Low is polished. High is matte.
- **Metalness** says if the surface is a metal. Metals tint their reflections with their own colour. Everything else reflects light as it is.

Because these values describe the material and not the lighting, the same asset looks right at noon, at night and indoors. This is why generated 3D models usually ship with these maps.

## Where you use it

- Any realistic or semi-realistic art style.
- Assets that must work in many scenes and lighting setups.
- Models from image-to-3D tools, which can output colour, roughness and metalness [textures](../../glossary/#texture).

## Watch out for

- Metalness is almost always 0 or 1. In-between values only belong on the thin border between materials, such as chipped paint.
- A metal with nothing to reflect looks black. Add an environment map.
- Shadows and highlights painted into the base colour fight with the real lighting. Generated textures often have this problem, so ask for flat, evenly lit colour.
