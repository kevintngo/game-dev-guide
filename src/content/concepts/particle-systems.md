---
title: Particle systems
summary: One emitter, a few numbers, many short lives.
topic: game-systems
order: 3
caption: >-
  An emitter in the middle of the stage throws out small shapes inside a cone marked by a dotted
  ring. Each one flies, changes size and disappears when its lifetime ends. Switching the preset
  between sparks, smoke and confetti keeps the same code and changes only the numbers: lifetime,
  speed, gravity, drag and size.
prompt: >-
  Build a particle system with a fixed pool of 400 particles drawn as one instanced mesh. An
  emitter spawns a set number per second inside a cone, each with a random speed and a lifetime
  picked from a range. Every frame add gravity to the velocity, multiply the velocity by
  exp(-drag times delta time), move the particle, and set its size from its age divided by its
  lifetime; free it when the age passes the lifetime. Make sparks, smoke and confetti as presets
  of the same numbers.
related: [object-pooling, instancing, billboarding]
---

## How it works

A particle system draws things that have no fixed shape, such as fire, smoke, dust and rain, as a crowd of small simple pieces. An [emitter](../../glossary/#emitter) makes new particles at a steady rate. Each particle starts with a position, a velocity and a lifetime, with a little randomness in each so that no two are alike.

Every [frame](../../glossary/#frame), each living particle gets older. Gravity changes its velocity, drag slows it down, and the velocity moves it. Its age divided by its lifetime runs from 0 to 1, and that one number drives how it looks: its size, its colour and how see-through it is. When the age reaches the lifetime the particle dies, and its slot is free for a new one.

The whole look comes from a handful of numbers. Sparks are fast, short lived and pulled down hard. Smoke is slow and long lived, drifts up and grows. Confetti leaves fast, is stopped quickly by drag and flutters down.

## Where you use it

- Fire, smoke, sparks, dust and explosions.
- Weather: rain, snow and blowing leaves.
- Feedback for the player: a puff on landing, a burst on a pick-up, a trail behind something fast.
- Magic and science fiction effects that have no shape in the real world.

## Watch out for

- Fix the size of the pool. If the rate times the lifetime is more than the pool holds, new particles have nowhere to go. Decide whether to skip them or to replace the oldest.
- Draw all the particles of one kind in a single [draw call](../../glossary/#draw-call), as copies of one small [mesh](../../glossary/#mesh). One object per particle is far too slow.
- Large see-through particles that overlap are costly, because the same pixels are drawn many times. For thick smoke, use fewer and larger particles.
- See-through particles need sorting from back to front, or a way of blending that does not depend on order.
- Scale every change by [delta time](../../glossary/#delta-time), or the effect changes shape with the frame rate.
