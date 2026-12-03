---
title: Normal maps
summary: Fake fine bumps on a flat surface with a texture of directions.
topic: light-and-surfaces
order: 5
caption: >-
  Two flat square panels stand side by side while a small lamp circles in front of them. The
  left panel is plain and shades evenly. The right panel has a normal map of a brick wall, so the
  light catches the edges of bricks that are not there. A small picture on the right shows the
  map itself. Switch on the wireframe to see that both panels are the same two triangles.
prompt: >-
  Add surface detail to the low-polygon model with a tangent-space normal map baked from the
  detailed version. Import the map as linear data, not as a colour image, and make sure the mesh
  has tangents. Expose a strength value from 0 to 2, and flip the green channel if bumps show up
  as dents.
related: [surface-normals, pbr-materials, fragment-shaders]
---

## How it works

Lighting depends on the [normal](../../glossary/#normal), the direction a surface faces. That direction usually comes from the [mesh](../../glossary/#mesh), so a flat wall faces one way everywhere and shades evenly. A [normal map](../../glossary/#normal-map) is a [texture](../../glossary/#texture) that stores a direction in every [texel](../../glossary/#texel). While it shades each pixel, the [fragment shader](../../glossary/#fragment-shader) reads the direction from the map and uses it in place of the flat one.

The shape does not change. Only the lighting does. Light now falls across the surface as if it had grooves and rivets, for the price of one texture read. The three parts of each direction are stored as red, green and blue. Most texels point straight out, and straight out is stored as a pale blue, which is why a normal map looks mostly lilac and blue.

## Where you use it

- Brick, stone, wood grain, woven cloth and other fine surface detail.
- Moving the detail of a sculpt with millions of triangles onto a model with a few thousand. This is called baking.
- Rivets, seams, panel lines and scratches on machines.
- Small ripples on water, scrolled over time.
- Pores, wrinkles and stitching on characters.

## Watch out for

- The outline stays flat. Along the edge of the shape, or seen at a low angle, the bumps vanish. Large forms need real triangles.
- A normal map is data, not colour. Imported as a colour image, it gets a brightness curve that bends every direction.
- Tools disagree on whether green means up or down. If bumps look like dents, flip the green channel.
- The directions are measured from the surface itself, in what is called [tangent space](../../glossary/#tangent-space). The mesh needs tangents and a clean UV layout, or seams will show.
- The bumps cast no shadows on each other and hide nothing behind them. Up close the surface can look painted.
