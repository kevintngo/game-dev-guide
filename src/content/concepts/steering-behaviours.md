---
title: Steering behaviours
summary: Nudge velocity toward a goal a little each frame.
topic: game-systems
order: 4
caption: >-
  Ten cones chase a target that jumps to a new spot every few seconds. Each cone points the way
  it is moving and turns in a smooth curve, because its velocity is only nudged toward the
  velocity it wants. The lead cone shows both velocities as arrows, named in the front corner
  of the stage. With arrive on, the cones slow down inside the dotted ring, and with separation
  on they spread out around the target and do not pile onto one point.
prompt: >-
  Move the enemies with steering behaviours. Each frame work out a wanted velocity that points
  at the target at a top speed of 4 metres per second, subtract the current velocity to get a
  steering force, clamp the force to 9 metres per second squared and add it, times delta time,
  to the velocity. Add arrive, which scales the wanted speed down inside 2 metres of the
  target, and separation, which pushes units apart when they are closer than 1 metre.
related: [pathfinding, spatial-partitioning, acceleration-and-friction]
---

## How it works

A unit that always moves straight at its goal looks like a machine. It turns on the spot, and it stops dead when it gets there. Steering gives it weight. The unit keeps a velocity, and each [frame](../../glossary/#frame) you only decide how to change that velocity a little.

First work out the velocity the unit would like to have, for example full speed straight at the target. The difference between that and the velocity it has now is the steering force. Limit the force to a maximum, add it to the velocity, and move. A small maximum gives wide, lazy turns. A large one gives sharp turns.

Each behaviour is one small rule that gives a wanted velocity:

- Seek: full speed toward the target.
- Flee: full speed away from it.
- Arrive: like seek, but slower and slower inside a set distance, so the unit stops on the target.
- Separation: away from any neighbour that is too close.

Add the results together, with a weight for each, and a group of units starts to move like a crowd.

## Where you use it

- Enemies that chase the player, circle around or run away.
- Flocks of birds, shoals of fish and crowds of people.
- Squads that move together without standing on the same spot.
- Following a route, after pathfinding has picked the way around the walls.
- Homing missiles, and companions that follow the player.

## Watch out for

- Seek alone never settles. The unit reaches the target at full speed, overshoots and circles back. Use arrive for anything that should stop.
- Steering does not plan ahead. A unit will push against a wall that lies between it and its goal. Use pathfinding for the route and steering to follow it.
- Opposite forces can cancel out and leave a unit stuck, or make it shake. Put the rules in an order of importance, and ignore very small forces.
- Checking every unit against every other unit for separation gets slow in a big crowd. Look up neighbours with a grid.
- Multiply the force by [delta time](../../glossary/#delta-time), or units turn faster at high frame rates.
