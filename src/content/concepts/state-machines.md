---
title: State machines
summary: Keep a character in exactly one state at a time.
topic: controls-and-combat
order: 4
caption: >-
  A character works along a short course: it stands, strikes a post, runs, jumps a hurdle, falls
  and lands. On the board behind it, each state is a tile and each allowed change is an arrow.
  The tile for the current state stands out from the board. An attack pressed in mid-air is
  ignored, because no arrow leaves Jump for that event.
prompt: >-
  Rewrite the player controller as a finite state machine with the states idle, run, jump, fall,
  land and attack. Keep the current state in one variable and list every allowed change in a
  single table of state, event and next state. Ignore any event that has no entry for the current
  state, run enter and exit code on each change, and hold land for 0.2 seconds and attack for
  0.45 seconds before returning to idle.
related: [input-buffering, hitboxes-and-hurtboxes, coyote-time]
---

## How it works

A state machine is a short list of states, such as idle, run, jump and attack, with one rule: the character is in exactly one of them at any moment. Each state knows which events it listens to and which state each event leads to. Those links are called transitions. Pressing jump while running leads to the jump state. Reaching the top of the jump leads to the fall state.

When an event arrives, the machine looks it up for the current state. If there is a transition, the state changes. If there is none, the event is ignored. That one lookup replaces a pile of true-or-false flags such as "is jumping", "is attacking" and "can move", which sooner or later contradict each other.

## Where you use it

- Player characters: moving, jumping, attacking, being hurt.
- Enemy behaviour: patrol, chase, attack, retreat.
- Choosing an animation, since each state usually plays one clip.
- Doors, lifts, traps and other objects with a few clear modes.
- The game as a whole: title screen, playing, paused, game over.

## Watch out for

- The number of transitions grows much faster than the number of states. When the diagram gets crowded, group related states under one parent state.
- A state with no way out freezes the character. Give every state an exit, even if it is only a timer.
- An ignored press can feel unfair. Add input buffering so a press made a moment too early is tried again in the next state.
- Two things that happen at once, such as moving and reloading, are easier as two small machines than as one large one.
