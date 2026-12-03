---
title: UV mapping
summary: Unfold a 3D shape flat so a 2D image can wrap it.
topic: light-and-surfaces
order: 4
caption: >-
  A cube unfolds into a flat cross and folds back up. The flat shape is its UV layout: every face
  gets its own area of the image. Drag the slider to stop halfway and see which part of the
  picture lands on which face.
prompt: >-
  Give every mesh a clean UV layout: unwrap it into islands with the seams hidden along hard
  edges, keep the texel density even so no part looks blurry, leave a few pixels of padding
  between islands, and keep every island inside the 0 to 1 square. Add a second UV set with no
  overlaps for baked lighting.
related: [pbr-materials, surface-normals]
---

## How it works

A [texture](../../glossary/#texture) is a flat image. A [mesh](../../glossary/#mesh) is a 3D shape. UV mapping is the link between the two. Every [vertex](../../glossary/#vertex) stores two extra numbers, called U and V, that point to a spot on the image. U runs from left to right and V runs from bottom to top, both from 0 to 1.

Making that link is called unwrapping. You cut the mesh along seams and flatten it, like opening a cardboard box back into a flat sheet. Each flattened piece is called an island.

## Where you use it

- Every textured model: characters, props, buildings.
- Texture atlases, where many objects share one large image.
- A second UV set for baked lighting, where no two islands may overlap.
- Scrolling the UV values over time to fake flowing water or a moving belt.

## Watch out for

- If a flat island is squeezed compared with its 3D face, the image stretches there.
- Seams show as lines where the two sides do not match. Hide them along edges and at the back of the model.
- Islands that touch let their colours bleed into each other when the object is far away. Leave a gap.
- Generated models are unwrapped by a program, and the quality varies. Check the layout before you paint on it.
