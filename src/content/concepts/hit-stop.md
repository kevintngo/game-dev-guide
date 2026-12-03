---
title: Hit stop
summary: Freeze both sides for an instant when a hit lands.
topic: motion-and-feel
order: 7
caption: >-
  Two hammers swing into two blocks at the same moment. In the back lane nothing pauses, and the
  block shoots away at once. In the front lane the hammer and the block both freeze on contact
  for a few frames while the sparks keep flying, and then the block shoots away. The readouts
  give the length of the pause in milliseconds and in frames.
prompt: >-
  Add hit stop to melee attacks: when a hit lands, freeze the attacker and the target for 0.08
  seconds for a light attack and 0.15 seconds for a heavy one, by setting the time scale of
  those two characters to zero. Do not pause the whole game. Keep particles, sound, screen shake
  and the input buffer running during the freeze, and apply the knockback when the freeze ends.
related: [screen-shake, squash-and-stretch, hitboxes-and-hurtboxes]
---

## How it works

[Hit stop](../../glossary/#hit-stop) is a very short freeze at the moment a hit connects. The attacker and the target both stop dead for a few [frames](../../glossary/#frame), then carry on as if nothing had happened. The eye gets time to see the contact, and the pause reads as weight: the heavier the blow, the longer the freeze.

Only the two characters stop. Sparks, sound, the camera and everyone else keep moving, and that contrast is what sells it. In code, each character has its own clock. Hit stop holds that clock still for a set time, so animation, movement and timers all wait together.

## Where you use it

- Melee attacks in fighting and action games.
- Stomping on an enemy in a platform game.
- A heavy shot or a critical hit, to mark it out from a normal one.
- The final blow on a boss, with a much longer freeze.

## Watch out for

- Keep it short. Around 50 to 150 milliseconds is typical. A longer pause on every hit makes the game feel sticky.
- Do not drop the player's button presses during the freeze. Store them in an [input buffer](../../glossary/#input-buffer) and act on them when it ends.
- Freeze the characters, not the whole game. If everything stops, it looks like a stutter.
- With many hits in a row the pauses add up and slow the fight down. Shorten the freeze for weak or repeated hits.
- Start the [knockback](../../glossary/#knockback) after the freeze, not before, or the target slides away while it should be held still.
