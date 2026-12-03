---
title: Rollback netcode
summary: Guess the other player's input, and replay if the guess was wrong.
topic: online-play
order: 3
caption: >-
  Two fighters face each other above a moving strip of tiles, one tile for each frame. A tall
  tile means the other player was punching in that frame. Solid tiles are real inputs that have
  arrived, and the outlined tiles at the front are guesses. When a real input arrives and does
  not match the guess, a marker jumps back to that frame, the tiles after it flash as they are
  replayed, and the far fighter snaps to the corrected pose.
prompt: >-
  Implement rollback netcode for a two-player game that runs at a fixed 60 frames per second:
  make the simulation deterministic, save the game state every frame for the last 8 frames, and
  predict that the remote player repeats their last known input. When a real input arrives and
  differs from the prediction, load the state saved for that frame and simulate again up to the
  present inside the same frame. Add 2 frames of input delay to keep rollbacks short.
related: [client-side-prediction, lag-compensation, fixed-timestep]
---

## How it works

In a fighting game both players must see the same fight, [frame](../../glossary/#frame) by frame. The other player's button presses take a few frames to cross the network. The older answer was to hold back both players' inputs until they had arrived, which makes every button feel late.

Rollback does not wait. Your own input is used at once. For the other player the game guesses, and the usual guess is that they keep doing what they did in the last frame the game knows about. Players hold or repeat an input far more often than they change it, so the guess is right most of the time.

When a real input arrives and does not match the guess, the game goes back in time. It loads the state it saved for that frame, applies the real input and runs the simulation forward again to the present. All of this happens inside one frame, so the player only sees the result: the other fighter jumps a little, to where they should have been.

## Where you use it

- Fighting games, where a few frames of delay ruin precise timing.
- Other fast games with a few players and a small game state, such as platform fighters and sports games.
- Any design where every machine runs the whole simulation and only inputs are sent over the network.

## Watch out for

- The simulation must be deterministic: the same inputs must give exactly the same result on every machine. Unseeded random numbers, decimal maths that differs between processors, and anything tied to the [frame rate](../../glossary/#frame-rate) will break it.
- Replaying eight frames inside one frame means a simulation step must take a fraction of the time it otherwise could. Keep the step lean, and make saving and loading the state cheap.
- A wrong guess can start a sound or an effect for something that never happened. Hold these back a frame or two, or be ready to cancel them.
- With a long delay the jumps get large. Most games add a small fixed input delay and limit how far they roll back.
