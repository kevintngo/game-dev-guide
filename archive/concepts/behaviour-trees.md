---
title: Behaviour trees
summary: Build decisions from small tasks, checked from the top.
topic: systems-and-simulation
order: 6
caption: >-
  A guard patrols a floor while a visitor walks a loop that passes in and out of the ring that
  marks how far the guard can see. The board behind them is the guard's behaviour tree. On every
  tick a red frame runs down from the root. It asks "Visitor seen?", then "Noise heard?", and
  stops at the first branch that answers yes, or at Patrol when both answer no. The chosen task
  stands out from the board, is marked as running, and the guard carries it out.
prompt: >-
  Drive the guard with a behaviour tree whose root is a selector that tries its children in
  order. First a sequence of "player within 8 metres and in line of sight" then "chase", next a
  sequence of "noise heard in the last 5 seconds" then "walk to the noise and look around for 2
  seconds", and last "patrol between the waypoints". Tick the tree 5 times a second, have every
  node return success, failure or running, and keep shared facts such as the last noise position
  in one shared store, known as a blackboard. Lose sight of the player only beyond 10 metres, so
  the guard does not flicker between branches.
related: [state-machines, steering-behaviours, pathfinding]
---

## How it works

A behaviour tree writes down what a character should do as a tree of small nodes. The leaves do the real work. A condition asks a question, such as "can I see the visitor?". An action carries out a task, such as "chase". The nodes above them only decide which leaves get to run.

Several times a second the tree is run again from the root. One run is called a tick. Every node answers with one of three words: success, failure or running. Two kinds of parent node do most of the deciding:

- A selector tries its children from left to right and stops at the first one that does not fail. It means "do the first of these that works".
- A sequence runs its children from left to right and stops at the first one that fails. It means "do all of these, in this order".

Every tick starts at the top, so the branches on the left have priority. The guard patrols only when nothing more urgent is true, and drops the patrol the moment the visitor comes into view.

## Where you use it

- Enemies and companions: guards, soldiers, animals.
- Boss fights, with one branch for each phase.
- Townspeople who follow a daily routine.
- Any choice with clear priorities: flee when hurt, otherwise fight, otherwise wander.
- Shared behaviour, such as a "find cover" branch that is written once and placed in many trees.

## Watch out for

- Order is priority. A branch too far to the right never gets a turn, and one too far to the left interrupts everything.
- A condition that sits on the edge of its range flips on and off, and the character dithers. Add [hysteresis](../../glossary/#hysteresis): notice at 8 metres, give up at 10.
- A task that is interrupted leaves things half done. Give every action a clean-up step that runs when it is dropped.
- Ticking a large tree for every character on every [frame](../../glossary/#frame) is wasteful. A few ticks a second is enough, spread over several frames.
- Keep the leaves small. A leaf that makes its own choices hides them from the tree.
- For a handful of states with strict rules, such as a player character, a state machine is simpler.
