---
title: Collision shapes
summary: Test contact against a simple shape in place of the detailed model.
topic: physics-and-collision
order: 3
caption: >-
  A figure built from several parts stands inside a blue wireframe. The wireframe is its
  collider: a sphere, a box or a capsule. A ball swings over the figure on an arc and just clips
  the head. Its label reads "Contact" when it touches the figure and "False contact" when it
  touches only the collider, which happens wherever the collider is larger than the figure.
prompt: >-
  Give every object a simple collider in place of mesh collision: a capsule for characters, boxes
  for crates and walls, spheres for balls and pick-ups. Fit each one closely to the visible model,
  and make the player's about 5 percent smaller than the art. Build awkward objects from 2 to 5
  simple shapes, and keep mesh colliders for level geometry that never moves.
related: [raycasting, hitboxes-and-hurtboxes, spatial-partitioning]
---

## How it works

A character [mesh](../../glossary/#mesh) can have tens of thousands of triangles. Testing all of them against every other object on every [frame](../../glossary/#frame) would cost far too much. So the physics never looks at the model. Each object gets a [collider](../../glossary/#collider): a simple shape that roughly matches it and is tested in its place.

Three shapes cover most needs. A sphere is a centre and a radius, and testing it takes one distance check. A box is a centre and three sizes. A capsule is a cylinder with rounded ends, which suits a standing body and slides over small bumps in the floor. The price is accuracy. Wherever the collider is larger than the model, the game reports contact with empty space.

## Where you use it

- Characters, which almost always use a capsule.
- Crates, walls, floors and platforms, which use boxes.
- Balls, projectiles, pick-ups and blast areas, which use spheres.
- Awkward objects such as vehicles and furniture, built from a few simple shapes joined together.
- Trigger zones, which report an overlap but do not block anything.

## Watch out for

- A loose collider makes players feel they were hit by nothing. Fit it closely, and make it slightly small for anything that hurts the player.
- Mesh colliders are costly and fail in odd ways when they move. Keep them for scenery that stays still.
- The corners of a box catch on ledges and floor seams. Use a capsule for anything that walks or slides.
- A thin collider and a fast object can miss each other between two frames. Thicken the collider or turn on continuous collision checks for the fast object.
