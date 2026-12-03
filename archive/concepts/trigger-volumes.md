---
title: Trigger volumes
summary: An invisible box that reports who walks in.
topic: physics-and-collision
order: 4
caption: >-
  A character patrols a dotted route. It has to walk round the grey box, which is a solid
  collider. It walks straight through the blue wireframe box of the same size, which is a trigger
  volume. On the way in, an enter event opens the door and lights the lamp. On the way out, an
  exit event closes the door again, and the readouts count both events.
prompt: >-
  Open the door with a trigger volume: put a box collider 2 metres wide, 2.5 metres high and 3
  metres deep across the doorway and mark it as a trigger, so that nothing collides with it. Use
  a layer filter so that only the player sets it off. Count the bodies inside: open the door when
  the count goes from 0 to 1 on an enter event, and close it 0.5 seconds after the count returns
  to 0 on an exit event.
related: [collision-shapes, hitboxes-and-hurtboxes, raycasting]
---

## How it works

A trigger volume is a [collider](../../glossary/#collider) with its solid part switched off. Nothing bounces off it and nothing is stopped by it. The physics engine still tests it for overlaps on every step, and tells your code about two moments: when something starts to overlap it, and when that thing stops. These are the enter event and the exit event. Many engines can also report every step during which the overlap lasts.

The volume is normally invisible. The player sees a door that opens as they walk up to it, and never sees the box that noticed them. Any simple shape will do: a box, a sphere or a capsule.

## Where you use it

- Automatic doors, lifts and lights.
- Pick-ups, such as a coin that is collected when the player touches it.
- Checkpoints, finish lines and goal areas.
- Starting a cutscene, a line of speech or an ambush when the player reaches a spot.
- Harmful areas such as lava, and the catch-all floor far below a level.
- Loading the next part of the world just before the player gets there.

## Watch out for

- Filter who can set it off, by layer or by tag. Without a filter, a stray crate or a bullet opens the door.
- Enter fires once for each collider. A character built from several colliders fires it several times. Count what is inside, and act only when the count leaves 0 or returns to 0.
- A fast object can skip a thin volume between two steps. Make the volume at least as deep as the distance the fastest object covers in one step.
- Many engines only report an overlap when one of the two objects has a rigid body. A trigger that never fires is often missing one.
- If an object is deleted or switched off while inside, the exit event may never arrive. Handle that case yourself.
- A player who stands on the edge makes the door open and close over and over. Add a short delay, or [hysteresis](../../glossary/#hysteresis): a larger volume for leaving than for entering.
