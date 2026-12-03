---
title: Field of view
summary: How wide the camera sees, and how near and how far.
topic: scenes-and-space
order: 7
caption: >-
  A camera prop looks along a row of shapes. Lines mark the volume it can see, from the small
  near rectangle to the large far rectangle. Shapes inside the volume are solid and shapes
  outside are outlines, while two red blocks walk in and out of it. The monitor behind the camera
  shows the camera's own picture: a wider angle fits more shapes in and makes each one smaller.
prompt: >-
  Set up the game camera with a vertical field of view of 60 degrees, a near plane at 0.1 metres
  and a far plane at 500 metres. Widen the field of view to 72 degrees while the player sprints
  and ease back over 0.3 seconds. Add a field of view option from 50 to 90 degrees to the
  settings menu.
related: [frustum-culling, z-fighting, camera-smoothing]
---

## How it works

A game camera sees a slice of the world shaped like a pyramid with its tip cut off. That shape is the [frustum](../../glossary/#frustum), and three numbers set it.

The field of view is the angle of the lens. A wide angle takes in more of the scene, so everything in the picture gets smaller. A narrow angle works like a zoom. The demo measures the angle from side to side. Many engines measure it from top to bottom, so check which one yours means.

The other two numbers are distances. Nothing closer than the near plane is drawn, and nothing beyond the far plane is drawn. A shape that crosses either plane is cut off along it. The two are called the [clipping planes](../../glossary/#clipping-planes).

## Where you use it

- Setting the feel of a game. About 60 degrees from top to bottom is calm. A wider view feels faster and shows more of what is around the player.
- Zoom, such as a scope or a pair of binoculars: narrow the angle and leave the camera where it is.
- A sense of speed: widen the angle by a few degrees during a sprint or a boost.
- A setting for players. A narrow view on a large screen makes some people feel sick.
- Draw distance: the far plane decides how far the world reaches. Fog hides the cut.

## Watch out for

- A very wide angle stretches shapes near the edges of the picture and makes distant things tiny.
- A near plane that sits too far out cuts holes in walls and in the player's own hands when the camera gets close.
- A near plane that sits very close, with a far plane a long way off, spreads the [depth buffer](../../glossary/#depth-buffer) too thin, and distant surfaces flicker. Push the near plane out before you pull the far plane in.
- Screens come in different shapes. If the angle is fixed from top to bottom, a wider screen sees more at the sides. Test on a wide screen and on a tall one.
- Aiming feels faster when the view is zoomed in. Lower the look speed by the same ratio as the zoom.
