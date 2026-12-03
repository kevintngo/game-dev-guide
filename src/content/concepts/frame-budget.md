---
title: Frame budget
summary: Every frame has a fixed time to finish.
topic: performance
order: 1
caption: >-
  A row of stacked bars slides along like a conveyor belt, one bar per frame, with the newest on
  the right. Each bar is built from four blocks, from the bottom up: input, game logic, physics
  and drawing. A rail around the row marks the budget of 16.7 milliseconds. Now and then the
  physics block is much taller, the bar pokes through the rail, and it gets a red cap and the
  label "Missed".
prompt: >-
  Give the game a frame budget of 16.7 milliseconds for 60 frames per second and split it between
  systems: 1 ms for input, 4 ms for game logic, 4 ms for physics and 6 ms for drawing, with the
  rest kept as headroom. Add an on-screen profiler that shows the last 120 frames as stacked bars
  with a line at the budget, and log every frame that goes over together with the system that
  took the most time.
related: [time-slicing, delta-time, fixed-timestep]
---

## How it works

To show 60 [frames](../../glossary/#frame) each second, the game has to finish every one of them in 16.7 milliseconds, which is 1000 divided by 60. At 30 frames per second it has 33.3. That time is the frame budget, and all the work has to fit inside it: reading input, running the game rules, moving the physics along, and drawing the picture.

Nothing carries over. If a frame takes 20 milliseconds, the screen shows the old picture for longer and the player sees a hitch. So the slow frames matter more than the average. A game that takes 12 milliseconds most of the time and 30 once a second feels worse than one that takes a steady 16.

Teams usually give each system a share of the budget, measure every frame, and treat a system that goes over its share as a bug.

## Where you use it

- Choosing a target [frame rate](../../glossary/#frame-rate) for each device: 30, 60, or 90 and above for a headset.
- Deciding how many enemies, particles or physics bodies a scene may have.
- Reading a profiler, the tool that shows where the time in each frame went.
- Dynamic quality: lowering the resolution or the detail for a while when frames start to run long.

## Watch out for

- Measure on the slowest device you support, not on your own machine.
- An average hides spikes. Look at the worst frames.
- The [CPU](../../glossary/#cpu) and the [GPU](../../glossary/#gpu) work side by side, and a frame is late if either one is late. Find out which one before you change anything.
- Leave headroom. A plan that uses the whole budget will miss as soon as anything else happens on the machine.
- Most spikes come from sudden work, such as loading a file or creating many objects at once. Spread that work over several frames.
