---
title: Tunnelling
summary: A fast object skips through a thin wall between two frames.
topic: pitfalls-and-fixes
order: 2
caption: >-
  Two bullets fly at a thin wall, shown in slow motion. Each dot marks where a bullet was on one
  frame. The back lane only checks those positions. None of them touches the wall, so the bullet
  passes through. The front lane checks the whole path from the last position to the new one,
  and the bullet stops at the wall.
prompt: >-
  Stop fast objects from tunnelling through thin walls: turn on continuous collision detection
  for bullets and other small bodies that move more than half their own size in one physics step.
  For instant bullets, cast a ray or sweep a sphere from the last position to the new one each
  step and stop at the first hit. Keep the physics on a fixed step of 1/60 second and make
  wall colliders at least 0.2 metres thick.
related: [raycasting, fixed-timestep]
---

## What you see

A bullet goes straight through a wall. A fast car ends up on the far side of a barrier. A falling crate drops through the floor after a long fall. It happens only some of the time, and more often when the object is fast, the wall is thin or the [frame rate](../../glossary/#frame-rate) is low.

## Why it happens

A game does not move objects smoothly. It moves them in jumps, one per physics step. A bullet at 48 metres per second, stepped 60 times a second, jumps 80 centimetres at a time.

The simple collision check asks one question after each jump: does the object overlap anything right now? If the wall is thinner than the jump, the bullet can be in front of the wall on one step and behind it on the next. It never overlaps the wall, so the game never sees a hit.

Whether it happens depends on where the jumps land. That is why the bug comes and goes.

## How to fix it

- Check the path, not only the end point. Cast a ray from the last position to the new one, or move the whole shape along that line in a [sweep test](../../glossary/#sweep-test), and stop at the first hit. Physics engines call this [continuous collision detection](../../glossary/#continuous-collision-detection).
- Turn it on only for the objects that need it: bullets, fast vehicles, the player. It costs more than the simple check.
- Run the physics on a [fixed timestep](../../glossary/#fixed-timestep), so a slow frame does not turn into one giant jump. [Sub-stepping](../../glossary/#sub-stepping) makes each jump shorter still.
- Make walls and floors thick. A [collider](../../glossary/#collider) can be much thicker than the wall you see.
- Limit the top speed, so that no object moves further than its own size in one step.
