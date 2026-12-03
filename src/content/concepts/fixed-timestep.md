---
title: Fixed timestep
summary: Step the physics on a steady clock, whatever the frame rate.
topic: game-systems
order: 1
caption: >-
  Two identical weights bounce on stiff springs. Most frames are short, then three slow frames
  arrive in a row. The left weight takes one physics step per frame, however long the frame was,
  so each slow frame makes it swing harder until it flies off its spring. The right weight cuts
  every frame into equal steps of 1/60 of a second, drawn as a row of tiles on the ground, and
  its swing never changes.
prompt: >-
  Run the physics on a fixed timestep of 1/60 second with an accumulator: each frame add the
  delta time, clamped to 0.25 seconds, to the accumulator, then step the simulation while at
  least one timestep is left in it, with a limit of 8 steps per frame. Keep the previous and the
  current physics state and draw a blend of the two, using the leftover time divided by the
  timestep.
related: [delta-time, tunnelling, frame-budget]
---

## How it works

[Delta time](../../glossary/#delta-time) keeps simple movement honest, but physics is more fragile. A spring, a stack of boxes or a fast bullet gives a different answer with a step of 5 milliseconds than with a step of 50. After one long step a spring has overshot, so it pulls back harder, and it can gain energy until it flies apart. The answer also changes from machine to machine: a jump that clears a gap on one computer can fall short on another.

A fixed timestep takes the [frame rate](../../glossary/#frame-rate) out of the physics. Each [frame](../../glossary/#frame), add the time that has passed to a bank, called the [accumulator](../../glossary/#accumulator). While the bank holds at least one step, run one physics step of a set length, often 1/60 of a second, and take that much out of the bank. A slow frame runs several steps. A very fast frame may run none. Whatever is left in the bank waits for the next frame.

## Where you use it

- Rigid body physics: springs, joints, stacks and vehicles.
- Character movement that must feel the same on every machine, such as jump height.
- Networked games and replays, where every player has to work out the same result from the same inputs.
- Any simulation you have tuned by hand and do not want to tune again for each frame rate.

## Watch out for

- The physics clock and the screen do not line up, so motion can look jerky. Keep the last two physics states and draw a blend of them, using the time left in the bank.
- If one step takes longer to compute than the time it simulates, every frame owes more steps than the last and the game never catches up. Limit the steps per frame, and clamp the frame time after a pause or a tab switch.
- Read input every frame, but apply it inside the fixed step. A press that lasts one short frame can otherwise fall between two steps and be lost.
- Keep the camera and the interface out of the fixed step. They should move at the screen's own frame rate.
