---
title: Pathfinding
summary: Find the shortest route around the walls.
topic: game-systems
order: 5
caption: >-
  A walker has to cross a grid with walls. The search spreads out from the start, tile by tile,
  and the tinted tiles are the ones it had to check. When it reaches the goal, the shortest route
  is drawn and the walker follows it. Switch the search method to compare how many tiles each one
  checks.
prompt: >-
  Use A-star pathfinding on the navigation grid: score each tile by the steps taken so far plus
  the straight-line distance to the goal, expand the tile with the lowest score first using a
  priority queue, and stop when the goal is reached. Cache each path, recompute only when the map
  or the goal changes, and smooth the result so characters do not walk in zigzags.
related: [raycasting, procedural-terrain]
---

## How it works

Pathfinding answers one question: what is the shortest way from here to there without walking through a wall? The world is first reduced to a simple map, often a grid of tiles, where each step has a cost.

A basic search spreads out evenly in every direction until it runs into the goal. It always works, but it checks a lot of tiles.

A-star is smarter. For every tile it adds the steps taken so far to an estimate of the distance still to go. That estimate is called the [heuristic](../../glossary/#heuristic). It pulls the search toward the goal, so far fewer tiles are checked, and the route it finds is still a shortest one.

## Where you use it

- Enemies that chase the player around obstacles.
- Click-to-move controls.
- Units in strategy games.
- Companions and crowds that must not get stuck.

## Watch out for

- Searching again every frame for every character is slow. Search when something changes, and spread the work over several frames.
- Paths on a grid zigzag. Smooth them, or let characters cut corners where the way is clear.
- If the estimate is larger than the real distance, the route may no longer be the shortest.
- For hundreds of units heading to the same place, compute one flow field for all of them.
