---
title: Tilemaps
summary: Build a level from a grid of reusable pieces.
topic: worlds-at-scale
order: 2
caption: >-
  A rack at the back holds five kinds of tile, numbered 0 to 4: grass, path, water, wall and
  tree. In front of it a level is built from a list of numbers, row by row. For each number, the
  matching tile lifts in the rack and a copy of it drops into the next cell of the grid. The
  label at the front shows the row of numbers being read. Sixty cells are filled from only five
  models.
prompt: >-
  Store each level as a tilemap: a grid 40 cells wide and 30 cells high in one flat array of tile
  ids, where the index is row times width plus column. Keep a tile set that maps each id to its
  model and its properties, such as solid or water. Draw all the tiles of one kind with a single
  instanced draw call, and find the tile under a world position by dividing by the cell size of 1
  metre and rounding down. Split the map into chunks of 16 by 16 cells and draw only the chunks
  near the camera.
related: [instancing, texture-atlases, chunk-streaming]
---

## How it works

A tilemap splits a level into a grid of equal cells. The level itself is only a list of numbers, one for each cell. Each number is the id of a tile in a small collection of reusable pieces called a tile set: 0 for grass, 1 for path, 2 for water. To draw the level, the game walks the grid, looks each number up in the tile set and places a copy of that tile in the cell.

A few dozen tiles can build a level of any size, and the map stays tiny: 100 by 100 cells is 10,000 small numbers. Finding what lies at a position costs almost nothing. Divide the position by the cell size, round down, and you have the column and the row to look up.

## Where you use it

- 2D games: platformers, top-down adventures and role-playing games.
- 3D games built from blocks or matching room pieces, such as dungeons and block worlds.
- Boards for strategy and puzzle games, where the grid is also part of the rules.
- Gameplay data, with a second layer of numbers that marks cells as solid, slippery or deadly.
- Pathfinding, since the grid is a ready-made map to search.
- Generated levels, where the generator only has to fill in numbers.

## Watch out for

- Repetition shows quickly. Mix in a few versions of the common tiles, and scatter details on a second layer.
- Where two kinds of ground meet, you need edge and corner pieces. Let a rule pick the right piece from the neighbouring cells, because placing them by hand is slow.
- One object per tile is slow to draw. Use instancing, or join each block of the map into one [mesh](../../glossary/#mesh), to keep the number of [draw calls](../../glossary/#draw-call) low.
- Thin lines can flicker between tiles as the camera moves, when a [texture](../../glossary/#texture) bleeds into its neighbour. Leave a margin round each tile image.
- Everything sits on the grid, which can look stiff. Place some objects freely on top to break it up.
- Do not draw or even load a huge map in one piece. Split it into chunks and keep only the nearby ones.
