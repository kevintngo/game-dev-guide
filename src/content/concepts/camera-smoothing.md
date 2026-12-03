---
title: Camera smoothing
summary: Let the camera catch up, not snap.
topic: motion-and-feel
order: 4
caption: >-
  A runner darts around in short bursts, and a camera rig follows. With smoothing off, the rig
  copies every jerk. With smoothing on, it closes a share of the gap each moment and glides. The
  two trails on the ground show the difference between the paths.
prompt: >-
  Smooth the follow camera with damping that does not depend on frame rate: each frame, move the
  camera toward its target position by the factor 1 minus exp(-sharpness times delta time), with
  a sharpness of about 8. Add a small dead zone so tiny player moves do not move the camera, and
  aim slightly ahead of the player in the direction of travel.
related: [delta-time, easing]
---

## How it works

A camera locked rigidly to the player repeats every twitch, and the whole screen shakes with it. Smoothing puts a little slack in between. Each [frame](../../glossary/#frame) the camera moves only part of the way toward where it wants to be. Big gaps close fast, small gaps close gently, and the path never has a hard corner.

The usual formula is called exponential damping. The share of the gap to close is 1 minus exp(-sharpness times [delta time](../../glossary/#delta-time)). A higher sharpness gives a tighter camera. Because delta time is part of the formula, the camera behaves the same at any frame rate.

## Where you use it

- Third-person and top-down follow cameras.
- Aiming, where the view should settle and not jitter.
- Health bars and score counters that slide to a new value.
- Positions that arrive over a network in uneven steps.

## Watch out for

- Moving a fixed share each frame, without delta time, makes the camera tighter on fast machines and looser on slow ones.
- With heavy smoothing a fast player can outrun the camera. Set a maximum distance.
- Smooth the camera's position and the point it looks at separately. Each needs its own sharpness.
- A smoothed camera can drift through a wall. Check for collisions after you move it.
