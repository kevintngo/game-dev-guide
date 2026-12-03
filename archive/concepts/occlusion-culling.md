---
title: Occlusion culling
summary: Skip what is hidden behind something else.
topic: worlds-at-scale
order: 5
caption: >-
  A camera looks across a floor at a wall, with thirty props behind and beside it. Every prop is
  inside the camera's view. The camera slides from side to side and tests each prop for a clear
  line of sight. Props hidden by the wall turn into faint outlines and are skipped, and the blue
  tint marks the floor the camera can really see. The readout counts how many props are drawn.
prompt: >-
  Add occlusion culling after frustum culling: mark large walls and buildings as occluders, test
  each object's bounding box against them every frame, and skip drawing anything that is fully
  hidden. Keep an object drawn for 0.2 seconds after it was last visible so it does not flicker at
  the edge of a wall, and leave thin or see-through objects out of the occluder list.
related: [frustum-culling, level-of-detail, overdraw]
---

## How it works

[Frustum](../../glossary/#frustum) culling throws away everything outside the camera's view. That still leaves objects that are inside the view but behind a wall, a hill or a building. Each one costs a [draw call](../../glossary/#draw-call), and the player never sees a pixel of it. Occlusion culling finds those objects and skips them.

The large solid things that do the hiding are called occluders. Before drawing, the engine checks every other object's [bounding volume](../../glossary/#bounding-volume) against them. If no part of the volume has a clear line to the camera, the object is not drawn. The test errs on the safe side: an object that might be visible is drawn.

Engines do the test in different ways. Some work out ahead of time which rooms can see which other rooms. Some draw the occluders first into a small picture of distances, then compare each object with that picture.

## Where you use it

- Indoor levels, where walls hide most of the map from any one room.
- Cities, where the nearest buildings hide the streets behind them.
- Hilly open worlds, where the land itself hides whole valleys.
- Skipping animation and effects, as well as drawing, for characters nobody can see.

## Watch out for

- The test costs time too. In an open field with nothing to hide behind, it can cost more than it saves.
- A test that runs late makes objects pop in as the camera rounds a corner. Keep objects drawn a little longer than needed, or test from where the camera is about to be.
- Glass, fences and anything else you can see through must not count as occluders.
- An occluder that moves, such as a door, needs a test that runs while the game plays. Answers worked out ahead of time are wrong once the door opens.
