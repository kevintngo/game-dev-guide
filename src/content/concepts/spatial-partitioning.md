---
title: Spatial partitioning
summary: Only test the things that are near each other.
topic: game-systems
order: 2
caption: >-
  Two floors show the same drifting blocks. On the left, every block is tested against every
  other block, so the followed block has a line to each of them. On the right, the floor is cut
  into cells, and the followed block is tested only against blocks in its own cell and the cells
  around it. Blocks that overlap grow taller and turn red, and both floors find the same overlaps
  with very different numbers of checks.
prompt: >-
  Speed up collision checks with a uniform grid. Pick a cell size at least as large as the
  biggest object, rebuild the grid every frame by filing each object under the cell that holds
  its centre, and test each object only against objects in its own cell and the 8 cells around
  it. Count each pair once, and keep the grid in flat arrays so nothing is allocated per frame.
related: [steering-behaviours, raycasting]
---

## How it works

To find which objects touch, the simple way is to test every pair. That grows fast: 40 objects make 780 pairs, and 400 objects make 79,800. Almost all of those tests compare things that are nowhere near each other.

Spatial partitioning sorts objects by where they are before any testing starts. The simplest form is a grid. Each [frame](../../glossary/#frame), file every object under the cell it sits in. Then test an object only against the objects in its own cell and the cells next to it. Objects far away are never looked at. Other forms cut space up in other ways, such as a quadtree, which splits crowded areas into smaller and smaller squares, but the idea is the same.

What comes out is a short list of pairs that might touch. An exact test on each pair's [collider](../../glossary/#collider) then decides. Engines call the quick sorting stage the [broad phase](../../glossary/#broad-phase) and the exact test the narrow phase.

## Where you use it

- Collision checks between many moving objects, such as bullets and enemies.
- Finding neighbours for flocks, crowds and steering.
- Questions about what is near a point: who an explosion hits, which pick-up is closest, which enemy to target.
- Choosing what to update or draw around the camera in a large world.

## Watch out for

- Cell size matters. Cells smaller than your objects miss overlaps, unless you file each object under every cell it touches. Cells that are far too large put everything in the same few cells, and you are back to testing every pair.
- A plain grid suits objects of similar size spread over a known area. For very mixed sizes, or a world with no edges, use a tree or a hash of the cell coordinates.
- Count each pair once. Two neighbours will each find the other.
- A crowd packed into one spot still costs a lot, because all of it shares a cell.
- Below a few dozen objects, testing every pair is fast enough and much simpler.
