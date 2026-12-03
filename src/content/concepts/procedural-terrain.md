---
title: Procedural terrain
summary: Stack layers of noise to grow hills.
topic: game-systems
order: 6
caption: >-
  A landscape grown from noise. One octave gives soft, rolling hills. Each extra octave adds
  smaller bumps on top, at half the height and twice the detail. The view drifts slowly across
  the land. Press the button for a new seed and a new world.
prompt: >-
  Generate terrain height with fractal noise: add up 5 octaves of simplex noise, doubling the
  frequency and halving the amplitude with each octave, then raise the result to the power 1.5 to
  flatten the valleys and sharpen the peaks. Take a seed so the same world can be rebuilt, and
  generate the land in chunks around the player.
related: [level-of-detail, instancing]
---

## How it works

Noise, in graphics, is a function that returns smooth random values. Points that are close together get similar values, so when you plot the values as height you get gentle hills. One layer of noise is too soft to pass as land.

So you stack layers, called [octaves](../../glossary/#octave). Each new octave has twice the [frequency](../../glossary/#frequency), which means smaller features, and half the [amplitude](../../glossary/#amplitude), which means less height. The first octave shapes the mountains. The next adds hills. The last adds rocks and bumps.

The same idea builds clouds, caves, wood grain and marble.

## Where you use it

- Height for terrain, in worlds too large to sculpt by hand.
- Deciding where forests, deserts and snow go.
- Scattering trees and rocks so they clump in a natural way.
- Animated effects such as fire, smoke and water.

## Watch out for

- Without a seed you cannot rebuild the same world twice. Store it.
- Plain noise looks the same everywhere. Mix in other shapes, such as a mask for one big mountain or a pass that carves rivers.
- Neighbouring chunks must sample the same world coordinates, or a seam appears where they meet.
- Every octave costs time. Past six, the extra detail is rarely visible.
