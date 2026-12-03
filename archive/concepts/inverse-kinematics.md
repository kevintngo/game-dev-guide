---
title: Inverse kinematics
summary: Say where the hand should go and solve the joints.
topic: animation
order: 3
caption: >-
  An arm with two bones hangs from a fixed shoulder and follows a ball that travels round a loop.
  Only the position of the ball is given, and the shoulder and elbow angles are worked out from
  it. A dotted circle marks how far the arm can reach. When the ball leaves the circle, the arm
  straightens toward it and a label says it is out of reach.
prompt: >-
  Use two-bone inverse kinematics to put the character's hand on a target. Solve the elbow angle
  with the law of cosines from the two bone lengths and the distance from the shoulder to the
  target, and use a pole target to choose which way the elbow bends. Clamp the target to 99
  percent of the arm's full length, and blend the result in over 0.2 seconds.
related: [skeletal-animation, animation-blending, transform-hierarchy]
---

## How it works

Normal animation works from the body outward. Set the shoulder angle, then the elbow angle, and the hand ends up wherever those put it. Inverse kinematics, or <abbr title="inverse kinematics">IK</abbr>, runs the other way. You say where the hand should be, and the game works out the joint angles that put it there.

For a limb with two [bones](../../glossary/#bone) there is an exact answer. The shoulder, the elbow and the target make a triangle. Two sides are the bone lengths, and the third is the distance from the shoulder to the target. With all three sides known, a rule from geometry called the law of cosines gives every angle in the triangle. The triangle can fold to either side, so you also choose which way the elbow bends. If the target is further away than both bones together, no triangle fits, and the best the arm can do is point straight at it.

## Where you use it

- Feet on stairs and slopes: find the ground under each foot with a [raycast](../../glossary/#raycast) and put the foot on it.
- Hands that hold a door handle, a ladder rung, a steering wheel or the grip of a weapon.
- Heads and eyes that turn to look at something.
- Robot arms, cranes and the legs of spiders, which step wherever the ground is.
- Animation tools, where an artist drags a hand and the arm follows.

## Watch out for

- A fully straight limb snaps and jitters when the target moves in and out of reach. Stop the target a little short of full length.
- The elbow can flip to the other side as the target moves around the shoulder. Give it a steady hint for the bend direction, often called a pole target.
- A limb that is solved from nothing looks stiff. Start from the animated pose and blend the solved pose on top, only as far as needed.
- A target that jumps makes the limb jump. Smooth the target's movement first.
- Longer chains, such as a spine or a tail, have many possible answers. They need a solver that works in small steps and repeats until the tip is close enough.
