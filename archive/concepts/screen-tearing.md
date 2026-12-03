---
title: Screen tearing
summary: The screen shows parts of two frames at once.
topic: pitfalls-and-fixes
order: 6
caption: >-
  A monitor paints a picture of upright bars that slide sideways. It paints one row at a time
  from top to bottom, slowed down so you can follow the scan line. With v-sync off, the game
  swaps in a new frame part of the way down, so the rows below come from a newer frame and the
  bars break at that height. With v-sync on, the swap waits for the top of the screen and the
  bars stay whole.
prompt: >-
  Fix screen tearing: turn on v-sync so the buffer swap waits for the display's vertical blank,
  and add a setting that lets the player switch it off. Where the display supports a variable
  refresh rate, use that and cap the frame rate 3 frames per second below the display's maximum.
  Add a frame rate limit setting with the choices 30, 60, 120 and unlimited.
related: [frame-budget, game-loop, delta-time]
---

## What you see

A straight line runs across the picture, and the parts above and below it do not line up. It shows most when the camera turns quickly or something moves sideways: upright edges such as door frames and tree trunks look cut and shifted. The line jumps to a new height many times a second, so it can also look like a ripple running through the image.

## Why it happens

A screen does not show a whole picture in one go. It redraws itself row by row from top to bottom, a fixed number of times each second. That number is its [refresh rate](../../glossary/#refresh-rate), often 60.

The game draws each [frame](../../glossary/#frame) into a hidden picture, then swaps it in for the screen to read. If the swap happens while the screen is part of the way down, the rows already drawn came from the old frame and the rows still to come are read from the new one. You see two moments in time, joined at a line. It happens whenever the game's [frame rate](../../glossary/#frame-rate) and the screen are out of step, whether the game is faster or slower than the screen.

## How to fix it

- Turn on v-sync, short for vertical synchronisation. The swap then waits until the screen has finished its pass, so each pass shows one whole frame.
- Know the cost. A finished frame sits and waits for up to one refresh, which adds delay between a button press and the picture. A game that cannot keep up with the screen may also drop to half the refresh rate.
- Use a variable refresh rate where the screen has one. The screen then waits for the game, so there is no tearing and little added delay.
- Limit the frame rate to just under the refresh rate to keep the time between frames even.
- Leave the choice to the player. Some players prefer tearing to delay, most of all in fast competitive games.
