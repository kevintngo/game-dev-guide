---
title: Render targets
summary: Draw the scene into a texture, then use that texture.
topic: drawing-the-frame
order: 6
caption: >-
  A camera on a pole watches three moving shapes. Its picture is drawn into a texture, and that
  texture is shown on a monitor and on the faces of a turning box. Lower the resolution and the
  picture breaks into squares. Refresh it every tenth frame and the copies stutter while the
  real shapes stay smooth.
prompt: >-
  Show a security camera feed on a monitor with a render target: create a 512 by 320 pixel
  texture with a depth buffer, draw the scene into it from the second camera, and use it as the
  colour texture of the monitor's material. Hide the monitor while drawing into the target so it
  never reads its own picture. Update the target every third frame, and skip the update when the
  monitor is off screen.
related: [post-processing, shadow-maps, frame-budget]
---

## How it works

Normally the [GPU](../../glossary/#gpu) draws into the picture that goes to the screen. A [render target](../../glossary/#render-target) is a [texture](../../glossary/#texture) that takes the place of the screen for one round of drawing. You pick a camera, draw the scene into the target, then switch back to the screen.

From then on the target is an ordinary texture. You can put it on a [mesh](../../glossary/#mesh), read it in a [shader](../../glossary/#shader) or hand it to another pass. It has its own size, which has nothing to do with the size of the screen.

Filling a target means drawing the scene one more time, with its own [draw calls](../../glossary/#draw-call). The readout in the demo shows how many.

## Where you use it

- Monitors, mirrors, portals and rifle scopes.
- Shadow maps, which are a picture of depth taken from the light.
- Post-processing: the whole [frame](../../glossary/#frame) is drawn into a target first, then changed.
- Minimaps and character portraits in a menu.
- Reflections on water.
- Marks that build up over time, such as footprints in snow. The target is not cleared, so each frame adds to it.

## Watch out for

- Each target is one more trip through the scene. Keep it cheap: a low resolution, fewer objects, simpler materials, and a refresh every few frames.
- A surface cannot read a target while that same target is being drawn into. Hide the monitor for that pass, or keep two targets and swap them.
- Targets use memory. A 2048 pixel square with a depth buffer takes about 32 megabytes.
- A small target stretched over a large surface shows its pixels. Match its size to how large it appears on screen.
- The second camera needs the same shape as the target, or the picture is squashed.
- Two mirrors that face each other draw each other for ever. Set a limit on the depth.
