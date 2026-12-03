---
title: Hitboxes and hurtboxes
summary: One shape deals damage and another takes it.
topic: controls-and-combat
order: 5
caption: >-
  An attacker sweeps a blade across a defender, again and again. The red wireframe on the blade
  is the hitbox, and it exists only for the active time at the start of the sweep. The blue
  wireframe around the defender is the hurtbox. A hit counts only on a frame where the two boxes
  overlap, so a ducking defender or a short active time lets the blade pass with no effect.
prompt: >-
  Build melee hits from hitboxes and hurtboxes, not from the character meshes. Give each fighter
  a box hurtbox that follows the body and shrinks when crouching. Each attack creates a box
  hitbox on the weapon after a 0.6 second wind-up, keeps it for 0.4 seconds of active time and
  then removes it. Test the hitbox against enemy hurtboxes every frame, and let one swing damage
  each target only once.
related: [invincibility-frames, hit-stop]
---

## How it works

Combat does not test the sword model against the body model. That would be slow, and the result would change with every pose of the animation. The game uses two kinds of simple, invisible shape. A hitbox is the region where an attack does damage. A hurtbox is the region where a character can be damaged. A hit happens on a [frame](../../glossary/#frame) where a hitbox overlaps a hurtbox that belongs to someone else.

An attack has three parts. During the wind-up there is no hitbox, which gives the other player time to read the move. During the active time the hitbox exists. During the recovery it is gone again and the attacker is open. The size of each box and the length of each part decide how a move plays, far more than the animation does.

## Where you use it

- Melee attacks in fighting, action and platform games.
- Weak points, such as a small hurtbox on a boss's head that takes extra damage.
- Crouches, slides and rolls, which shrink or move the hurtbox.
- Hazards such as spikes and flames, which are hitboxes with no attacker.
- Grabs, pick-ups and trigger zones, which use the same overlap test.

## Watch out for

- One swing overlaps its target for many frames. Keep a list of what the swing has already hit, or it does damage on every one of them.
- A fast, thin hitbox can jump past a hurtbox between two frames. Make it thicker, or stretch it from its last position to its new one.
- Boxes that match the art exactly often feel unfair. Players forgive a generous hurtbox on enemies and a slightly small one on their own character.
- Draw the boxes on screen while you tune. Most "that should have hit" bugs are obvious once the shapes are visible.
