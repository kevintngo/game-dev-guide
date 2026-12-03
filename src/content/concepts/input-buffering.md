---
title: Input buffering
summary: Remember an early press until it can be used.
topic: controls-and-combat
order: 3
caption: >-
  Two characters come down from a jump, shown at half speed. The red button goes down a moment
  before they land, and a red ring marks how high they were at that moment. The left character
  ignores the press and stays on the ground. The right character keeps the press on a short
  timer, drawn as a bar that runs down, and jumps again on the frame it lands.
prompt: >-
  Add input buffering to the jump: when jump is pressed in the air, store the time of the press
  instead of dropping it. On the frame the character lands, jump at once if the press is less
  than 0.12 seconds old, then clear it. Count the window in seconds, not frames, and use the same
  pattern for attack and dash.
related: [coyote-time, state-machines, delta-time]
---

## How it works

Players press a button when they expect an action to become possible, and they are often a few [frames](../../glossary/#frame) early. A jump pressed just before landing arrives while the character is still in the air, where a jump is not allowed. Without help, the game throws the press away. The character lands and stands still, and to the player it feels as if the button did not work.

Input buffering keeps the press for a short time. When the button goes down, the game records the moment. On every frame it asks two questions: can the action happen now, and is the recorded press still fresh? As soon as both answers are yes, the action runs and the record is cleared. A window of about a tenth of a second covers most early presses.

## Where you use it

- Jumping again on the frame of landing.
- Chains of attacks, where the next swing is pressed while the current one is still playing.
- Dashes and dodges pressed during the last moments of another move.
- An interact press made one step before reaching a door or a pick-up.

## Watch out for

- A long window makes the character act on a press the player has already forgotten. Stay near 0.1 to 0.15 seconds.
- Clear the stored press as soon as it is used, or one press can cause two actions.
- Measure the window in seconds. A window counted in frames gets shorter as the frame rate rises.
- Buffering forgives a press that is early. Coyote time forgives one that is late. A fair jump needs both.
