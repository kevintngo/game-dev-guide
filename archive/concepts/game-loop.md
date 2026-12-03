---
title: The game loop
summary: Read the input, update the world, draw the frame, and repeat.
topic: systems-and-simulation
order: 1
caption: >-
  A blue token runs round a ring with three stations: Input, Update and Draw. One lap is one
  frame. A button goes down now and then, but the game only notices when the token passes Input.
  The block in the middle only hops to the next tile at Update, and its picture on the screen at
  the back only changes at Draw.
prompt: >-
  Structure the game as one loop that runs once per frame and does three steps in order: read all
  input into a snapshot, update the world from that snapshot, then draw. Measure delta time at
  the top of each lap and clamp it to 0.05 seconds. Run physics in fixed steps of 1/60 second
  inside the update, and never change game state while drawing.
related: [delta-time, fixed-timestep, frame-budget]
---

## How it works

A game is a program that never waits for you. Many times a second it runs the same three steps, and this cycle is the [game loop](../../glossary/#game-loop). First it reads the input: which keys and buttons are down right now. Then it updates the world: it moves the characters, runs the physics, plays the animations and applies the rules. Last it draws the world as it now stands. One lap of this loop is one [frame](../../glossary/#frame), and the number of laps each second is the [frame rate](../../glossary/#frame-rate).

The order matters. A press is not seen until the next time the loop reads the input. The world does not change until the update that follows. The player sees nothing new until the draw after that. So there is always a short wait between a press and its picture, and at a low frame rate the wait is long enough to feel.

## Where you use it

- Every game has one, whether you write it or your engine does. The update function on your objects is called from the engine's loop.
- Deciding the order of work: input before movement, movement before the camera, the camera before drawing.
- Pausing: keep the loop running and drawing, but skip the update step.
- Slow motion and fast forward: scale the time that the update step is told has passed.
- Finding slow code: time each step and see which one uses up the frame.

## Watch out for

- Laps do not all take the same time. Multiply movement by [delta time](../../glossary/#delta-time), or the game runs faster on a faster machine.
- A quick tap can start and end between two reads. Collect the presses that happened since the last frame, not only which buttons are down now.
- Changing the world in the draw step causes bugs that depend on frame rate. Drawing should only read.
- One slow lap must not pile more work onto the next. Clamp delta time and cap the number of physics steps, or [ticks](../../glossary/#tick), per frame.
- If the loop runs faster than the screen refreshes, frames are wasted or the picture tears. Wait for the screen with [v-sync](../../glossary/#v-sync), or cap the frame rate.
