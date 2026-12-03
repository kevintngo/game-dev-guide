---
title: Skeletal animation
summary: Move a few bones and the whole mesh follows.
topic: animation
order: 1
caption: >-
  A striped limb curls from side to side, with a chain of bones drawn inside it as red joints and
  purple lines. Only the bones are turned, and every vertex of the mesh follows the bones it is
  tied to. With two bones the limb folds at one sharp corner. With eight it bends in a smooth
  curve.
prompt: >-
  Animate the character with a skeleton, not by moving vertices one at a time. Build a hierarchy
  of bones, skin the mesh so that each vertex follows at most 4 bones with weights that add up to
  1, and play clips that store only bone rotations. Use 30 to 60 bones for a simple humanoid, and
  put the extra ones where the surface must bend smoothly, such as shoulders, elbows and knees.
related: [transform-hierarchy, animation-blending, inverse-kinematics]
---

## How it works

A character [mesh](../../glossary/#mesh) can have tens of thousands of vertices. Moving every [vertex](../../glossary/#vertex) by hand for every pose would take far too much work and far too much data. So the mesh gets a skeleton: a small tree of [bones](../../glossary/#bone). Each bone is a [transform](../../glossary/#transform) that is a child of the bone before it. Turn the shoulder, and the elbow, wrist and fingers go with it. The finished skeleton, with the handles an animator uses to pose it, is called a [rig](../../glossary/#rig).

Each vertex is tied to one or more bones, with a weight for each that says how closely it follows that bone. Setting this up is called [skinning](../../glossary/#skinning). A vertex in the middle of the forearm follows the forearm bone fully. A vertex at the elbow follows the upper arm and the forearm half and half, so the surface bends and does not tear. An animation then only has to store [keyframes](../../glossary/#keyframe) for the bones: how each one is turned at chosen moments. The graphics chip works out where every vertex ends up.

## Where you use it

- Characters and creatures: bodies, faces, hands, tails and wings.
- Soft things that bend, such as ropes, cables, cloaks and plants.
- Machines with moving parts, such as a robot arm or a crane.
- Sharing animations: every mesh skinned to the same skeleton can play the same walk.

## Watch out for

- Too few bones give sharp folds. Add bones where the surface must bend in a smooth curve.
- A joint that bends or twists a long way loses volume and pinches, like a bent drinking straw. Helper bones near the joint fix this.
- Most engines let a vertex follow 4 bones at most. Weights beyond that are dropped.
- One wrong weight makes a vertex follow the wrong bone, and a spike of mesh sticks out when the character moves. Test the weights in extreme poses.
- Every bone costs time on every [frame](../../glossary/#frame). Give distant characters a simpler skeleton, or update them less often.
