---
title: Chunk streaming
summary: Keep only the world near the player loaded.
topic: performance
order: 4
caption: >-
  The floor is cut into 63 square chunks. A player marker walks a lap. Chunks inside the solid
  ring rise up as loaded tiles with trees and huts, and the rest stay as flat outlines. Twice per
  lap the player paces across a chunk border, and the chunks on the edge of the ring drop out,
  load again, flash pink and add to the count of wasted reloads. With a separate unload radius,
  drawn as a larger dotted ring, the same pacing causes no reloads.
prompt: >-
  Split the world into square chunks of 64 metres and stream them around the player. Load every
  chunk whose centre is within 256 metres, and unload a chunk only when it is more than 320
  metres away, so that walking along a border does not make chunks reload. Load in the
  background, nearest chunk first, and start at most one chunk per frame.
related: [level-of-detail, frustum-culling, time-slicing]
---

## How it works

A large world does not fit in memory all at once, and most of it is too far away to matter. So the world is cut into equal squares called chunks. Each chunk holds its own ground, objects and [textures](../../glossary/#texture), and can be loaded or dropped without touching the others.

A few times a second the game checks how far each chunk is from the player. Chunks inside the load radius are brought in. Chunks that fall outside are thrown away. The loaded area follows the player around, and memory use stays about the same however big the map is.

The two distances should not be the same. If a chunk loads and unloads at 200 metres, a player who stands on that line makes it load and unload over and over. Unloading a little further out than you load leaves a band where nothing changes. That gap is called [hysteresis](../../glossary/#hysteresis).

## Where you use it

- Open worlds that are too big to hold in memory.
- Endless worlds that are generated as the player explores.
- Long levels with no loading screens between areas.
- Block worlds, where each chunk is one [mesh](../../glossary/#mesh) that is rebuilt when a block changes.
- Multiplayer servers, which simulate only the chunks that have players near them.

## Watch out for

- Loading takes time. Do it in the background and spread it over several frames, or the game will hitch each time the player crosses a border.
- A fast vehicle can outrun the loader. Load further ahead in the direction of travel, so the player never sees a hole.
- Save a chunk's changes before you drop it, or the player's work is gone when they come back.
- Things that cross between chunks, such as a wandering animal, need a rule for who owns them when one chunk unloads.
- A larger unload radius keeps more chunks in memory. Plan for the larger number.
