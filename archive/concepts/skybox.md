---
title: Skyboxes
summary: Paint the far distance on the inside of a box.
topic: drawing-the-frame
order: 7
caption: >-
  A box with a sky painted on its inside walls surrounds a tiny world. The near walls are left
  out so the inside shows. A camera walks through the world, and the monitor shows what it sees.
  While the box follows the camera, the sun and the hills never get nearer. Switch that off and
  the camera walks up to the wall, and the painted sky grows like a poster.
prompt: >-
  Add a skybox: a cube with six sky images on its inside faces, stored as one cube map, drawn
  with depth writing off so everything else covers it. Every frame, copy the camera's position
  to the box but never its rotation. Keep the horizon of the images at eye level, and point the
  main light from the place where the sun is painted.
related: [billboarding, render-targets, level-of-detail]
---

## How it works

Clouds, mountains and the sun are so far away that they do not seem to shift when you walk. So there is no need to build them as real shapes. A skybox is a box around the camera with the far distance painted on its inside faces.

The trick is in one line of code. Every [frame](../../glossary/#frame), the box copies the camera's position. The player can walk for an hour and never get closer to a wall, so the eye has no clue how big the box is and reads the painting as very far away. The box does not copy the camera's rotation, so the player can still turn and look around the sky.

The sky is drawn so that everything else covers it, and its real size does not matter. The six pictures are usually stored together as a [cube map](../../glossary/#cube-map), a [texture](../../glossary/#texture) that is looked up with a direction.

## Where you use it

- Sky, clouds, sun, moon and stars.
- Distant mountains or a city skyline that the player can never reach.
- Space scenes, where the whole background is far away.
- The same cube map can light the scene and show up in reflections.
- A sky worked out by a [shader](../../glossary/#shader) in place of pictures, for a day that turns into night.

## Watch out for

- A box that stays still gives the trick away. The demo shows it: the sky grows as the camera nears the wall.
- Nothing in the painting has depth. A hill the player walks towards for a minute should be a real shape, or at least a separate flat layer.
- The painted sun must match the direction of the main light, or the shadows point the wrong way.
- The edges where two faces meet can show as thin lines. Clamp the textures at their edges.
- The sky fills a large part of the screen, so a small image looks soft. Faces of 1024 or 2048 pixels are common.
- The far edge of the real world should fade into the sky colour with fog, or it ends in a hard line.
