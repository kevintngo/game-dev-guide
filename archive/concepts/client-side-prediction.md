---
title: Client-side prediction
summary: Move at once, then correct when the server answers.
topic: online-play
order: 1
caption: >-
  Two lanes play the same button presses in slow motion. In each lane a character stands on the
  player's screen on the left, and messages travel along a wire to the server on the right and
  back. Without prediction the character waits for the server's answer before it moves. With
  prediction it moves at once and the answer only confirms the move. Once in each loop the server
  refuses a move, and the predicted character is nudged back.
prompt: >-
  Add client-side prediction to the local player's movement: apply each input on the client at
  once, tag it with a sequence number and keep it in a list until the server acknowledges it.
  When a server state arrives, set the player to that state and replay every input that is still
  unacknowledged. Blend errors under 0.5 metres over 0.1 seconds, and snap when the error is
  larger.
related: [lag-compensation, rollback-netcode, fixed-timestep]
---

## How it works

In most online games the server decides what is true. Your own machine, the client, sends your button presses to the server, and the server sends back where everything is. That round trip takes time, called [latency](../../glossary/#latency). If your character only moved when the answer came back, every step would start a tenth of a second late and the controls would feel heavy.

With prediction the client does not wait. It runs the same movement code as the server and moves your character at once. It also remembers each input it has sent. When an answer arrives, the client compares it with what it predicted for that moment. Most of the time they match and nothing changes. When they differ, the client takes the server's position, applies again the inputs the server has not seen yet, and moves the character to the result. This repair step is called reconciliation.

## Where you use it

- The local player's movement in any game where a server is in charge: shooters, action games, racing.
- Actions that must feel instant, such as jumping, firing or picking something up.
- Sounds and effects for your own actions, played at once and cancelled if the server says no.

## Watch out for

- Client and server must run the same movement code with the same time step. Small differences cause a correction on every answer.
- Predict only what your own input decides. Other players and random events cannot be predicted this way.
- A large correction looks like a teleport, often called rubber-banding. Blend small errors over a few frames and snap only for large ones.
- The server must still check every move. If the client has the last word, cheating is easy.
