---
title: Acceleration and friction
summary: Build speed up and bleed it off instead of snapping.
topic: controls-and-combat
order: 1
caption: >-
  Two characters receive the same key presses, shown by two arrow keys that sink when held. The
  back character, named Instant, jumps straight to full speed and stops dead. The front
  character, named Gradual, gains speed at one rate, loses it at another, and brakes harder when
  the direction flips. The plot on the wall draws both speeds over time: a square wave for the
  first and a ramp for the second.
prompt: >-
  Move the character with acceleration and friction, not by setting its speed directly. While a
  direction is held, move the velocity toward 6 metres per second in that direction at a rate of
  30 metres per second squared, and with no input move it toward zero at 40. When the input
  points against the current velocity, use 70 so turns feel sharp. Multiply each change by delta
  time and never step past the target.
related: [coyote-time, input-buffering, delta-time]
---

## How it works

The simplest movement code sets the speed straight from the keys: full speed while a key is down, zero when it is up. The character starts and stops in a single [frame](../../glossary/#frame), and that feels stiff and weightless.

The fix is to treat the input as a target. Each frame the character's velocity, which is its speed and direction, moves toward that target by a fixed amount. The amount per second is the acceleration. With no input the target is zero and a second amount applies, called friction or deceleration. A third, larger amount for turning round stops the character from skating when the player flips direction. Short times feel tight and exact. Long times feel heavy, or slippery like ice.

## Where you use it

- Characters in platform and top-down games.
- Vehicles, where speeding up takes far longer than braking.
- Ice, mud and other surfaces: keep the top speed and change only the friction.
- Movement in the air, usually with less acceleration than on the ground.
- Cameras and cursors moved with a stick.

## Watch out for

- Stop exactly on the target. If one step would go past it, land on it, or the speed will wobble around zero for ever.
- Multiply by [delta time](../../glossary/#delta-time), or the character gains speed faster on fast machines.
- Long times make precise jumps hard, because the player has to plan every stop. Keep them well under half a second for a character that must feel exact.
- Tune the times, not the raw numbers. "Full speed in 0.2 seconds" is easier to reason about than an acceleration value.
- Give turning round its own rate. With friction alone, a quick change of direction feels slow.
