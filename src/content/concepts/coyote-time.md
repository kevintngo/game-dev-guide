---
title: Coyote time
summary: Let a jump still count just after leaving a ledge.
topic: controls-and-combat
order: 2
caption: >-
  Two runners run off a ledge toward a gap and press jump at the same moment, a little after
  leaving the edge. A line through both lanes marks the spot. The back runner has a grace
  window, drawn as a pale strip that extends its ledge, so its jump counts and it lands on the
  far side. The front runner has no window, so its press is ignored and it falls into the gap.
prompt: >-
  Add coyote time to the jump: each frame, set a timer to 0.1 seconds while the character is on
  the ground and count it down with delta time while it is in the air. Allow a jump whenever the
  timer is above zero, then set the timer to zero so it cannot be used twice. On a coyote jump,
  set the vertical speed to the jump speed and do not add to the falling speed.
related: [input-buffering, acceleration-and-friction, state-machines]
---

## How it works

Players watch the character, not the edge of the platform, and they press jump at the last possible moment. Very often that moment is a [frame](../../glossary/#frame) or two after the feet have left the ledge. A strict game says the character is now falling and ignores the press. To the player it feels as if the game lost the input.

[Coyote time](../../glossary/#coyote-time) forgives the late press. The game remembers how long ago the character last stood on the ground. If that was less than a short window ago, about a tenth of a second, a jump is still allowed. The name comes from old cartoons, where a coyote runs off a cliff and hangs in the air until it looks down.

## Where you use it

- Jumps from the edge of a platform, in any game with jumping.
- Jumps off a wall, just after sliding past its end.
- Any action that needs the ground, such as a dash or a roll started at an edge.
- Together with an [input buffer](../../glossary/#input-buffer), which forgives presses that come too early.

## Watch out for

- Clear the timer when the character jumps. If you leave it running, a second press inside the window gives a free jump in mid air.
- Do not start the window when the character leaves the ground by jumping. It is only for walking or running off an edge.
- Count the window in seconds with [delta time](../../glossary/#delta-time), not in frames, so it is the same length on every machine.
- Keep it short. Between 0.05 and 0.15 seconds feels fair. With much more, players can see the character jump from thin air.
- A late jump starts a little below the ledge. Replace the falling speed with the jump speed, or late jumps come out lower than normal ones.
