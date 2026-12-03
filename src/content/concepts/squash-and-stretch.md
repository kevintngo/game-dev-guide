---
title: Squash and stretch
summary: Let the shape show speed and impact.
topic: motion-and-feel
order: 3
caption: >-
  Two balls bounce side by side with exactly the same motion. The left one is rigid. The right
  one stretches along its path when it moves fast and flattens for a moment when it lands, so you
  can read its speed and weight from its shape.
prompt: >-
  Add squash and stretch to the character: scale it up to 1.25 along its direction of travel in
  proportion to its speed, squash it to 0.75 on landing and spring back to 1 within 0.15 seconds.
  Scale the other two axes by one over the square root of that value so the volume stays
  constant, apply it to the visual mesh only, and put the pivot at the feet.
related: [easing, delta-time]
---

## How it works

Squash and stretch is one of the oldest tricks in animation. An object stretches along its direction of travel when it moves fast, and squashes flat for a moment when it hits something. The eye reads that change of shape as speed, weight and softness.

One rule keeps it believable: the volume stays the same. When the object gets taller it must get thinner, and when it flattens it must spread out. In code that means scaling one axis up and the other axes down by a matching amount.

## Where you use it

- Jumps and landings.
- Hits, bounces and recoil.
- Buttons and icons that pop when pressed.
- Fast projectiles, which read better as streaks than as dots.

## Watch out for

- Scaling from the centre lifts the feet off the ground. Put the pivot at the point of contact.
- Scale only what the player sees. The [collider](../../glossary/#collider) should keep its size, or the physics will change.
- Too much makes everything look like jelly. A change of 20 to 30 percent is plenty for most objects.
- If you forget to keep the volume, the object seems to inflate and deflate.
