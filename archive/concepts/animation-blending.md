---
title: Animation blending
summary: Mix two moves to get every move in between.
topic: animation
order: 2
caption: >-
  Three jointed figures move on the spot. The left one plays a walk, the right one plays a run,
  and the middle one plays a mix of the two. A marker on the floor slides between them to show how
  much of each goes into the mix. As it moves toward the run, the middle figure leans further,
  lifts its knees higher and takes quicker steps.
prompt: >-
  Blend the walk and run clips by movement speed: weight 0 is the walk at 1.5 metres per second
  and weight 1 is the run at 5 metres per second. Read both clips at the same point in the stride
  so the same foot is down in each, and blend the playback rate along with the pose. When
  switching to an unrelated clip such as a jump, cross-fade over 0.2 seconds.
related: [skeletal-animation, root-motion, state-machines]
---

## How it works

An animation clip stores a pose for each moment: one rotation for every [bone](../../glossary/#bone). To blend two clips, take the pose from each and mix them joint by joint. With a weight of 0.3, every joint sits 30 percent of the way from its angle in the first clip to its angle in the second. Rotations are mixed with [slerp](../../glossary/#slerp) and positions with [lerp](../../glossary/#lerp).

Slide the weight from 0 to 1 over a short time and one move melts into the other. This is a cross-fade. It hides the jump you would see if the game cut straight from one clip to the next. Hold the weight somewhere in the middle and you get a move that nobody animated, such as a jog made from a walk and a run.

## Where you use it

- Movement at any speed from one walk clip and one run clip, driven by the stick or by the character's speed.
- Smooth changes between states: idle to walk, run to jump, fall to land.
- Leaning into turns by mixing a lean-left pose and a lean-right pose.
- Layers: play a reload or a wave on the arms while the legs keep running.
- Aiming: mix a look-up pose and a look-down pose by the angle of the camera.

## Watch out for

- The two clips must be in step. If the left foot is down in one and the right foot is down in the other, the mix shuffles on the spot. Line up the strides, and blend the time for one stride along with the pose.
- Very different moves blend into mush. Half a crouch and half a jump is neither. Blend between similar moves and cross-fade quickly between different ones.
- A blended stride covers a different distance from either clip, so the feet can slide over the ground. [Root motion](../../glossary/#root-motion) is one cure.
- A long cross-fade feels slow to respond. Between 0.1 and 0.3 seconds suits most changes.
- Every clip in the mix has to be read on every [frame](../../glossary/#frame). Many clips on many characters add up.
