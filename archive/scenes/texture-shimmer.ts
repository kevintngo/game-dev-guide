import * as THREE from 'three';
import { matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const LENGTH = 96;
/** Where the floors start, just in front of the viewer. */
const NEAR_EDGE = 7;
const WIDTH = 3.2;
const GAP = 0.5;
/** One copy of the texture covers this many metres, and holds 8 stripes. */
const TILE = 1;
const SPEED = 1.4;
const POSTS = 8;

type Filter = 'none' | 'mipmaps' | 'anisotropic';

/**
 * Stripes along the floor in two flat colours. Every fourth row swaps the
 * colours, like the joints in a row of tiles, so there is fine detail both
 * across the floor and along it.
 */
function tileCanvas(first: number, second: number): HTMLCanvasElement {
  const cell = 32;
  const canvas = document.createElement('canvas');
  canvas.width = cell * 8;
  canvas.height = cell * 8;
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  context.fillStyle = new THREE.Color(first).getStyle();
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = new THREE.Color(second).getStyle();
  for (let row = 0; row < 8; row += 1) {
    for (let column = row % 4 === 3 ? 1 : 0; column < 8; column += 2) context.fillRect(column * cell, row * cell, cell, cell);
  }
  return canvas;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.06, elevation: 0.2, distance: 12, target: [0, 0.7, 0] },
  previewTime: 1,
  ground: false,
  controls: [
    {
      kind: 'choice',
      id: 'filter',
      label: 'Filtering on the right floor',
      value: 'anisotropic',
      options: [
        { value: 'none', label: 'None' },
        { value: 'mipmaps', label: 'Mipmaps' },
        { value: 'anisotropic', label: 'Mipmaps and anisotropic' },
      ],
    },
  ],
  readouts: [
    { id: 'filter', label: 'Right floor' },
    { id: 'result', label: 'Result' },
  ],

  setup({ scene, renderer, palette, text, readout, label }) {
    const canvas = tileCanvas(palette.clay, palette.purple);
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const createTexture = (filter: Filter): THREE.CanvasTexture => {
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(WIDTH / TILE, LENGTH / TILE);
      // Without mipmaps, each pixel on screen reads a single point of the full-size texture.
      texture.generateMipmaps = filter !== 'none';
      texture.minFilter = filter === 'none' ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
      // Three.js skips anisotropic filtering on textures that are magnified with the nearest filter.
      texture.magFilter = filter === 'none' ? THREE.NearestFilter : THREE.LinearFilter;
      texture.anisotropy = filter === 'anisotropic' ? maxAnisotropy : 1;
      return texture;
    };
    const textures: Record<Filter, THREE.CanvasTexture> = {
      none: createTexture('none'),
      mipmaps: createTexture('mipmaps'),
      anisotropic: createTexture('anisotropic'),
    };

    const createFloor = (x: number): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> => {
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, LENGTH), matte(palette.white, { map: textures.none }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(x, 0, NEAR_EDGE - LENGTH / 2);
      floor.receiveShadow = true;
      scene.add(floor);
      return floor;
    };
    const offset = (WIDTH + GAP) / 2;
    createFloor(-offset);
    const filtered = createFloor(offset);

    const median = new THREE.Mesh(new THREE.BoxGeometry(GAP, 0.16, LENGTH), matte(palette.stone));
    median.position.set(0, 0.08, NEAR_EDGE - LENGTH / 2);
    median.receiveShadow = true;
    scene.add(median);

    // Posts ride along with the pattern, so the floors read as ground moving under the viewer.
    const posts = Array.from({ length: POSTS }, () => {
      const post = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 16), matte(palette.neon)));
      scene.add(post);
      return post;
    });

    label('No filtering', new THREE.Vector3(-offset, 0, 2.2), [0, 0]);
    const filteredLabel = label('', new THREE.Vector3(offset, 0, 2.2), [0, 0]);

    const names: Record<Filter, string> = {
      none: 'No filtering',
      mipmaps: 'Mipmaps',
      anisotropic: `Mipmaps, ${maxAnisotropy}× anisotropic`,
    };
    const results: Record<Filter, string> = {
      none: 'Shimmer',
      mipmaps: 'Stable, but soft far away',
      anisotropic: 'Stable and sharp',
    };
    let travelled = 0;

    return {
      update(dt) {
        const choice = text('filter');
        const filter: Filter = choice === 'none' || choice === 'mipmaps' ? choice : 'anisotropic';
        filtered.material.map = textures[filter];

        travelled += dt * SPEED;
        for (const texture of Object.values(textures)) texture.offset.y = (travelled / TILE) % 1;
        posts.forEach((post, index) => {
          const along = (index * (LENGTH / POSTS) - travelled) % LENGTH;
          post.position.set(0, 0.66, NEAR_EDGE - ((along + LENGTH) % LENGTH));
        });

        filteredLabel.setText(names[filter]);
        readout('filter', names[filter]);
        readout('result', results[filter]);
      },
      dispose() {
        for (const texture of Object.values(textures)) texture.dispose();
      },
    };
  },
};

export default definition;
