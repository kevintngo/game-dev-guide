---
title: Raycasting
summary: Ask a line what it hits first.
topic: scenes-and-space
order: 2
caption: >-
  A ray leaves the emitter and sweeps across three shapes. It stops at the first surface it
  touches. The red dot is the hit point, the blue arrow is the surface normal at that point, and
  the readout shows which shape was hit and how far away it is.
prompt: >-
  Find what the player is aiming at with a raycast: start at the camera, point along its forward
  direction, limit the ray to 50 metres and ignore the player's own collider with a layer mask.
  Use the nearest hit only. Read its point to place the marker, its normal to lay the marker flat
  on the surface, and its distance to scale the marker.
related: [surface-normals, pathfinding]
---

## How it works

A raycast is a question: starting here and going that way, what do I touch first? You give an origin, a direction and usually a maximum length. The physics engine answers with the first [collider](../../glossary/#collider) on that line, along with the exact hit point, the distance, and the surface [normal](../../glossary/#normal) at that point.

It is cheap to run, so games ask this question all the time, often hundreds of times per [frame](../../glossary/#frame).

## Where you use it

- Instant-hit weapons, where no bullet object flies through the air.
- Mouse picking: turn the cursor into a ray from the camera and see what it lands on.
- Ground checks: a short ray pointing down from the feet.
- Line of sight: can this enemy see the player, or is a wall in the way?
- Placing objects flat on a surface, such as bullet marks or build previews.

## Watch out for

- A ray that starts inside the shooter's own collider will hit the shooter. Use layer masks to ignore it.
- A ray has no thickness, so it can slip through a narrow gap that a body could not. Cast a sphere along the line when thickness matters.
- A fast object can jump past a thin wall between two frames. Cast a ray from its last position to its new one to catch what it crossed.
