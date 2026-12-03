---
title: Invincibility frames
summary: A short window of safety after each hit.
topic: controls-and-combat
order: 6
caption: >-
  Red bolts fly through two characters, each with a health bar of six blocks. The character at
  the back has no safe window, so every frame of contact costs a block and the bar empties almost
  at once. The character at the front loses one block, is knocked back and flashes while a safe
  timer runs. The next bolt passes through it with no damage.
prompt: >-
  Add invincibility frames to the player: after taking damage, start a 1 second timer and ignore
  all further damage until it ends. While the timer runs, flash the character 3 times a second
  and push it 0.3 metres away from the source of the hit. Count the timer in seconds with delta
  time, and let pits and other instant-kill hazards ignore it.
related: [hitboxes-and-hurtboxes, hit-stop, screen-shake]
---

## How it works

A game checks for damage on every [frame](../../glossary/#frame). An enemy that touches the player overlaps the player's [hurtbox](../../glossary/#hurtbox) for many frames in a row, so with no rule to stop it, one touch would take health 60 times a second. Invincibility frames are that rule. When a character is hurt, a timer starts, and until it runs out all further damage is ignored.

The window also gives the player time to react. The character is usually pushed away from the danger, which is called [knockback](../../glossary/#knockback), and it flashes or turns see-through. Both show that the hit was counted and that the character is safe for a moment.

## Where you use it

- After the player takes damage, in almost every action and platform game.
- During a dodge roll or a dash, so a well-timed dodge passes through an attack.
- For a second or two after a respawn, so the player is not hit before they can move.
- On enemies, so one long swing of a weapon cannot hit the same target twice.

## Watch out for

- A long window lets players take one small hit on purpose and then walk through something worse. Around 1 second is common for a player, and much less for a dodge.
- Show the window clearly and end the effect on the frame it ends. Players plan around what they can see.
- Fast, bright flashing is hard on the eyes and can be dangerous for some people. Flash the character only, and keep it slow and soft.
- Pits, crushers and other hazards that should always kill need to ignore the window.
