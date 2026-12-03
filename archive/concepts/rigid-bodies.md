---
title: Rigid bodies
summary: Solid objects moved by forces, bounces and friction.
topic: physics-and-collision
order: 2
caption: >-
  Three balls drop onto a ramp and roll out across a floor. Each label shows how bouncy its ball
  is, so the three leave the ramp at different heights. A purple platform slides back and forth
  along a dotted path and shoves any ball in its way. The balls never push the platform back,
  because it is moved by code and not by forces.
prompt: >-
  Simulate the crates and balls as rigid bodies: give each one a collider, a mass, a bounciness
  between 0 and 1 and a friction value near 0.5. Apply gravity of 9.8 metres per second squared
  and step the physics at a fixed 1/60 of a second. Move the bodies only with forces and
  impulses, never by setting their position. Make the moving platform a kinematic body that
  follows its path in code, and let a body sleep once it stays below 0.05 metres per second for
  half a second.
related: [fixed-timestep, collision-shapes, tunnelling]
---

## How it works

A rigid body is a solid object that the physics engine moves for you. It never bends or squashes. It has a position, a speed, a spin and a mass. Many times a second the engine takes one small step: it adds gravity and any other forces to the speed, moves the body by that speed, then looks for [colliders](../../glossary/#collider) that overlap and pushes them apart.

Two numbers decide what a contact looks like. Bounciness, also called restitution, is the share of its speed a body keeps after an impact. At 0 it lands dead, and at 1 it would bounce for ever. Friction resists sliding along a surface. It is what slows a crate down and what makes a ball start to roll.

Bodies come in three kinds:

- A dynamic body is moved by forces and contacts. The balls are dynamic.
- A static body never moves. The floor, the ramp and the walls are static.
- A kinematic body is moved by your code along a path you choose. It pushes dynamic bodies and is never pushed back. The platform is kinematic.

## Where you use it

- Crates, barrels and rubble that the player can knock over.
- Balls and thrown objects.
- Vehicles, where the wheels push on one body for the chassis.
- Limp characters that fall down a staircase, built from several bodies linked by joints.
- Moving platforms, lifts and sliding doors, as kinematic bodies.

## Watch out for

- Setting the position of a dynamic body teleports it. It can land inside another object and be thrown out at great speed. Push it with a force or an impulse, which is one sudden push.
- Physics needs even steps. Run it on a fixed timestep, or the same bounce will differ from one [frame rate](../../glossary/#frame-rate) to another.
- A fast body can pass through a thin wall between two steps. Turn on continuous collision checks for anything that moves quickly.
- A bounciness above 1 adds energy on every impact, and the object soon flies off. Keep it at 1 or below.
- A kinematic body never gives way, so it can crush a dynamic body against a wall. Leave room at both ends of its path.
- A heavy body resting on a very light one tends to jitter. Keep the masses in a stack within about 10 to 1.
