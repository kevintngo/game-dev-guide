---
title: Gimbal lock
summary: Three angles lose one direction of turn when two axes line up.
topic: pitfalls-and-fixes
order: 5
caption: >-
  Two sets of three nested rings each carry a small craft. The outer ring and the inner ring
  take turns to swing. On the left the middle ring is at 0 degrees, and the two swings turn the
  craft in different ways. On the right the middle ring is at 90 degrees. The thin line of the
  inner axis lies inside the thick line of the outer axis, and both swings now spin the craft
  the same way. One direction of turn is gone.
prompt: >-
  Avoid gimbal lock: store every rotation as a quaternion, and apply each turn as a small
  quaternion built from an axis and an angle. Do not add to stored Euler angles. Where the
  design needs pitch and yaw angles, as in a first-person camera, clamp the pitch to between
  minus 89 and plus 89 degrees. Blend rotations with slerp, never angle by angle.
related: [quaternions, transform-hierarchy, camera-smoothing]
---

## What you see

A camera or a craft turns well most of the time. Then it looks straight up or straight down, and the controls go wrong. Two of the three controls now do the same thing, and one way of turning is missing. Near that pose, a small input can also make the object spin round wildly.

Animation shows the same fault. A blend between two poses passes close to the bad pose and the object flips or swings wide.

## Why it happens

[Euler angles](../../glossary/#euler-angles) store a rotation as three turns, done in a fixed order. Each turn is carried by the one before it, like three rings mounted inside each other. The outer ring carries the middle ring, and the middle ring carries the inner one.

That nesting is the problem. When the middle ring reaches 90 degrees, it swings the inner ring's axis round until it lies along the outer ring's axis. Now the outer and the inner ring both turn the object about the same line. Three numbers are left, but they describe only two directions of turn. This is [gimbal lock](../../glossary/#gimbal-lock).

Nothing is broken in the object. The fault is in the way three angles describe its rotation.

## How to fix it

- Store and combine rotations as [quaternions](../../glossary/#quaternion). A quaternion has no nested axes, so it has no pose where a direction is lost.
- Apply each turn as a small rotation on top of the current one. Do not add numbers to three stored angles.
- Blend between two rotations with [slerp](../../glossary/#slerp), not one angle at a time.
- Where you want two plain angles, as in a first-person camera, stop the pitch just short of 90 degrees.
- Keep Euler angles for people. They are fine for typing a value into an editor.
