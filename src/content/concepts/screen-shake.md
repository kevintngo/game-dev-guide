---
title: Screen shake
summary: One trauma value drives how hard the view shakes.
topic: motion-and-feel
order: 6
caption: >-
  A small block and a large block take turns to drop on a floor. Each landing adds to a value
  called trauma, shown as a bar that fills and then drains. The whole floor shifts and rolls with
  a strength taken from that value, so the heavy landing shakes far more than the light one. A
  second bar shows the strength of the shake.
prompt: >-
  Add screen shake driven by one trauma value from 0 to 1: add 0.3 for a light hit and 0.8 for a
  heavy hit, cap it at 1, and reduce it by 1 per second. Each frame set shake to trauma squared,
  then offset the camera by up to 0.3 metres and roll it by up to 4 degrees, each multiplied by
  shake and by smooth noise sampled at the current time. Apply the offset to a child of the
  follow camera so the shake never changes where the camera aims.
related: [hit-stop, camera-smoothing, squash-and-stretch]
---

## How it works

[Screen shake](../../glossary/#screen-shake) moves the camera for a moment so an impact feels heavy. A tidy way to run it is to keep one number, called [trauma](../../glossary/#trauma), between 0 and 1. Every hit adds some, and every [frame](../../glossary/#frame) a little drains away.

The strength of the shake is trauma squared. Squaring keeps a light hit down to a tremble and lets a heavy hit throw the view about. The direction comes from smooth [noise](../../glossary/#noise) read at the current time, with one reading each for sideways, up and down, and roll. Each reading is close to the last, so the camera sways. A fresh random number every frame makes the picture flicker.

## Where you use it

- Explosions, heavy landings and big weapons.
- Taking damage, so the player feels the hit as well as seeing it.
- A low rumble for engines, earthquakes or a boss walking nearby.
- Small kicks on menu buttons and pickups, at a tiny strength.

## Watch out for

- Shake makes some players feel ill. Give them a setting that turns it down or off.
- Add each hit to the one trauma value and cap it at 1. If every hit starts its own shake, ten hits at once will throw the view off the screen.
- Shake a child of the camera, or add the offset after the camera has found its place. If you shake the real position, the follow code will fight it.
- Roll the view by a few degrees at most. Roll is strong, and a little goes a long way.
- Drain trauma with [delta time](../../glossary/#delta-time), or the shake lasts longer on slow machines.
