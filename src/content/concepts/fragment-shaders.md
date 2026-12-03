---
title: Fragment shaders
summary: A tiny program that picks the colour of every pixel.
topic: light-and-surfaces
order: 6
caption: >-
  A screen on a stand shows a moving pattern made of large square pixels. Every square is
  coloured by the same small program, which knows only that pixel's UV position and the time. One
  pixel is outlined, and a tile beside the screen shows that pixel enlarged. The readouts give
  the pixel's inputs and how many times the program runs to draw one frame.
prompt: >-
  Write a fragment shader for an animated stripe effect on a quad. Use the UV coordinate and a
  time uniform as the only inputs, pass three palette colours in as uniforms, and choose between
  them with floor and step so the edges are hard. Use no loops and at most one texture read,
  because the shader runs once for every pixel the quad covers.
related: [uv-mapping, overdraw]
---

## How it works

A [shader](../../glossary/#shader) is a small program that runs on the graphics chip. Drawing a surface takes two of them. The [vertex shader](../../glossary/#vertex-shader) runs once for each corner of the [mesh](../../glossary/#mesh) and decides where that corner lands on the screen. Then the [fragment shader](../../glossary/#fragment-shader) runs once for each pixel the surface covers and returns one colour.

Every run stands alone. It cannot see its neighbours and it remembers nothing from the last [frame](../../glossary/#frame). It gets a few inputs: values blended between the corners, such as the [UV](../../glossary/#uv) position, and values that are the same for the whole surface, such as the time or a colour. The shared values are called [uniforms](../../glossary/#uniform). From these inputs it works out a colour, and the graphics chip runs millions of copies side by side.

## Where you use it

- Lighting. Every lit material is a fragment shader that mixes [textures](../../glossary/#texture), [normals](../../glossary/#normal) and lights.
- Water, lava and force fields: surfaces that move with no animation in the mesh.
- Dissolve, burn and hologram effects.
- Outlines, team colours and the white flash when a character is hit.
- Full-screen effects such as blur and colour grading, known as post-processing.

## Watch out for

- The cost grows with the number of pixels covered, not with the number of objects. A full-screen effect runs for every pixel on the display.
- Layers of see-through surfaces run the shader several times for the same pixel. This is called [overdraw](../../glossary/#overdraw).
- A hard step between two colours makes jagged edges that crawl when things move. Blend across about one pixel to calm them.
- Every texture read takes time. A few per pixel is fine. Dozens are not.
- A time value that grows for hours loses precision, and patterns start to jitter. Wrap it back to zero now and then.
