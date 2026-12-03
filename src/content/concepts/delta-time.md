---
title: Delta time
summary: Move per second, not per frame.
topic: motion-and-feel
order: 1
caption: >-
  Two carts race along a track. Each dot behind a cart marks one frame. The top cart moves a
  fixed step every frame, so it slows down when the frame rate drops. The bottom cart multiplies
  its speed by delta time and keeps the same pace at any frame rate.
prompt: >-
  Make all movement independent of frame rate: multiply every speed by delta time in seconds,
  count timers in seconds and not in frames, clamp delta time to 0.05 seconds so one slow frame
  cannot throw an object through a wall, and run the physics on a fixed time step.
related: [camera-smoothing, easing]
---

## How it works

A game redraws many times a second, and each redraw is a [frame](../../glossary/#frame). Frames are not all the same length. A fast computer might need 4 milliseconds for one. A slow phone might need 30. [Delta time](../../glossary/#delta-time) is the length of the last frame, in seconds.

If you move an object 5 units every frame, its speed depends on the machine. If you move it 300 units per second, multiplied by delta time, it covers the same ground in the same time everywhere. The [frame rate](../../glossary/#frame-rate) then only changes how smooth the trip looks.

## Where you use it

- Movement and rotation of everything.
- Timers and cooldowns, counted in seconds.
- Animation playback and particle effects.
- Any value that grows or shrinks over time, such as health that slowly refills.

## Watch out for

- A blend like "move 10 percent closer each frame" is tied to frame rate. Use the form 1 minus exp(-speed times delta time), which gives the same result at any rate.
- After a pause or a tab switch, delta time can be huge. Clamp it, or objects will jump.
- Physics is unstable with a changing step. Run it on a fixed step and blend the visuals in between.
