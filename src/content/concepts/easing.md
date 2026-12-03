---
title: Easing
summary: Bend constant motion into a curve.
topic: motion-and-feel
order: 2
caption: >-
  A block slides from left to right, again and again, always in the same amount of time. The
  curve on the back wall shows how far along it is at each moment. Pick a different curve and the
  same trip feels heavy, quick or springy. The outlined block moves at constant speed for
  comparison.
prompt: >-
  Replace linear tweens with easing curves: compute t as elapsed time divided by duration, clamp
  it between 0 and 1, pass it through an easing function and use the result to blend from start
  to end. Use ease-out for things that arrive, ease-in for things that leave, and a slight
  overshoot for playful pop-ups. Keep interface moves under 0.3 seconds.
related: [squash-and-stretch, camera-smoothing]
---

## How it works

An easing function takes progress from 0 to 1 and returns a new progress, also from 0 to 1, along a curve. Feed it steady time and you get motion that speeds up, slows down or overshoots. The start, the end and the duration stay the same. Only the pacing in between changes.

Real objects have weight, so they never start or stop in an instant. Easing borrows that. An ease-out curve starts fast and settles gently, which feels quick to respond. An ease-in curve starts slowly, which suits things that leave the screen.

## Where you use it

- Menus, panels and buttons that slide or fade.
- Scripted camera moves between two points.
- Doors, lifts and moving platforms.
- Any [tween](../../glossary/#tween): a move with a known start, end and duration.

## Watch out for

- Easing needs a fixed end point. To chase a target that keeps moving, use smoothing or a spring.
- Long eased moves in menus make a game feel slow. Keep them short.
- Overshoot on everything gets tiring. Save it for moments that should feel playful.
