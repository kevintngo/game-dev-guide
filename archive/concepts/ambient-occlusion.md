---
title: Ambient occlusion
summary: Darken the corners where light struggles to reach.
topic: light-and-surfaces
order: 7
caption: >-
  Two copies of the same corner with stacked blocks. The left one has plain lighting. The right
  one is darker in the creases where surfaces meet. A point slides across the floor and sends
  out a dome of rays. Red rays hit something nearby and grey rays escape, and the label counts
  them. The more rays are blocked, the darker that spot is drawn.
prompt: >-
  Add ambient occlusion: for each point, cast 16 to 32 rays over the hemisphere around the
  surface normal, limit them to 1 metre and store the share that escape. Bake it per vertex or
  into a texture for objects that never move, and use a screen-space pass at half resolution
  with a blur for the rest. Multiply only the ambient light by it, not the direct light.
related: [baked-lighting, shadow-maps, surface-normals]
---

## How it works

Some light comes straight from a lamp or the sun. The rest has bounced around and arrives from every side. This second kind is called [ambient light](../../glossary/#ambient-light). A simple renderer adds the same amount of it everywhere, so a crease between two walls is as bright as open ground. Objects then look as if they float.

Ambient occlusion estimates how closed in each point is. From the point, look out over the half sphere around the [normal](../../glossary/#normal) and cast a set of short rays. Count how many hit something. If most are blocked, little bounced light can get in, and the point is drawn darker.

There are two ways to get the numbers. You can bake them ahead of time and store them per [vertex](../../glossary/#vertex) or in a [texture](../../glossary/#texture), as the demo does. Or you can estimate them every [frame](../../glossary/#frame) from the depth of the finished picture, which is called screen-space ambient occlusion.

## Where you use it

- The dark line where a prop meets the floor, which makes it look planted.
- Corners of rooms, gaps between planks, folds in cloth.
- The base of grass and the inside of bushes.
- Stylised models, where baked occlusion in the vertex colours gives depth at no cost per frame.

## Watch out for

- Baked occlusion does not move. A crate that is pushed away leaves its dark patch behind.
- The screen-space kind sees only what is in the picture. It can draw dark halos around objects in front, and it fades at the edges of the screen.
- The reach of the rays sets the look. A short reach gives tight contact lines. A long reach gives soft, wide shading and can make a whole room look dirty.
- It should dim the ambient light only. A crease in full sunlight is still lit by the sun.
- Stored per vertex, it needs enough vertices. One large triangle cannot hold a small dark patch.
- Too few rays give a speckled result. Use more, or blur it.
