import * as THREE from 'three';
import { addEdges, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition, LabelHandle } from '../kit/types.ts';

/** The scene plays at quarter speed, so a delay of a fifth of a second is easy to follow. */
const PLAYBACK = 0.25;
const SLOT_WIDTH = 0.7;
const FIRST_SLOT_X = -4.9;
const START_SLOT = 1;
const WIRE = { from: -1.6, to: 3.45, y: 0.4 };
const SERVER_X = 3.9;
const PAD = { x: -3.5, z: 2.8 };
const LEAD = 0.3;
const GAP = 0.5;
const SLIDE = 0.07;
const KEY_HOLD = 0.1;

/** The scripted player: one press every half second, left or right. The server refuses the fifth. */
const PRESSES = [1, 1, -1, 1, 1, -1, -1].map((step, index) => ({
  step,
  time: LEAD + index * GAP,
  accepted: index !== 4,
}));
const CYCLE = LEAD + PRESSES.length * GAP + 0.4;

interface Lane {
  id: string;
  predicted: boolean;
  body: THREE.Group;
  request: THREE.Mesh;
  answer: THREE.Mesh;
  refusal: THREE.Mesh;
  status: LabelHandle;
  requestLabel: LabelHandle;
  answerLabel: LabelHandle;
}

/** Which slot the character stands on, `time` seconds into the script. */
function slotAt(time: number, predicted: boolean, delay: number): number {
  let slot = START_SLOT;
  for (const press of PRESSES) {
    const sinceAnswer = time - press.time - delay;
    if (predicted) {
      // Move with the press. If the server says no, move back when its answer arrives.
      slot += press.step * smoothstep((time - press.time) / SLIDE);
      if (!press.accepted) slot -= press.step * smoothstep(sinceAnswer / SLIDE);
    } else if (press.accepted) {
      slot += press.step * smoothstep(sinceAnswer / SLIDE);
    }
  }
  return slot;
}

function createCharacter(color: number, ink: number): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.5), matte(color));
  body.position.y = 0.4;
  addEdges(body, ink, 0.6);
  group.add(body);
  for (const x of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.04), matte(ink));
    eye.position.set(x, 0.56, 0.26);
    group.add(eye);
  }
  return solid(group);
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.22, elevation: 0.72, distance: 14, target: [-0.5, 0.4, 0.2] },
  previewTime: 3.5,
  controls: [
    {
      kind: 'range',
      id: 'delay',
      label: 'Delay there and back',
      min: 0,
      max: 400,
      step: 20,
      value: 200,
      format: (value) => `${value} ms`,
      describe: (value) => `${value} milliseconds`,
    },
  ],
  readouts: [
    { id: 'plain', label: 'Delay you feel, without' },
    { id: 'predicted', label: 'Delay you feel, with' },
    { id: 'speed', label: 'Playback' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const createLane = (id: string, z: number, predicted: boolean, title: string): Lane => {
      // The player's screen: a short track with five places to stand.
      const slab = solid(new THREE.Mesh(new THREE.BoxGeometry(SLOT_WIDTH * 4 + 0.9, 0.1, 0.9), matte(palette.clay)));
      slab.position.set(FIRST_SLOT_X + SLOT_WIDTH * 2, 0.05, z);
      addEdges(slab, palette.ink, 0.5);
      scene.add(slab);
      for (let slot = 0; slot < 5; slot += 1) {
        const mark = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.5), matte(palette.stone));
        mark.position.set(FIRST_SLOT_X + slot * SLOT_WIDTH, 0.105, z);
        mark.receiveShadow = true;
        scene.add(mark);
      }
      const body = createCharacter(predicted ? palette.purple : palette.sky, palette.ink);
      body.position.set(FIRST_SLOT_X, 0.1, z);
      const head = new THREE.Object3D();
      head.position.y = 0.9;
      body.add(head);
      scene.add(body);

      // The wire and the server at its far end.
      const post = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, WIRE.y, 10), matte(palette.ink)));
      post.position.set(WIRE.from, WIRE.y / 2, z);
      const wire = staticLine([new THREE.Vector3(WIRE.from, WIRE.y, z), new THREE.Vector3(WIRE.to, WIRE.y, z)], palette.ink, {
        width: 2,
      });
      const server = solid(new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.9), matte(palette.stone)));
      server.position.set(SERVER_X, 0.7, z);
      addEdges(server, palette.ink, 0.5);
      for (const y of [0.25, 0.45]) {
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.02), matte(palette.ink));
        slot.position.set(0, y, 0.46);
        server.add(slot);
      }
      scene.add(post, wire, server);

      // Messages on the wire: the press going out, and the answer or the refusal coming back.
      const request = solid(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), matte(palette.yellow)));
      addEdges(request, palette.ink, 0.6);
      const answer = solid(new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), matte(palette.neon)));
      const refusal = solid(new THREE.Mesh(new THREE.OctahedronGeometry(0.2), matte(palette.red)));
      for (const message of [request, answer, refusal]) {
        message.position.set(WIRE.from, WIRE.y, z);
        scene.add(message);
      }

      label(title, new THREE.Vector3(0.95, 0, z), [0, 22]);
      label('Server', new THREE.Vector3(SERVER_X, 1.4, z), [0, -8]);
      return {
        id,
        predicted,
        body,
        request,
        answer,
        refusal,
        status: label('', head, [0, -8]),
        requestLabel: label('Press', request, [0, -14]),
        answerLabel: label('Answer', answer, [0, -14]),
      };
    };

    const lanes = [
      createLane('plain', -2.1, false, 'Without prediction'),
      createLane('predicted', 1, true, 'With prediction'),
    ];

    // One pair of buttons drives both lanes.
    const pad = solid(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.7), matte(palette.stone)));
    pad.position.set(PAD.x, 0.08, PAD.z);
    addEdges(pad, palette.ink, 0.5);
    scene.add(pad);
    label('Player presses', new THREE.Vector3(PAD.x, 0, PAD.z + 0.35), [0, 28]);
    const keys = [-1, 1].map((step) => {
      const cap = solid(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), matte(palette.clay)));
      addEdges(cap, palette.ink, 0.6);
      const points = [new THREE.Vector2(-0.09 * step, -0.11), new THREE.Vector2(0.11 * step, 0), new THREE.Vector2(-0.09 * step, 0.11)];
      const arrow = new THREE.Mesh(
        new THREE.ShapeGeometry(new THREE.Shape(points)),
        new THREE.MeshBasicMaterial({ color: palette.ink, side: THREE.DoubleSide }),
      );
      arrow.rotation.x = -Math.PI / 2;
      arrow.position.y = 0.072;
      cap.add(arrow);
      cap.position.set(PAD.x + step * 0.32, 0.23, PAD.z);
      scene.add(cap);
      return { step, cap };
    });

    let clock = 0;

    return {
      update(dt) {
        clock = (clock + dt * PLAYBACK) % CYCLE;
        const delay = number('delay') / 1000;
        const oneWay = delay / 2;

        // The newest press, and how long ago it happened.
        const index = Math.floor((clock - LEAD) / GAP);
        const press = index >= 0 ? PRESSES[Math.min(index, PRESSES.length - 1)] : undefined;
        const age = press ? clock - press.time : 0;
        const accepted = press?.accepted ?? true;
        const going = press !== undefined && age < oneWay;
        const returning = press !== undefined && age >= oneWay && age < delay;

        for (const lane of lanes) {
          lane.body.position.x = FIRST_SLOT_X + slotAt(clock, lane.predicted, delay) * SLOT_WIDTH;

          const span = WIRE.to - WIRE.from;
          lane.request.visible = going;
          lane.answer.visible = returning && accepted;
          lane.refusal.visible = returning && !accepted;
          if (going) lane.request.position.x = WIRE.from + span * (age / oneWay);
          if (returning) {
            const x = WIRE.to - span * ((age - oneWay) / oneWay);
            lane.answer.position.x = x;
            lane.refusal.position.x = x;
          }
          lane.requestLabel.setVisible(going);
          lane.answerLabel.setText(accepted ? 'Answer' : 'Answer: no');
          lane.answerLabel.setVisible(returning);

          let status = '';
          if (press && age < delay) status = lane.predicted ? 'Moved at once' : 'Waiting';
          else if (press && accepted) status = lane.predicted ? 'Confirmed' : delay > 0 ? 'Moved late' : 'Moved';
          else if (press) status = lane.predicted ? 'Corrected' : 'Refused';
          lane.status.setText(status);
          lane.status.setVisible(status !== '');
        }

        for (const key of keys) {
          const down = press !== undefined && age < KEY_HOLD && press.step === key.step;
          key.cap.position.y = down ? 0.18 : 0.23;
        }

        readout('plain', `${Math.round(delay * 1000)} ms`);
        readout('predicted', '0 ms');
        readout('speed', 'Quarter speed');
      },
    };
  },
};

export default definition;
