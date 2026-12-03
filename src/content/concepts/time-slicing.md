---
title: Time slicing
summary: Spread heavy work across several frames.
topic: performance
order: 6
caption: >-
  A crowd of 96 small agents wanders around the floor. Choosing where to go next is the costly
  part, so the crowd is split into buckets and only one bucket thinks in each frame. The agents
  that are thinking hop and turn yellow, which shows as stripes that sweep through the crowd,
  while every agent keeps moving. A bar on the right shows the cost of the frame next to a rail
  at the budget of 16.7 milliseconds. The demo runs in slow motion so that single frames can be
  seen.
prompt: >-
  Time slice the enemy decision making. Give each enemy a bucket number from 0 to 7, its index
  modulo 8, and let it choose a new target only on frames where the frame count modulo 8 equals
  its bucket. Keep movement and animation running every frame, pass the time since the enemy's
  last decision into the thinking code, and let an enemy think at once when it takes damage.
related: [frame-budget, steering-behaviours, pathfinding]
---

## How it works

Some work is too heavy to do for everyone in every [frame](../../glossary/#frame), and it does not need to be. A guard does not have to rethink its plan 60 times a second. Eight times is plenty, and no player can tell the difference.

Time slicing splits the work into equal groups, often called buckets, and handles one bucket per frame. With eight buckets, each frame does an eighth of the thinking, and every agent still gets a turn once every eight frames. The cheap parts, such as walking towards the current target and playing an animation, still run for everyone in every frame, so the motion stays smooth.

The simplest way to fill the buckets is by index. Divide the agent's number by the number of buckets and keep the remainder: agent 13 with 8 buckets lands in bucket 5. It thinks on every frame whose count leaves the same remainder.

## Where you use it

- Decision making and path searches for crowds.
- Line-of-sight checks, which each need a ray cast into the world.
- Updating things far from the player less often than things close by.
- Rebuilding slow data a piece at a time, such as the walkable map or the choice of [LOD](../../glossary/#lod) for each object.
- Any long job that can stop and pick up again later, such as building a new piece of terrain.

## Watch out for

- An agent now acts on news that is a few frames old. Let urgent events, such as being hit, jump the queue.
- The time between two turns is longer than one frame. Pass the real time since the last turn into the code, not the frame's [delta time](../../glossary/#delta-time).
- Keep the buckets even. If every new enemy lands in the same bucket, that frame spikes.
- When the amount of work changes a lot, slice by time instead: work down the list until, say, 2 milliseconds are used, and carry on from that point in the next frame.
- Do not slice what the eye follows. Movement that updates every eighth frame looks jerky.
