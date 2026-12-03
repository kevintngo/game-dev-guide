---
title: Transform hierarchy
summary: Move the parent and the children follow.
topic: scenes-and-space
order: 1
caption: >-
  A planet circles a sun, and a moon circles the planet. With the link switched on, the moon is a
  child of the planet and travels with it. Switch the link off and the moon is left behind,
  circling the spot where it was released.
prompt: >-
  Build the scene as a transform hierarchy: parent the weapon to the hand and the hand to the
  character, store each child's position, rotation and scale relative to its parent, and move
  things by changing local values only. Read a world position only when you need one, for example
  to spawn an effect at the tip of the weapon.
related: [quaternions, camera-smoothing]
---

## How it works

Every object has a [transform](../../glossary/#transform): a position, a rotation and a scale. In a hierarchy, each transform is measured from the object's parent, not from the centre of the world. This is called [local space](../../glossary/#local-space).

To find where a child really is, the engine applies the parent's transform first and the child's second. The result is the child's place in [world space](../../glossary/#world-space). So when the parent moves, turns or grows, every child comes along. You write no extra code for it.

## Where you use it

- A sword in a hand, a hat on a head, a rider on a horse.
- A turret that turns on top of a tank that drives.
- Wheels, doors and lights that belong to one car.
- A name tag that floats above a character.

## Watch out for

- A parent with uneven scale, such as twice as wide but not twice as tall, will skew its children when they rotate. Keep parents at a scale of one where you can.
- World values and local values are easy to mix up. Setting a local position from a world position puts the object in the wrong place.
- When you detach a child, decide if it should keep its place in the world or jump to its old local values.
