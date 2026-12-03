---
title: Quaternion rotation
summary: Turn from one facing to another along the shortest arc.
topic: scenes-and-space
order: 3
caption: >-
  Two craft turn between the same two facings. The left one blends three Euler angles one at a
  time and swings wide. The right one uses a quaternion and follows the shortest arc. The trails
  on the dotted globes show both paths, and the readout compares how far each nose travelled.
prompt: >-
  Store every rotation as a quaternion. Combine rotations by multiplying them, blend between two
  with slerp, and negate one of them first when their dot product is below zero so the turn takes
  the short way round. Convert to Euler angles only to show numbers in an editor.
related: [transform-hierarchy, easing]
---

## How it works

[Euler angles](../../glossary/#euler-angles) describe a rotation as three turns: around X, then Y, then Z. They are easy to read. But blending them one number at a time sends the object on a detour, and at some angles two axes line up and one direction of control is lost. That failure is called [gimbal lock](../../glossary/#gimbal-lock).

A [quaternion](../../glossary/#quaternion) stores the same rotation as four numbers. You rarely read those numbers yourself. What matters is what they allow: [slerp](../../glossary/#slerp), a blend that moves along the shortest arc at a steady speed, with no lock at any angle.

## Where you use it

- Turning a character or a turret to face a target.
- Orbiting and tilting a camera.
- Blending between two animation poses.
- Smoothing rotations that arrive over a network.

## Watch out for

- Do not edit the four numbers by hand. Build a quaternion from an axis and an angle, or from a direction to look along.
- Order matters. Rotation A followed by B is not the same as B followed by A.
- Every rotation can be written as two different quaternions. If a blend goes the long way round, check the sign of the [dot product](../../glossary/#dot-product) and flip one of them.
- After many multiplications the numbers drift. Normalise the quaternion now and then.
