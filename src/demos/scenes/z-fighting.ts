import * as THREE from 'three';
import { addEdges, clamp, matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** Height of the table top that the decals lie on. */
const TOP = 1.15;
const PIVOT = 0.85;
const DECAL = 3.1;
/** A 24-bit depth buffer splits the view into this many depth steps. */
const DEPTH_STEPS = 2 ** 24;
/** Stripes per metre of depth in the drawn pattern. */
const BANDS = 8;

/**
 * Real z-fighting looks different on every graphics card, so the left decal
 * imitates it. Its shader drops stripes of pixels along lines of equal depth,
 * which is what a depth test does when it cannot tell two surfaces apart.
 * `cover` is the share of pixels the decal wins: one half when the surfaces
 * tie, all of them when the gap is wider than one depth step.
 */
function fightingMaterial(color: number, cover: { value: number }, pixelRatio: number): THREE.MeshStandardMaterial {
  const material = matte(color, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  // Each column of pixels gets its own shift, which gives the stripes their torn edge.
  const column = (6 * pixelRatio).toFixed(1);
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uCover'] = cover;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uCover;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float fightDepth = 1.0 / gl_FragCoord.w;
        float fightColumn = floor( gl_FragCoord.x / ${column} );
        float fightShift = fract( sin( fightColumn * 12.9898 ) * 43758.5453 );
        float fightBand = fract( fightDepth * ${BANDS.toFixed(1)} + fightShift * 0.6 );
        if ( fightBand >= uCover ) discard;`,
      );
  };
  return material;
}

const millimetres = (value: number): string =>
  `${value < 0.1 ? value.toFixed(3) : value < 10 ? value.toFixed(2) : value.toFixed(1)} mm`;
const nearPlane = (exponent: number): number => Number((10 ** exponent).toPrecision(1));

const definition: DemoDefinition = {
  camera: { azimuth: 0.28, elevation: 0.6, distance: 13.4, target: [0, 0.8, 0] },
  previewTime: 1.2,
  controls: [
    {
      kind: 'range',
      id: 'gap',
      label: 'Gap between the surfaces',
      min: 0,
      max: 10,
      step: 0.1,
      value: 0,
      format: (value) => `${value.toFixed(1)} mm`,
      describe: (value) => `${value.toFixed(1)} millimetres`,
    },
    {
      kind: 'range',
      id: 'near',
      label: 'Near plane',
      min: -3,
      max: 0,
      step: 0.5,
      value: -2,
      format: (value) => `${nearPlane(value)} m`,
      describe: (value) => `${nearPlane(value)} metres`,
    },
  ],
  readouts: [
    { id: 'state', label: 'Left decal' },
    { id: 'step', label: 'Smallest depth step here' },
  ],

  setup({ scene, camera, renderer, palette, number, readout, label }) {
    // A table that rocks on a post, so the view of the decals keeps changing.
    const post = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, PIVOT, 32), matte(palette.stone)));
    post.position.y = PIVOT / 2;
    scene.add(post);

    const table = new THREE.Group();
    table.position.y = PIVOT;
    scene.add(table);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(9.2, TOP - PIVOT, 4.4), matte(palette.clay));
    slab.position.y = (TOP - PIVOT) / 2;
    addEdges(slab, palette.ink, 0.5);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 6), matte(palette.neon, { flatShading: true }));
    cone.position.set(0, TOP - PIVOT + 0.45, -1.2);
    table.add(solid(slab), solid(cone));

    const cover = { value: 0.5 };
    const shape = new THREE.PlaneGeometry(DECAL, DECAL);
    // Both decals are drawn with a depth offset, so nothing here flickers by accident.
    const fighting = new THREE.Mesh(shape, fightingMaterial(palette.purple, cover, renderer.getPixelRatio()));
    const fixed = new THREE.Mesh(
      shape,
      matte(palette.purple, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    );
    for (const [decal, x] of [[fighting, -2.45], [fixed, 2.45]] as const) {
      decal.rotation.x = -Math.PI / 2;
      decal.position.set(x, TOP - PIVOT + 0.002, 0);
      decal.receiveShadow = true;
      table.add(decal);
    }

    const leftLabel = label('Same plane as the table', fighting, [0, -58]);
    label('Drawn with a depth offset: solid', fixed, [0, -58]);

    const centre = new THREE.Vector3();
    let clock = 0;

    return {
      update(dt) {
        clock += dt;
        table.rotation.x = Math.sin(clock * 0.8) * 0.05;
        table.rotation.z = Math.sin(clock * 0.57 + 1) * 0.035;

        const gap = number('gap');
        const near = 10 ** number('near');
        fighting.position.y = TOP - PIVOT + 0.002 + gap / 1000;

        // How far apart two depths must be, at this distance, for the depth buffer to tell them apart.
        const distance = fighting.getWorldPosition(centre).distanceTo(camera.position);
        const depthStep = ((distance * distance) / (near * DEPTH_STEPS)) * 1000;
        cover.value = clamp(0.5 + (0.5 * gap) / depthStep, 0.5, 1);

        const state = cover.value >= 1 ? 'Solid' : 'Flickering';
        const placed = gap === 0 ? 'Same plane as the table' : `Lifted ${gap.toFixed(1)} mm`;
        leftLabel.setText(`${placed}: ${state.toLowerCase()}`);
        readout('state', state);
        readout('step', millimetres(depthStep));
      },
    };
  },
};

export default definition;
