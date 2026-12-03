---
title: Cross product
summary: Find the direction at a right angle to two others.
topic: scenes-and-space
order: 6
caption: >-
  Two arrows, A and B, start from one point and span a flat plate. A third arrow, their cross
  product, stands at a right angle to both. As B sweeps round, the third arrow grows with the
  plate, shrinks to nothing when A and B line up, and flips to the other side when B crosses
  over. On the right, the same sum finds the normal of a tumbling triangle from two of its edges.
prompt: >-
  Compute each triangle's surface normal with a cross product: subtract the first corner from the
  other two to get two edges, take cross(edge1, edge2) and normalise the result. Keep the corner
  order the same for every triangle so all normals point out of the model. Skip any triangle
  whose cross product is shorter than 0.000001, because it has no area.
related: [dot-product, surface-normals, meshes]
---

## How it works

The cross product takes two directions and returns a third, at a right angle to both. If the two arrows lie flat on a table, the result points straight up from the table, or straight down into it.

Which of the two depends on the order. A crossed with B and B crossed with A point opposite ways. The length of the result equals the area of the plate that the two arrows span. It is longest when they are at a right angle and zero when they lie along the same line.

This is how a surface [normal](../../glossary/#normal) is found. Take two edges of a triangle, cross them, and scale the result to a length of one, which makes it a [unit vector](../../glossary/#unit-vector).

## Where you use it

- Surface normals for lighting, from two edges of each triangle.
- Building a full set of axes from one direction. Cross forward with up to get right, then cross right with forward to get an exact up.
- Left or right: cross your forward direction with the direction to a target. The sign of the upward part says which side the target is on.
- The axis to spin around when you want to turn one direction onto another.
- The area of a triangle: half the length of the cross product of two edges.

## Watch out for

- Order matters. Swap the two inputs and the result points the opposite way. Normals that point into the model make it look lit from the wrong side.
- Engines do not agree on which way the axes run. Check once with axes you know: right crossed with up gives forward in some engines and back in others.
- When the inputs are almost parallel the result is almost zero, and scaling it to a length of one gives nonsense. Test the length first.
- The result has a length of one only when both inputs do and they are at a right angle. Normalise it when you need a pure direction.
- The [dot product](../../glossary/#dot-product) answers a different question. It says how alike two directions are and gives a single number, not a direction.
