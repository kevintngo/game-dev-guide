export interface GlossaryEntry {
  id: string;
  term: string;
  /** The words behind an abbreviation, when the term is one. */
  expansion?: string;
  definition: string;
  /** Id of the concept page whose demo shows this term. Every term has one, so every term has a picture. */
  concept: string;
}

/**
 * Plain-language definitions for the words the concept pages use. A word belongs here only when
 * a page links to it. The glossary page sorts them by term.
 */
export const glossary: readonly GlossaryEntry[] = [
  {
    id: 'amplitude',
    term: 'Amplitude',
    definition:
      'How tall a wave or a layer of noise is. A high amplitude makes big hills. A low one makes small bumps.',
    concept: 'procedural-terrain',
  },
  {
    id: 'bounding-volume',
    term: 'Bounding volume',
    definition:
      'A simple shape, usually a box or a sphere, that fully wraps an object. Quick tests use it in place of the detailed mesh.',
    concept: 'frustum-culling',
  },
  {
    id: 'collider',
    term: 'Collider',
    definition:
      'The simplified shape the physics engine uses for an object. It is often much simpler than the mesh you see.',
    concept: 'hitboxes-and-hurtboxes',
  },
  {
    id: 'cpu',
    term: 'CPU',
    expansion: 'Central processing unit',
    definition: 'The chip that runs the game logic and tells the graphics chip what to draw.',
    concept: 'frame-budget',
  },
  {
    id: 'delta-time',
    term: 'Delta time',
    definition: 'The length of the last frame, in seconds. At 60 frames per second it is about 0.0167.',
    concept: 'delta-time',
  },
  {
    id: 'dot-product',
    term: 'Dot product',
    definition:
      'One number that says how much two directions agree. For arrows of length one it is 1 when they point the same way, 0 at a right angle and -1 when they point in opposite ways.',
    concept: 'surface-normals',
  },
  {
    id: 'draw-call',
    term: 'Draw call',
    definition:
      'One instruction from the processor to the graphics chip: draw this mesh with this material. Each call has a setup cost, so fewer calls means a faster frame.',
    concept: 'instancing',
  },
  {
    id: 'euler-angles',
    term: 'Euler angles',
    definition: 'A rotation written as three turns, one around each of the X, Y and Z axes. Pronounced "oiler".',
    concept: 'quaternions',
  },
  {
    id: 'frame',
    term: 'Frame',
    definition:
      'One complete picture of the game. The game updates its state and draws a new frame many times a second.',
    concept: 'delta-time',
  },
  {
    id: 'frame-rate',
    term: 'Frame rate',
    definition: 'How many frames the game draws each second. It is often written as fps, for frames per second.',
    concept: 'delta-time',
  },
  {
    id: 'frequency',
    term: 'Frequency',
    definition:
      'How quickly a wave or a layer of noise changes over distance. A high frequency gives small, tightly packed features.',
    concept: 'procedural-terrain',
  },
  {
    id: 'frustum',
    term: 'Frustum',
    definition: 'The region of the world a camera can see. It is shaped like a pyramid with the tip cut off.',
    concept: 'frustum-culling',
  },
  {
    id: 'gimbal-lock',
    term: 'Gimbal lock',
    definition:
      'A failure of Euler angles. At certain angles two of the three axes line up, and one direction of rotation is lost.',
    concept: 'gimbal-lock',
  },
  {
    id: 'gpu',
    term: 'GPU',
    expansion: 'Graphics processing unit',
    definition:
      'The chip that draws the picture. It is very fast at doing the same small job for millions of pixels at once.',
    concept: 'fragment-shaders',
  },
  {
    id: 'heuristic',
    term: 'Heuristic',
    definition:
      'An educated guess used to steer a search. In pathfinding it is an estimate of the distance still left to the goal.',
    concept: 'pathfinding',
  },
  {
    id: 'hysteresis',
    term: 'Hysteresis',
    definition:
      'A small gap between the point where something switches on and the point where it switches back off. It stops flicker when a value sits right on the border.',
    concept: 'level-of-detail',
  },
  {
    id: 'local-space',
    term: 'Local space',
    definition: 'Positions and rotations measured from an object’s parent instead of from the centre of the world.',
    concept: 'transform-hierarchy',
  },
  {
    id: 'lod',
    term: 'LOD',
    expansion: 'Level of detail',
    definition: 'A set of simpler versions of a mesh, shown when the object is small on screen.',
    concept: 'level-of-detail',
  },
  {
    id: 'mesh',
    term: 'Mesh',
    definition: 'A 3D shape made of triangles. Each corner of a triangle is a vertex.',
    concept: 'level-of-detail',
  },
  {
    id: 'normal',
    term: 'Normal',
    definition: 'An arrow of length one that points straight out of a surface. It says which way the surface faces.',
    concept: 'surface-normals',
  },
  {
    id: 'octave',
    term: 'Octave',
    definition:
      'One layer of noise in a stack. Each octave usually has twice the frequency and half the amplitude of the one before.',
    concept: 'procedural-terrain',
  },
  {
    id: 'quaternion',
    term: 'Quaternion',
    definition:
      'A rotation stored as four numbers. It blends smoothly and has no gimbal lock. Pronounced "kwa-ter-nee-on".',
    concept: 'quaternions',
  },
  {
    id: 'shader',
    term: 'Shader',
    definition:
      'A small program that runs on the graphics chip. It decides where each vertex goes or what colour each pixel gets.',
    concept: 'fragment-shaders',
  },
  {
    id: 'slerp',
    term: 'Slerp',
    expansion: 'Spherical linear interpolation',
    definition: 'A blend between two rotations that follows the shortest arc at a steady speed.',
    concept: 'quaternions',
  },
  {
    id: 'texel',
    term: 'Texel',
    definition: 'One pixel of a texture. The word separates texture pixels from screen pixels.',
    concept: 'uv-mapping',
  },
  {
    id: 'texture',
    term: 'Texture',
    definition: 'An image applied to a mesh. It can hold colour, or data such as roughness or height.',
    concept: 'uv-mapping',
  },
  {
    id: 'transform',
    term: 'Transform',
    definition: 'The position, rotation and scale of an object.',
    concept: 'transform-hierarchy',
  },
  {
    id: 'tween',
    term: 'Tween',
    definition:
      'A short animation that moves a value from a start to an end over a set time. The word comes from "in between".',
    concept: 'easing',
  },
  {
    id: 'uv',
    term: 'UV coordinates',
    definition:
      'Two numbers stored on each vertex that point to a spot on a texture. U runs across the image and V runs up it, both from 0 to 1. The letters are axis names, like X and Y.',
    concept: 'uv-mapping',
  },
  {
    id: 'vertex',
    term: 'Vertex',
    definition: 'A corner point of a mesh. The plural is vertices.',
    concept: 'surface-normals',
  },
  {
    id: 'world-space',
    term: 'World space',
    definition: 'Positions and rotations measured from the centre of the whole scene.',
    concept: 'transform-hierarchy',
  },
  {
    id: 'accumulator',
    term: 'Accumulator',
    definition: 'A running total of time that has not been simulated yet. A fixed timestep takes equal slices from it.',
    concept: 'fixed-timestep',
  },
  {
    id: 'alpha-blending',
    term: 'Alpha blending',
    definition: 'Mixing a see-through pixel with the colour already drawn behind it.',
    concept: 'transparency-sorting',
  },
  {
    id: 'batching',
    term: 'Batching',
    definition: 'Joining many small draws into one, so the processor sends fewer draw calls.',
    concept: 'texture-atlases',
  },
  {
    id: 'billboard',
    term: 'Billboard',
    definition: 'A flat shape that turns to face the camera every frame.',
    concept: 'billboarding',
  },
  {
    id: 'broad-phase',
    term: 'Broad phase',
    definition:
      'The quick first pass of collision detection. It finds pairs of objects that might touch, so the exact test runs only on those.',
    concept: 'spatial-partitioning',
  },
  {
    id: 'clipping-planes',
    term: 'Clipping planes',
    definition:
      'The nearest and farthest distances a camera draws, called the near plane and the far plane. Anything outside them is cut away.',
    concept: 'frustum-culling',
  },
  {
    id: 'continuous-collision-detection',
    term: 'Continuous collision detection',
    expansion: 'Often shortened to CCD',
    definition:
      'Collision tests that check the whole path an object travels in a step, not only where it ends up. They stop fast objects from passing through thin walls.',
    concept: 'tunnelling',
  },
  {
    id: 'coyote-time',
    term: 'Coyote time',
    definition: 'A short window after running off a ledge in which a jump still counts.',
    concept: 'coyote-time',
  },
  {
    id: 'dead-zone',
    term: 'Dead zone',
    definition:
      'A range in which input or movement is ignored. A camera dead zone lets the player move a little before the camera follows. A stick dead zone ignores the tiny movements of a worn thumbstick.',
    concept: 'camera-dead-zone',
  },
  {
    id: 'decal',
    term: 'Decal',
    definition: 'A flat image laid over a surface, such as a bullet mark or a road marking.',
    concept: 'z-fighting',
  },
  {
    id: 'depth-buffer',
    term: 'Depth buffer',
    definition:
      'A hidden image that stores how far away each pixel is. A new pixel is drawn only if it is nearer than the one already stored. Also called the z-buffer.',
    concept: 'z-fighting',
  },
  {
    id: 'fixed-timestep',
    term: 'Fixed timestep',
    definition: 'Running the physics in equal slices of time, such as 1/60 of a second, whatever the frame rate is.',
    concept: 'fixed-timestep',
  },
  {
    id: 'fragment-shader',
    term: 'Fragment shader',
    definition:
      'A shader that runs once for each pixel a surface covers and decides its colour. Also called a pixel shader.',
    concept: 'fragment-shaders',
  },
  {
    id: 'garbage-collection',
    term: 'Garbage collection',
    definition:
      'The automatic clean-up of memory that is no longer used. It can pause the game for a moment when it runs.',
    concept: 'object-pooling',
  },
  {
    id: 'hit-stop',
    term: 'Hit stop',
    definition: 'A very short freeze when a hit lands, which makes the impact easy to see and feel.',
    concept: 'hit-stop',
  },
  {
    id: 'hurtbox',
    term: 'Hurtbox',
    definition: 'The area of a character that can take damage.',
    concept: 'hitboxes-and-hurtboxes',
  },
  {
    id: 'input-buffer',
    term: 'Input buffer',
    definition:
      'A short memory for button presses. A press made slightly too early is kept and used as soon as the action becomes possible.',
    concept: 'input-buffering',
  },
  {
    id: 'knockback',
    term: 'Knockback',
    definition: 'A push away from the thing that hit you.',
    concept: 'invincibility-frames',
  },
  {
    id: 'noise',
    term: 'Noise',
    definition:
      'Random values that change smoothly from place to place. It is the raw material for terrain, clouds and natural-looking motion.',
    concept: 'procedural-terrain',
  },
  {
    id: 'overdraw',
    term: 'Overdraw',
    definition: 'Shading the same pixel more than once in a frame. It is the main cost of large see-through effects.',
    concept: 'overdraw',
  },
  {
    id: 'peter-panning',
    term: 'Peter-panning',
    definition:
      'A shadow that has come loose from the object that casts it, so the object seems to float. It comes from too much shadow bias.',
    concept: 'shadow-acne',
  },
  {
    id: 'polygon-offset',
    term: 'Polygon offset',
    definition:
      'A setting that nudges a surface slightly toward or away from the camera in the depth buffer, without moving it in the world.',
    concept: 'z-fighting',
  },
  {
    id: 'screen-shake',
    term: 'Screen shake',
    definition: 'Shaking the camera for a moment to make an impact feel heavy.',
    concept: 'screen-shake',
  },
  {
    id: 'shadow-bias',
    term: 'Shadow bias',
    definition: 'A small offset used when reading a shadow map, so that a surface does not cast a shadow on itself.',
    concept: 'shadow-acne',
  },
  {
    id: 'shadow-map',
    term: 'Shadow map',
    definition:
      'An image of the depth of the scene as seen from a light. A pixel is in shadow if something is nearer to the light than it is.',
    concept: 'shadow-maps',
  },
  {
    id: 'sprite',
    term: 'Sprite',
    definition: 'A flat image drawn in the game, used for 2D characters, icons and particles.',
    concept: 'texture-atlases',
  },
  {
    id: 'sub-stepping',
    term: 'Sub-stepping',
    definition: 'Splitting one physics step into several smaller ones, so that fast objects move less in each.',
    concept: 'tunnelling',
  },
  {
    id: 'sweep-test',
    term: 'Sweep test',
    definition:
      'A collision test that moves a shape along a path and reports the first thing it touches. Also called a shape cast.',
    concept: 'tunnelling',
  },
  {
    id: 'texture-atlas',
    term: 'Texture atlas',
    definition: 'One large texture that holds many smaller images, so they can be drawn together.',
    concept: 'texture-atlases',
  },
  {
    id: 'trauma',
    term: 'Trauma',
    definition:
      'In screen shake, a value from 0 to 1 that rises with each hit and fades over time. The size of the shake is worked out from it.',
    concept: 'screen-shake',
  },
  {
    id: 'uniform',
    term: 'Uniform',
    definition:
      'A value passed into a shader that is the same for every pixel in a draw, such as the time or a colour.',
    concept: 'fragment-shaders',
  },
  {
    id: 'vertex-shader',
    term: 'Vertex shader',
    definition: 'A shader that runs once for each vertex and decides where it lands on the screen.',
    concept: 'fragment-shaders',
  },
  {
    id: 'emitter',
    term: 'Emitter',
    definition: 'The part of a particle system that creates new particles at a set rate, position and direction.',
    concept: 'particle-systems',
  },
];
