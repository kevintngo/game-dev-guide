---
title: Texture atlases
summary: Pack many small images into one so they draw together.
topic: light-and-surfaces
order: 5
caption: >-
  Two boards fill with the same 24 cards, one card at a time. The cards on the left use six
  separate textures, and a red peg marks every card where the texture changes and a new draw call
  has to start. The cards on the right read from one atlas that holds all six pictures, so the
  whole board takes one draw call. Sort the cards by picture and the left side needs six calls,
  which is better but still not one.
prompt: >-
  Pack all the small sprites and interface icons into texture atlases of at most 2048 by 2048
  pixels. Leave 2 pixels of padding around each image and repeat its edge colours into the
  padding. Store a UV rectangle for each image, draw everything that shares an atlas in one
  batch, and sort the draw order by atlas where the layering allows it.
related: [uv-mapping, instancing]
---

## How it works

The graphics chip is fastest when it can draw many things without stopping. A change of [texture](../../glossary/#texture) is a stop. Everything gathered so far has to be sent as its own [draw call](../../glossary/#draw-call) before the next image can be used. A screen full of small pictures, each with its own texture, turns into hundreds of tiny draw calls.

A [texture atlas](../../glossary/#texture-atlas) is one large image with all the small ones packed inside. Each [sprite](../../glossary/#sprite) keeps a rectangle of [UV](../../glossary/#uv) coordinates that marks its own part of the sheet. Everything now reads from the same texture, so the engine can join the sprites and send them together. That joining is called [batching](../../glossary/#batching).

## Where you use it

- Sprite sheets for 2D characters, with every frame of an animation in one image.
- Interface icons, buttons and the letters of a font.
- Tile sets for 2D levels.
- Particle effects that play through frames of smoke or fire.
- Small 3D props that share one texture and one material, so they can be batched.

## Watch out for

- Neighbouring images bleed into each other at their edges, most of all when a sprite is drawn small. Leave padding around each image and repeat its edge colours into the gap.
- Mipmaps, the smaller copies of a texture that are used at a distance, blend neighbours together even more. Add extra padding, or limit how many smaller copies are made.
- An image cannot repeat inside an atlas. Tiling one region would run into the picture next to it.
- An atlas is loaded as a whole. If a level needs one icon from it, the entire sheet takes up memory.
- Sorting by texture helps even without an atlas. But the draw order also decides what covers what, so it cannot always be changed.
