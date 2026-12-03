import * as THREE from 'three';
import { addEdges, damp, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** The trigger and the solid box have the same size. */
const SIZE = { x: 1.8, y: 1.5, z: 1.8 };
const LINE_Z = -0.8;
const TRIGGER_X = 2.1;
const SOLID_X = -2.6;
const WALL_Z = -2.1;
const DOOR = { width: 1.6, height: 1.8 };
const BODY_WIDTH = 0.6;
const SPEED = 2;
const START = 5.2;
const NOTE_TIME = 1;

/** The corners of a box, drawn as thick lines. */
function outline(color: number): THREE.Group {
  const group = new THREE.Group();
  const x = SIZE.x / 2;
  const z = SIZE.z / 2;
  const loop = (y: number): THREE.Vector3[] =>
    [[-x, -z], [x, -z], [x, z], [-x, z], [-x, -z]].map(([px, pz]) => new THREE.Vector3(px, y, pz));
  group.add(staticLine(loop(0.02), color, { width: 2.5 }), staticLine(loop(SIZE.y), color, { width: 2.5 }));
  for (const corner of loop(0).slice(0, 4)) {
    group.add(staticLine([corner.clone().setY(0.02), corner.clone().setY(SIZE.y)], color, { width: 2.5 }));
  }
  return group;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.32, elevation: 0.48, distance: 12.5, target: [0, 1, -0.6] },
  previewTime: 2.3,
  controls: [{ kind: 'toggle', id: 'show', label: 'Show the volume', value: true }],
  readouts: [
    { id: 'inside', label: 'Inside' },
    { id: 'enters', label: 'Enter events' },
    { id: 'exits', label: 'Exit events' },
  ],

  setup({ scene, palette, flag, readout, label }) {
    // The patrol route runs straight through the trigger, and has to bend round the solid box.
    const bend = SOLID_X - SIZE.x / 2 - 0.2;
    const route = [
      [-4.9, LINE_Z],
      [bend - 0.2, LINE_Z],
      [bend, 0.7],
      [-bend + 2 * SOLID_X, 0.7],
      [-bend + 2 * SOLID_X + 0.2, LINE_Z],
      [4.7, LINE_Z],
    ].map(([x, z]) => new THREE.Vector3(x, 0.012, z));
    scene.add(staticLine(route, palette.inkSoft, { width: 2, dotted: true }));
    let routeLength = 0;
    route.forEach((point, index) => {
      const next = route[index + 1];
      if (next) routeLength += point.distanceTo(next);
    });

    // A solid collider: it blocks.
    const block = new THREE.Mesh(new THREE.BoxGeometry(SIZE.x, SIZE.y, SIZE.z).translate(0, SIZE.y / 2, 0), matte(palette.stone));
    block.position.set(SOLID_X, 0, LINE_Z);
    scene.add(solid(block));
    const blockOutline = outline(palette.blue);
    blockOutline.scale.setScalar(1.015);
    block.add(blockOutline);
    label('Solid collider', new THREE.Vector3(SOLID_X, SIZE.y, LINE_Z), [0, -10]);

    // A trigger volume: the same box, but it only reports.
    const volume = outline(palette.blue);
    volume.position.set(TRIGGER_X, 0, LINE_Z);
    const fillMaterial = new THREE.MeshBasicMaterial({ color: palette.blue, transparent: true, opacity: 0.1, depthWrite: false });
    const fill = new THREE.Mesh(new THREE.BoxGeometry(SIZE.x, SIZE.y, SIZE.z).translate(0, SIZE.y / 2, 0), fillMaterial);
    volume.add(fill);
    scene.add(volume);
    const volumeLabel = label('Trigger volume', new THREE.Vector3(TRIGGER_X, SIZE.y, LINE_Z), [0, -10]);

    // A wall with a doorway behind the trigger, a sliding door and a lamp.
    const wallMaterial = matte(palette.clay);
    const addWall = (x: number, y: number, width: number, height: number): void => {
      const part = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.3), wallMaterial);
      part.position.set(x, y, WALL_Z);
      addEdges(part, palette.ink, 0.5);
      scene.add(solid(part));
    };
    const side = DOOR.width + 0.2;
    addWall(TRIGGER_X - (DOOR.width + side) / 2, 1.15, side, 2.3);
    addWall(TRIGGER_X + (DOOR.width + side) / 2, 1.15, side, 2.3);
    addWall(TRIGGER_X, DOOR.height + 0.25, DOOR.width, 0.5);
    const door = new THREE.Mesh(new THREE.BoxGeometry(DOOR.width, DOOR.height, 0.1), matte(palette.purple));
    addEdges(door, palette.ink, 0.6);
    const lampMaterial = matte(palette.stone, { emissive: palette.yellow, emissiveIntensity: 0 });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.3), lampMaterial);
    lamp.position.set(TRIGGER_X, 2.45, WALL_Z);
    addEdges(lamp, palette.ink, 0.6);
    scene.add(solid(door), solid(lamp));
    const lampLabel = label('', lamp, [0, -16]);

    // The character faces along its own +Z axis.
    const walker = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(BODY_WIDTH, 0.9, 0.5).translate(0, 0.45, 0), matte(palette.red));
    addEdges(body, palette.ink, 0.6);
    walker.add(body);
    for (const x of [-0.13, 0.13]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.04), matte(palette.ink));
      eye.position.set(x, 0.66, 0.26);
      walker.add(eye);
    }
    const noteAnchor = new THREE.Object3D();
    noteAnchor.position.y = 1;
    walker.add(noteAnchor);
    scene.add(solid(walker));
    const note = label('', noteAnchor, [0, -6]);

    let travel = START;
    let heading = 0;
    let facing: number | null = null;
    let wasInside = false;
    let enters = 0;
    let exits = 0;
    let noteClock = 0;
    let open = 0;

    /** Put the character at a distance along the route, there and back again. */
    const place = (): void => {
      const lap = travel % (routeLength * 2);
      const forward = lap < routeLength;
      let left = forward ? lap : routeLength * 2 - lap;
      for (let i = 0; i < route.length - 1; i += 1) {
        const a = route[i];
        const b = route[i + 1];
        if (!a || !b) break;
        const length = a.distanceTo(b);
        if (left <= length || i === route.length - 2) {
          walker.position.lerpVectors(a, b, Math.min(1, left / length)).setY(0);
          heading = Math.atan2(b.x - a.x, b.z - a.z) + (forward ? 0 : Math.PI);
          return;
        }
        left -= length;
      }
    };

    return {
      update(dt) {
        travel += dt * SPEED;
        place();
        // Turn smoothly at the corners, by the shortest way round.
        const turn = facing === null ? 0 : Math.atan2(Math.sin(heading - facing), Math.cos(heading - facing));
        facing = facing === null ? heading : facing + turn * damp(12, dt);
        walker.rotation.y = facing;

        // The whole test: does the character's box overlap the volume?
        const reach = (BODY_WIDTH + SIZE.x) / 2;
        const inside = Math.abs(walker.position.x - TRIGGER_X) < reach && Math.abs(walker.position.z - LINE_Z) < reach;
        if (inside !== wasInside) {
          wasInside = inside;
          if (inside) enters += 1;
          else exits += 1;
          note.setText(inside ? 'Enter event' : 'Exit event');
          noteClock = NOTE_TIME;
        }
        noteClock = Math.max(0, noteClock - dt);
        note.setVisible(noteClock > 0);

        // The door and the lamp only listen to the events.
        open += ((inside ? 1 : 0) - open) * damp(7, dt);
        door.position.set(TRIGGER_X - open * (DOOR.width - 0.06), DOOR.height / 2, WALL_Z);
        lampMaterial.color.setHex(inside ? palette.yellow : palette.stone);
        lampMaterial.emissiveIntensity = inside ? 0.6 : 0;
        lampLabel.setText(inside ? 'Door open' : 'Door closed');

        const shown = flag('show');
        volume.visible = shown;
        volumeLabel.setVisible(shown);
        fillMaterial.opacity = inside ? 0.24 : 0.1;

        readout('inside', inside ? 'Yes' : 'No');
        readout('enters', String(enters));
        readout('exits', String(exits));
      },
    };
  },
};

export default definition;
