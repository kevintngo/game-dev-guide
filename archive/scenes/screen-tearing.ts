import * as THREE from 'three';
import { clamp, matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const SCREEN = { width: 7, height: 3.4, bottom: 0.75 };
const TOP = SCREEN.bottom + SCREEN.height;
const ROWS = 60;
const BARS = 5;
const REFRESH = 60;
/** Seconds on the page for one pass down the screen, and the pause before the next pass. */
const SCAN = 1.3;
const HOLD = 0.5;
/** How fast the bars slide, in bar spacings per second of game time. */
const SPEED = 14;
/** The game's frames are ready part of the way through a pass, not exactly at the top. */
const PHASE = 0.4;
const MARKERS = 4;

/** The newest game frame that is ready at a given time. */
function frameAt(time: number, rate: number): number {
  return Math.floor(time * rate - PHASE);
}

/** How far the bars had slid when a frame was drawn. */
function slideOf(frame: number, rate: number): number {
  return (SPEED * (frame + PHASE)) / rate;
}

function cssColour(colour: number): string {
  return `#${colour.toString(16).padStart(6, '0')}`;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.32, elevation: 0.16, distance: 11.5, target: [0.25, 2.2, 0] },
  previewTime: 1,
  controls: [
    { kind: 'toggle', id: 'vsync', label: 'V-sync', value: false },
    {
      kind: 'range',
      id: 'rate',
      label: 'Game frame rate',
      min: 30,
      max: 144,
      step: 6,
      value: 90,
      format: (value) => `${value} fps`,
      describe: (value) => `${value} frames per second`,
    },
  ],
  readouts: [
    { id: 'tears', label: 'Tears per second' },
    { id: 'wait', label: 'Wait added by v-sync' },
    { id: 'speed', label: 'Playback' },
  ],

  setup({ scene, palette, flag, number, readout, label }) {
    // The monitor: a frame on a stand, with a blank panel that the picture is painted over.
    const frame = new THREE.Mesh(new THREE.BoxGeometry(SCREEN.width + 0.36, SCREEN.height + 0.36, 0.2), matte(palette.ink));
    frame.position.set(0, SCREEN.bottom + SCREEN.height / 2, -0.11);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.5, SCREEN.bottom, 0.2), matte(palette.ink));
    neck.position.set(0, SCREEN.bottom / 2, -0.25);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1), matte(palette.ink));
    foot.position.set(0, 0.05, -0.15);
    const blank = new THREE.Mesh(
      new THREE.PlaneGeometry(SCREEN.width, SCREEN.height),
      new THREE.MeshBasicMaterial({ color: palette.stone }),
    );
    blank.position.y = SCREEN.bottom + SCREEN.height / 2;
    scene.add(solid(frame), solid(neck), solid(foot), blank);

    // One upright bar and the gap beside it. The texture repeats across the screen.
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 4;
    const paint = canvas.getContext('2d');
    if (paint) {
      paint.fillStyle = cssColour(palette.clay);
      paint.fillRect(0, 0, 128, 4);
      paint.fillStyle = cssColour(palette.purple);
      paint.fillRect(0, 0, 52, 4);
    }
    const bars = new THREE.CanvasTexture(canvas);
    bars.wrapS = THREE.RepeatWrapping;
    bars.magFilter = THREE.NearestFilter;
    bars.minFilter = THREE.LinearFilter;
    bars.generateMipmaps = false;
    bars.colorSpace = THREE.SRGBColorSpace;

    // The picture is a stack of thin rows. Each row can show a different game frame.
    const positions = new Float32Array(ROWS * 12);
    const coords = new THREE.BufferAttribute(new Float32Array(ROWS * 8), 2);
    coords.setUsage(THREE.DynamicDrawUsage);
    const indices: number[] = [];
    const rowHeight = SCREEN.height / ROWS;
    for (let row = 0; row < ROWS; row += 1) {
      const y = TOP - row * rowHeight;
      const half = SCREEN.width / 2;
      positions.set([-half, y, 0, half, y, 0, half, y - rowHeight, 0, -half, y - rowHeight, 0], row * 12);
      const first = row * 4;
      indices.push(first, first + 3, first + 2, first, first + 2, first + 1);
      for (let corner = 0; corner < 4; corner += 1) coords.setY(first + corner, 0.5);
    }
    const rows = new THREE.BufferGeometry();
    rows.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    rows.setAttribute('uv', coords);
    rows.setIndex(indices);
    const picture = new THREE.Mesh(rows, new THREE.MeshBasicMaterial({ map: bars, side: THREE.DoubleSide }));
    picture.position.z = 0.006;
    scene.add(picture);

    // The scan line, with a pointer beside the screen.
    const scanLine = new THREE.Mesh(new THREE.BoxGeometry(SCREEN.width, 0.04, 0.012), new THREE.MeshBasicMaterial({ color: palette.ink }));
    scanLine.position.z = 0.02;
    const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 16), matte(palette.ink));
    pointer.rotation.z = -Math.PI / 2;
    pointer.position.set(-SCREEN.width / 2 - 0.45, 0, 0.05);
    scene.add(scanLine, pointer);
    label('Scan line', pointer, [-4, -14]);

    // A marker at each height where the game swapped in a new frame during this pass.
    const markers = Array.from({ length: MARKERS }, () => {
      const marker = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 16), matte(palette.red));
      marker.rotation.z = Math.PI / 2;
      marker.position.set(SCREEN.width / 2 + 0.45, 0, 0.05);
      scene.add(marker);
      return marker;
    });
    const newest = new THREE.Object3D();
    scene.add(newest);
    const swapLabel = label('New frame', newest, [4, -14]);
    const verdict = label('', new THREE.Vector3(0, 0, 0.9), [0, 30]);

    let clock = 0;

    return {
      update(dt) {
        clock += dt;
        const vsync = flag('vsync');
        const rate = number('rate');
        const pass = Math.floor(clock / (SCAN + HOLD));
        const progress = clamp((clock - pass * (SCAN + HOLD)) / SCAN, 0, 1);
        const passStart = pass / REFRESH;
        // With v-sync on, the game cannot show frames faster than the screen takes them.
        const pace = vsync ? Math.min(rate, REFRESH) : rate;

        // Paint the rows the scan has reached. Each row shows the frame that was ready when it was drawn.
        const painted = Math.min(ROWS, Math.floor(progress * ROWS));
        for (let row = 0; row < painted; row += 1) {
          const time = vsync ? passStart : (pass + (row + 0.5) / ROWS) / REFRESH;
          const slide = slideOf(frameAt(time, pace), pace) % 1;
          const first = row * 4;
          coords.setX(first, -slide);
          coords.setX(first + 1, BARS - slide);
          coords.setX(first + 2, BARS - slide);
          coords.setX(first + 3, -slide);
        }
        coords.needsUpdate = true;
        rows.setDrawRange(0, painted * 6);

        const scanY = TOP - progress * SCREEN.height;
        scanLine.position.y = scanY;
        pointer.position.y = scanY;

        // Find the swaps in this pass. Without v-sync they land wherever the scan happens to be.
        let count = 0;
        if (vsync) {
          if (frameAt(passStart, pace) !== frameAt(passStart - 1 / REFRESH, pace)) {
            markers[0]?.position.setY(TOP);
            count = 1;
          }
        } else {
          for (let next = Math.ceil(passStart * rate - PHASE); count < MARKERS; next += 1) {
            const down = ((next + PHASE) / rate) * REFRESH - pass;
            if (down >= progress) break;
            markers[count]?.position.setY(TOP - down * SCREEN.height);
            count += 1;
          }
        }
        for (let i = 0; i < markers.length; i += 1) {
          const marker = markers[i];
          if (marker) marker.visible = i < count;
        }
        const last = markers[count - 1];
        if (last) newest.position.copy(last.position);
        swapLabel.setVisible(count > 0);
        verdict.setText(vsync ? 'V-sync on: no tears' : 'V-sync off: the picture tears');

        const wait = rate >= REFRESH ? `${((1 / REFRESH - 1 / rate) * 1000).toFixed(1)} ms` : 'Up to 16.7 ms';
        readout('tears', vsync ? '0' : String(rate));
        readout('wait', vsync ? wait : 'None');
        readout('speed', 'Slow motion');
      },
    };
  },
};

export default definition;
