---
title: Entity component system
summary: Things are ids, data lives in components, behaviour lives in systems.
topic: systems-and-simulation
order: 2
caption: >-
  A table lies on the floor. Each row is one entity, drawn as a numbered shape on the right. Each
  column is a component, and a raised tile means the entity has it. Two systems take turns to
  pass down the table. The frame of the Movement system covers the Position and Velocity columns,
  and only rows with both tiles slide. The Spin system reads one column, and only rows with a
  Spin tile turn. No system here reads the Health column, so it changes nothing.
prompt: >-
  Structure the game as an entity component system: entities are integer ids, components are
  plain data with no methods, and systems are functions that hold all the behaviour. Store each
  component type in its own packed array. Run the systems once per frame in a fixed order, each
  over every entity that has all the components it asks for: movement needs position and
  velocity, spin needs spin. Change what an entity does by adding or removing components while
  the game runs, and apply those changes after the current system has finished.
related: [game-loop, object-pooling, instancing]
---

## How it works

The usual way to build a game object is a class that holds both its data and its code, such as an enemy with a position and its own update function. An entity component system, often shortened to ECS, pulls these apart into three things:

- An entity is only an id, a number. It holds nothing itself.
- A component is a small piece of plain data attached to an entity: a position, a velocity, a health value.
- A system is a function that runs on every [frame](../../glossary/#frame) over all the entities that have a given set of components. The movement system asks for every entity with a position and a velocity, and adds one to the other.

What an entity is depends only on the components it has. Give a rock a velocity and it moves. Take the health away from an enemy and nothing can hurt it. No code changes in either case.

It is also fast. All the components of one kind sit side by side in memory, so a system reads straight through them, which is the pattern a [CPU](../../glossary/#cpu) handles best.

## Where you use it

- Games with thousands of similar things: bullets, particles, crowds, units in a strategy game.
- Objects that gain and lose abilities as they go, such as burning, frozen or poisoned.
- Games with many kinds of object that share behaviour in different mixes, where a family tree of classes gets tangled.
- Saving the game and sending it over a network, since the whole state is plain data.

## Watch out for

- Systems run in a fixed order, and the order matters. Movement before collision gives a different result from collision before movement. Write the order down.
- Keep code out of components. Once they have functions of their own, you are back to classes.
- Adding or removing a component while a system loops over the entities can skip one or visit one twice. Queue the change and apply it when the system has finished.
- Systems cannot call each other directly. Pass messages through a component, such as a "damaged" marker that the next system looks for.
- For a small game with a few dozen objects it is more structure than you need. Plain objects are easier to read and to debug.
