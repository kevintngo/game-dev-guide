---
title: Dot product
summary: Measure how much two directions agree.
topic: scenes-and-space
order: 5
caption: >-
  A guard stands in the middle and looks along its forward arrow. A target walks in a circle
  around it, and a second arrow points from the guard toward the target. The thick bar on the
  ground shows how far the second arrow reaches along the forward arrow. That length is the dot
  product. The guard sees the target while the number is above the cosine of half its field of
  view, and the label on the target says "Seen" or "Not seen".
prompt: >-
  Give the guard a vision cone with a dot product: normalise the direction from the guard to the
  player, take its dot product with the guard's forward direction, and count the player as seen
  when the result is above the cosine of half the field of view, which is 0.71 for 90 degrees.
  Work that cosine out once, not every frame. Then add a maximum distance of 12 metres and a
  raycast so the guard cannot see through walls.
related: [surface-normals, raycasting, billboarding]
---

## How it works

The [dot product](../../glossary/#dot-product) takes two directions and gives back one number. When both are [unit vectors](../../glossary/#unit-vector), which means each has a length of exactly one, that number runs from 1 to -1. It is 1 when they point the same way, 0 when they are at a right angle and -1 when they point in opposite ways.

The sum is short. Multiply the two x values, the two y values and the two z values, then add the three results. For unit vectors the answer is the cosine of the angle between them, so you can compare angles without ever working out an angle.

You can also picture it as a shadow: the dot product is how far one arrow reaches along the other.

## Where you use it

- Vision cones: is the player inside the angle an enemy can see?
- Lighting: a surface is bright when its [normal](../../glossary/#normal) agrees with the direction to the light.
- In front or behind: the sign of the number says which side of a character something is on.
- Telling floor from wall, by comparing a surface normal with straight up.
- Finding how much of a movement goes along a wall or a slope, for sliding.

## Watch out for

- The range from 1 to -1 holds only for unit vectors. Normalise both directions first, or their lengths are multiplied into the answer.
- Compare against a cosine that you work out once. Turning the number back into an angle every frame is wasted effort.
- The number does not change evenly with the angle. It barely moves over the first 10 degrees, then drops faster and faster.
- It says how far apart two directions are, but not on which side. For left or right, use a [cross product](../../glossary/#cross-product), or a second dot product with the character's right-hand direction.
- A vision cone built this way sees through walls. Add a distance limit and a [raycast](../../glossary/#raycast).
