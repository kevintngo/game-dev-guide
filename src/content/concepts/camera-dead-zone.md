---
title: Camera dead zone
summary: Let the player move a little before the camera follows.
topic: motion-and-feel
order: 5
caption: >-
  Two players pace along two tracks in step, each watched by a camera on a rail. The back camera
  copies every step. The front camera has a box drawn on the ground, its dead zone, and it moves
  only when the player pushes against an edge of that box. The readouts count how far each camera
  has moved.
prompt: >-
  Give the follow camera a dead zone: a box in the middle of the screen, 25 percent of the
  screen wide and 35 percent tall. While the player is inside the box, do not move the camera.
  When the player crosses an edge, move the camera only by the distance the player is outside
  the box. Smooth that move with damping, at a sharpness of about 8, so the camera does not
  start with a jolt.
related: [camera-smoothing, screen-shake]
---

## How it works

A [dead zone](../../glossary/#dead-zone) is an area in the middle of the view where the player can move without the camera reacting. Each [frame](../../glossary/#frame) the camera measures how far the player is from its own centre. Inside the zone it does nothing. Outside the zone it moves just far enough to put the player back on the edge.

Small moves, such as turning round or dodging, leave the picture still. Only a real change of place drags the camera along. The view stays calm, and a calm view is easier to read.

## Where you use it

- Side-scrolling games, where the character turns round often.
- Jumps: a tall zone keeps the camera level until the player lands somewhere higher or lower.
- Third-person cameras, so a small sidestep does not swing the whole view.
- Thumbsticks use the same idea: tiny tilts near the centre are ignored.

## Watch out for

- With a wide zone the player runs close to the edge of the screen and sees little of what is ahead. Shift the zone back, or aim the camera a little ahead of the direction of travel.
- The camera starts and stops sharply at the edge of the zone. Add smoothing on top so it eases in and out.
- Measure the zone on the screen, not in the world. A zone set in metres changes size when the camera zooms.
- After a respawn or a teleport, put the camera on the player at once. Do not let the zone drag it across the level.
