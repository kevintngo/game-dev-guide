---
title: Billboarding
summary: Turn a flat shape to face the camera every frame.
topic: scenes-and-space
order: 5
caption: >-
  Two block characters stand on turntables, each with a health bar above its head and flat tree
  cards around it. On the left everything is fixed to the table, so the bar and the trees turn
  edge-on and then show their backs, mirrored. On the right the bar copies the camera's rotation
  and stays readable, and the trees turn around the vertical axis only, so they stay upright.
prompt: >-
  Make health bars, name tags and particles face the camera with billboarding: each frame, after
  the camera has moved, copy the camera's rotation onto the flat quad. For trees, grass and
  anything else that stands on the ground, turn the quad around the vertical axis only so it
  stays upright. If the quad has a parent that rotates, set the rotation in world space.
related: [quaternions, transform-hierarchy]
---

## How it works

A flat shape only looks right from the front. From the side it shrinks to a line, and from behind it is mirrored. A [billboard](../../glossary/#billboard) is a flat shape that turns toward the camera every [frame](../../glossary/#frame), so the player never sees it from any other angle.

The simplest kind copies the camera's rotation. The shape then sits parallel to the screen, however the camera moves. A second kind turns around the vertical axis only. It follows the camera from side to side, but it stays upright when the camera looks down from above.

## Where you use it

- Health bars, name tags and damage numbers above characters.
- Particles such as smoke, sparks and fire. Each one is a flat square that always faces you.
- Far-away trees and crowds, drawn as one flat card in place of a full [mesh](../../glossary/#mesh).
- Grass and small plants, as upright cards.
- [Sprite](../../glossary/#sprite) characters that walk around a 3D world.

## Watch out for

- A fully facing tree leans back when the camera looks down at it. Lock anything that stands on the ground to the vertical axis.
- Turn the billboard after the camera has moved for the frame. If you turn it before, it trails one frame behind and wobbles.
- A parent that rotates turns the billboard with it. Set the rotation in [world space](../../glossary/#world-space), or undo the parent's rotation first.
- Upright cards look thin from straight above. Games with a high camera often cross two or three cards for each plant.
- Shadows give the trick away. A card that turns with the camera casts a shadow that turns too.
