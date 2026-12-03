---
title: Lag compensation
summary: Rewind the server to what the shooter saw.
topic: online-play
order: 2
caption: >-
  In two lanes a target runs sideways, in slow motion. The shooter sees it late, as a faint ghost
  that trails behind the true position, and fires at the ghost. On the left the server tests the
  shot against where the target is now, and the shot misses. On the right the server keeps a row
  of saved positions, marked on the ground, rewinds to the moment the shooter saw, and counts the
  hit.
prompt: >-
  Add lag compensation to hit detection on the server: store every player's hitbox position for
  each tick of the last 0.5 seconds. When a shot arrives, work out the time the shooter was
  looking at (now, minus their latency, minus their interpolation delay), move the other players'
  hitboxes back to that time, run the raycast, then put them back. Cap the rewind at 0.25 seconds.
related: [client-side-prediction, raycasting, hitboxes-and-hurtboxes]
---

## How it works

What you see in an online game is always a little old. News of where another player stands takes time to reach you, and your shot takes time to reach the server. That delay is your [latency](../../glossary/#latency). So when you fire at a running player, the server no longer has them at that spot. Without help you would have to aim ahead of every moving target, by a distance that changes with your connection.

Lag compensation fixes this on the server. The server keeps a short history of where every player was, with one entry for each step of its simulation, called a tick. When your shot arrives, the server works out which moment you were looking at, moves the other players back to where they were then, and tests the shot against that old picture. If you were on target on your own screen, the shot counts.

## Where you use it

- Instant-hit weapons in shooters, where the shot is a single ray.
- Melee swings and other quick attacks that must match what the attacker saw.
- Any check of the kind "was this player really there when the other one clicked?"

## Watch out for

- The target pays for it. They can be hit a moment after they ran behind a wall, because on the shooter's screen they were still in the open. Cap the rewind, commonly at about a quarter of a second, so a slow connection gets no extra reach.
- Rewind only the shapes used for the hit test, then put them back. The rest of the world keeps running.
- Slow projectiles such as rockets are usually not rewound. They exist in the world, and players expect to dodge them.
- The server must work out the rewind time from its own measurements. If it trusts a time sent by the client, cheats will lie about it.
