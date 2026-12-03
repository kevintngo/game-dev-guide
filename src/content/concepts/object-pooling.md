---
title: Object pooling
summary: Make objects once and reuse them.
topic: performance
order: 7
caption: >-
  Two turrets fire at a wall. The back lane makes a new bullet for every shot: spent bullets pile
  up at the foot of the wall, and when the pile is full the whole lane freezes while it is cleared.
  The front lane owns ten bullets in a rack. Each one leaves its slot when it is fired and flies
  back to the same slot after it hits, so nothing new is made and the lane never stops.
prompt: >-
  Use an object pool for bullets. Create 64 bullet objects when the level loads and keep them
  inactive, take one from the pool when the weapon fires and reset its position, velocity and
  timers, and return it to the pool when it hits something or after 3 seconds. Never create or
  destroy a bullet during play. If the pool is empty, reuse the oldest active bullet.
related: [particle-systems, instancing, frame-budget]
---

## How it works

Making an object is not free. The game has to find memory for it, set it up and, later, throw it away. In many languages the throwing away is done by a [garbage collector](../../glossary/#garbage-collection), which stops the game for a moment while it clears out everything that is no longer used. One bullet does not matter. A few hundred bullets a minute add up to a pause every few seconds, and the player feels each pause as a hitch.

A pool avoids the churn. Create a set number of objects up front, while a loading screen hides the cost, and mark them all as free. To spawn one, take a free object, reset its values and switch it on. When it has done its job, switch it off and mark it free again. Nothing is created or destroyed while the game runs, so there is nothing to clean up.

## Where you use it

- Bullets, arrows and other projectiles.
- Particles, sparks, bullet marks and damage numbers.
- Enemies in a wave that come back as soon as they are beaten.
- Sound sources, since only a limited number can play at once.
- Anything that appears and disappears many times a minute.

## Watch out for

- Reset everything when you reuse an object: position, velocity, health, timers, trails and any link to a target. A bullet that keeps the state of its last shot is the classic pooling bug.
- Decide what happens when the pool runs dry: skip the spawn, reuse the oldest object, or grow the pool. Growing during play brings the cost back.
- Other code may still point at an object that has gone back to the pool and come out again as something else. Give each object a number that changes on every reuse, and check it.
- A pool holds on to its memory even when it is idle. Size it for the busiest moment you expect, and not far beyond.
- Do not pool things you only make a few times. The extra code is not worth it.
