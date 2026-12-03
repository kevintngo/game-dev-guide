---
title: Root motion
summary: Let the animation move the character, so the feet do not slide.
topic: animation
order: 4
caption: >-
  Two figures walk along two lanes with the same stride. The far one is pushed along by code at a
  speed that does not match its steps, so each planted foot skids and leaves a long red smear on
  the floor. The near one is moved by the stride itself, so each foot stays where it lands and
  leaves a clean footprint. At a code speed of 1.8 metres per second the far figure matches too.
prompt: >-
  Drive the character with root motion: each frame, read how far the root bone moved in the
  animation since the last frame and move the character by that amount through the character
  controller, so collisions still apply. Where code must set the speed, scale the playback rate
  of the walk by the actual speed divided by the 1.8 metres per second the clip was made for.
related: [animation-blending, skeletal-animation, acceleration-and-friction]
---

## How it works

A walk can be animated in two ways. In the first, the character walks on the spot, as if on a treadmill, and code slides it across the level at a chosen speed. If that speed is not exactly the speed the legs were animated for, the planted foot drifts over the ground when it should be still. This is called foot sliding, and players spot it at once.

In the second way, called [root motion](../../glossary/#root-motion), the animator moves the whole character forward inside the clip. That travel is stored on the root [bone](../../glossary/#bone), the bone at the top of the skeleton that all the others hang from. Each [frame](../../glossary/#frame), the game reads how far the root moved since the last frame and moves the character by exactly that much. The animation now sets the speed, so the body travels just as far as the legs push it.

## Where you use it

- Moves with uneven speed: a lunge, a dodge roll, a stagger, a heavy attack that steps forward.
- Climbing, vaulting and opening doors, where hands and feet must line up with the world.
- Large, slow creatures, where every footfall has to land firmly to show their weight.
- Turning on the spot, where the feet shuffle round by a set angle.
- Cutscenes and scripted moments that must play exactly as animated.

## Watch out for

- The animation is in charge of speed, so the character can feel slow to respond. Many games keep code in charge of normal running and use root motion for attacks and special moves.
- Send the movement through your collision code. If you copy the root position straight to the character, it walks through walls.
- A clip that loops must end in the pose it started with, or the character hitches once per loop.
- Blending two clips blends their root motion too. Check that the mix still matches the feet.
- In online play every machine must agree on where the character is. That is harder when the position depends on the exact time in an animation.
- When code sets the speed, do the reverse: change the playback rate of the walk to match, so the steps keep pace with the ground.
