---
title: Overdraw
summary: The same pixel, shaded again and again.
topic: performance
order: 5
caption: >-
  A camera looks through a stack of see-through smoke cards. A wall of large pixels behind them
  shows what the camera draws. In the overdraw view every card adds one flat step of red to each
  pixel it covers, so the pixels under many cards stand out. A line runs from the camera to the
  busiest pixel, with a dot on each card it passes through. The cards drift, and the counts
  change with the number of layers and the size of the cards.
prompt: >-
  Cut the overdraw in the particle effects. Add a debug view that adds one flat tint for every
  layer drawn on a pixel, then keep the worst pixel under 8 layers: use fewer, larger and more
  opaque smoke cards, trim each card's mesh to the visible part of its texture, and fade out and
  skip any card closer than 1 metre to the camera. Draw solid objects front to back before
  anything see-through.
related: [particle-systems, transparency-sorting, frame-budget]
---

## How it works

The [GPU](../../glossary/#gpu) builds the picture one triangle at a time. For every pixel that a triangle covers, it runs a small program called a [shader](../../glossary/#shader) to work out the colour. When a second triangle lands on the same pixel, that work is done again. The repeated work is called overdraw.

Solid objects mostly avoid it. The GPU remembers how far away the nearest thing drawn on each pixel is, and skips anything hidden behind it. See-through things cannot be skipped, because every layer has to be mixed with what is behind it. Ten layers of smoke over one pixel cost ten times the work. The empty corners of a card cost as much as its middle.

The cost follows the area on screen, not the number of objects. One smoke card that fills the screen is more work than a hundred small ones in the distance.

## Where you use it

- Smoke, fire, dust and other particle effects built from many soft cards.
- Leaves, grass and hair made from layers of see-through sheets.
- Menus and other interface panels stacked on top of each other.
- Glass, water and anything else you can see through.
- Finding slow spots: most engines have an overdraw view that tints each pixel by how many times it was drawn.

## Watch out for

- An effect that is cheap in the distance gets very expensive when the camera moves into it, because each card then fills the screen.
- Trim cards to fit the visible part of the [texture](../../glossary/#texture). The empty corners still cost.
- A few thick cards usually look the same as many faint ones, for a fraction of the work.
- A sharper screen has more pixels, so the same effect costs more on it. Phones tend to suffer first.
- Draw solid objects from front to back, so hidden pixels can be skipped early.
