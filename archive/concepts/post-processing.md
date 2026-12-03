---
title: Post-processing
summary: Change the finished picture, not the scene.
topic: drawing-the-frame
order: 5
caption: >-
  A screen shows a small scene with a glowing lamp. A line slides back and forth across the
  picture. To its left is the picture as it was drawn. To its right is the same picture after the
  chosen effect: bloom, tone mapping, a colour grade or pixelation. The shapes in the scene are
  never touched, only the picture of them.
prompt: >-
  Add a post-processing chain: draw the scene into an off-screen texture with 16 bits per colour
  channel, then run full-screen passes in this order: bloom, tone mapping, colour grade. For
  bloom, keep only brightness above 1.0, blur it at half resolution and add it back at 0.6
  strength. Draw the user interface after the chain so it stays sharp.
related: [render-targets, fragment-shaders, frame-budget]
---

## How it works

Once the scene has been drawn, the result is a flat picture. Post-processing takes that picture and changes it before it reaches the screen. The scene is first drawn into an off-screen [texture](../../glossary/#texture), called a [render target](../../glossary/#render-target). Then one or more passes run over it. A pass is a small [shader](../../glossary/#shader) that reads the picture and writes a new colour for every [pixel](../../glossary/#pixel).

A pass knows nothing about the objects that made the picture. It sees colours only. That is why the cost depends on the size of the screen and not on how busy the scene is.

- Bloom keeps the parts that are brighter than the screen can show, blurs them and adds them back. Bright things seem to glow.
- Tone mapping squeezes very bright colours into the range a screen can show, so a bright area keeps its shading and does not turn into a flat patch.
- A colour grade shifts every colour the same way: a tint, more contrast, less saturation.

## Where you use it

- Glow around lamps, fire, lasers and screens.
- Tone mapping in any game that lights its scenes with realistic brightness.
- A colour grade to set the mood: warm for a desert, cold and blue for night.
- Blur for depth of field, for fast motion and behind a pause menu.
- Full-screen reactions to play: a red flash on damage, a wobble under water.
- Retro looks, such as large pixels or a small set of colours.

## Watch out for

- Every pass touches every pixel on the screen. On a phone or at a high resolution a long chain costs a lot. Run blurs at half or quarter size.
- Order matters. Bloom comes before tone mapping, because it needs the true brightness. The colour grade comes after. The user interface is drawn last, or it gets blurred and tinted too.
- Bloom needs brightness above full white to be stored. With 8 bits per channel everything bright is the same white, so a white wall glows as much as the sun. Use a target with more range.
- A pass sees only what is in the picture. It cannot use anything that is hidden or off screen.
- These effects are easy to overdo. If the player notices the bloom before the lamp, turn it down.
