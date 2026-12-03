import * as THREE from 'three';
import { addEdges, clamp, matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** Texels along one side of the normal map. */
const SIZE = 256;
const BRICK = { width: 64, height: 32, mortar: 3, slope: 5 };
/** How strongly a slope in the height pattern tilts the stored direction. */
const STEEPNESS = 2;
const PANEL = 2.9;
const BASE = 0.4;
const SHIFT = -0.7;
const LAMP = { reachX: 3, reachY: 1.1, y: 1.95, z: 1, speed: 0.6 };

/** Height of a brick wall at one texel: 1 on the face of a brick, 0 in the mortar, a short slope between. */
function heightAt(x: number, y: number): number {
  const row = Math.floor((((y % SIZE) + SIZE) % SIZE) / BRICK.height);
  // Every second row is shifted by half a brick.
  const along = (((x + (row % 2) * (BRICK.width / 2)) % BRICK.width) + BRICK.width) % BRICK.width;
  const up = ((y % BRICK.height) + BRICK.height) % BRICK.height;
  const toEdge = Math.min(along, BRICK.width - along, up, BRICK.height - up);
  return clamp((toEdge - BRICK.mortar) / BRICK.slope, 0, 1);
}

/** Turn the height pattern into a normal map: each texel stores the way the surface leans there. */
function paintNormalMap(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  const image = context.createImageData(SIZE, SIZE);
  const direction = new THREE.Vector3();
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      // A surface that climbs to the right leans to the left. Canvas rows count downward, so up is y - 1.
      const climbRight = heightAt(x + 1, y) - heightAt(x - 1, y);
      const climbUp = heightAt(x, y - 1) - heightAt(x, y + 1);
      direction.set(-climbRight * STEEPNESS, -climbUp * STEEPNESS, 1).normalize();
      // Each part of the direction runs from -1 to 1. Store it as a colour from 0 to 255.
      image.data.set(
        [(direction.x * 0.5 + 0.5) * 255, (direction.y * 0.5 + 0.5) * 255, (direction.z * 0.5 + 0.5) * 255, 255],
        (y * SIZE + x) * 4,
      );
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.35, elevation: 0.2, distance: 11.5, target: [0.1, 1.65, 0] },
  previewTime: 1,
  controls: [
    { kind: 'toggle', id: 'wire', label: 'Show wireframe', value: false },
    {
      kind: 'range',
      id: 'strength',
      label: 'Bump strength',
      min: 0,
      max: 2,
      step: 0.1,
      value: 1,
      format: (value) => `${value.toFixed(1)}×`,
      describe: (value) => `${value.toFixed(1)} times`,
    },
  ],
  readouts: [
    { id: 'plain', label: 'Plain panel' },
    { id: 'mapped', label: 'Panel with a normal map' },
  ],

  setup({ scene, palette, lights, flag, number, readout, label }) {
    // Dim the stage lights, so the small lamp does most of the shading.
    lights.ambient.intensity = 0.55;
    lights.key.intensity = 0.3;
    lights.fill.intensity = 0;

    const canvas = paintNormalMap();
    // The map holds directions, not colours, so it keeps the default colour space.
    const normalMap = new THREE.CanvasTexture(canvas);
    const picture = new THREE.CanvasTexture(canvas);
    picture.colorSpace = THREE.SRGBColorSpace;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.6, BASE, 0.8), matte(palette.stone));
    plinth.position.set(0.1, BASE / 2, 0);
    addEdges(plinth, palette.ink, 0.5);
    scene.add(solid(plinth));

    // One shape for both panels: a flat square made of two triangles.
    const square = new THREE.PlaneGeometry(PANEL, PANEL);
    const triangles = (square.index?.count ?? 0) / 3;
    const surface = { side: THREE.DoubleSide, roughness: 0.6 } as const;
    const mappedMaterial = matte(palette.lilac, { ...surface, normalMap });
    const wireMaterial = new THREE.LineBasicMaterial({ color: palette.ink });
    const wires: THREE.LineSegments[] = [];

    const createPanel = (x: number, material: THREE.Material, name: string): void => {
      const panel = new THREE.Mesh(square, material);
      panel.position.set(x, BASE + PANEL / 2, 0);
      addEdges(panel, palette.ink, 0.7, 1);
      const wire = new THREE.LineSegments(new THREE.WireframeGeometry(square), wireMaterial);
      wires.push(wire);
      panel.add(wire);
      scene.add(solid(panel, true, false));
      label(name, new THREE.Vector3(x, BASE + PANEL + 0.1, 0), [0, -8]);
    };
    createPanel(SHIFT - 1.65, matte(palette.lilac, surface), 'Plain');
    createPanel(SHIFT + 1.65, mappedMaterial, 'With a normal map');

    // The map itself, shown as a picture. Its colours are the stored directions.
    const swatch = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.3),
      new THREE.MeshBasicMaterial({ map: picture, side: THREE.DoubleSide }),
    );
    swatch.position.set(3.6, BASE + 0.65, 0);
    addEdges(swatch, palette.ink, 0.7, 1);
    scene.add(swatch);
    label('The normal map', new THREE.Vector3(3.6, BASE + 1.4, 0), [0, -8]);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), new THREE.MeshBasicMaterial({ color: palette.yellow }));
    addEdges(lamp, palette.ink, 0.6);
    const glow = new THREE.PointLight(palette.white, 5.5, 0, 1);
    lamp.add(glow);
    scene.add(lamp);
    label('Lamp', lamp, [0, 36]);

    let angle = 0.6;

    return {
      update(dt) {
        // The lamp circles in front of both panels, close to them, so its light arrives at a low angle.
        angle += dt * LAMP.speed;
        lamp.position.set(SHIFT + Math.cos(angle) * LAMP.reachX, LAMP.y + Math.sin(angle) * LAMP.reachY, LAMP.z);

        mappedMaterial.normalScale.setScalar(number('strength'));
        for (const wire of wires) wire.visible = flag('wire');

        readout('plain', `${triangles} triangles`);
        readout('mapped', `${triangles} triangles`);
      },
    };
  },
};

export default definition;
