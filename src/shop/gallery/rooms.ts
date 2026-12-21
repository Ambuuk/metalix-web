import {
  BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh,
  LatheGeometry, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RepeatWrapping,
  SphereGeometry, SplineCurve, SRGBColorSpace, TorusGeometry, Vector2,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * The two places the showcase puts things in, so their size can be judged: a wall above a console table (metal
 * prints) and a desk (mouse pad). Everything is in metres and life-size; keep it that way when changing something.
 * Built in code, so there are no model or photo files to load.
 */

/** Height of the console's top. A print on a stand is placed here. */
export const CONSOLE_TOP = 0.76;

// The same "random" every time, so the room never changes between visits.
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

type Ctx = CanvasRenderingContext2D;

function paint(w: number, h: number, draw: (g: Ctx) => void, color = true) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  if (color) texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Long, slightly wavy streaks along x. */
function grain(g: Ctx, x: number, y: number, w: number, h: number, base: string, dark: string, light: string, rand: () => number) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  for (let i = 0; i < h * 0.9; i++) {
    const at = y + rand() * h;
    const bend = (rand() - 0.5) * 10;
    g.strokeStyle = rand() > 0.42 ? dark : light;
    g.globalAlpha = 0.05 + rand() * 0.13;
    g.lineWidth = 0.5 + rand() * 1.8;
    g.beginPath();
    g.moveTo(x, at);
    g.bezierCurveTo(x + w * 0.3, at + bend, x + w * 0.7, at - bend, x + w, at + bend * 0.4);
    g.stroke();
  }
  g.restore();
}

const oak = (seed: number) => paint(1024, 512, (g) => grain(g, 0, 0, 1024, 512, '#a98259', '#5f4022', '#d9b88c', seeded(seed)));
export const walnut = (seed: number) => paint(1024, 512, (g) => grain(g, 0, 0, 1024, 512, '#7a5a40', '#38240f', '#ab8661', seeded(seed)));

const planks = () => paint(1024, 1024, (g) => {
  const rand = seeded(11);
  const tones = ['#8d6d4d', '#967552', '#836446', '#8f7150'];
  for (let row = 0; row < 8; row++) {
    const cut = rand() * 1024;
    grain(g, 0, row * 128, cut, 128, tones[row % 4]!, '#4b341d', '#bb9a72', rand);
    grain(g, cut, row * 128, 1024 - cut, 128, tones[(row + 2) % 4]!, '#4b341d', '#bb9a72', rand);
    g.fillStyle = 'rgba(30,18,8,.55)';
    g.fillRect(0, row * 128, 1024, 2);
    g.fillRect(cut, row * 128, 2, 128);
  }
});

/** Fine roughness of a painted plaster wall, used as a bump map. */
const plaster = () => paint(512, 512, (g) => {
  const rand = seeded(5);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 90 + Math.round(rand() * 90);
    g.fillStyle = `rgba(${v},${v},${v},.35)`;
    g.beginPath();
    g.arc(rand() * 512, rand() * 512, 0.6 + rand() * 2.6, 0, 7);
    g.fill();
  }
}, false);

/** A soft dark blot: the shade where something touches or nearly touches a surface. */
export const blot = () => paint(128, 128, (g) => {
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, 'rgba(0,0,0,.55)');
  fade.addColorStop(0.5, 'rgba(0,0,0,.3)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
});

interface Look { color?: string; map?: CanvasTexture; rough?: number; metal?: number; env?: number }
const matte = ({ color = '#ffffff', map, rough = 0.7, metal = 0, env = 0.45 }: Look) =>
  new MeshStandardMaterial({ color, map: map ?? null, roughness: rough, metalness: metal, envMapIntensity: env });

type At = [x: number, y: number, z: number];

function put(parent: Group, geometry: BufferGeometry, material: Material, [x, y, z]: At, shadows = true) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  parent.add(mesh);
  return mesh;
}

const softBox = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r);
const lathe = (points: [number, number][]) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), 48);

/** The same, with the profile rounded into one flowing curve. */
const turned = (points: [number, number][]) => new LatheGeometry(new SplineCurve(points.map(([x, y]) => new Vector2(x, y))).getPoints(72), 64);

/** The shade under an object standing on a surface at height `y`. */
export function ground(parent: Group, map: CanvasTexture, w: number, d: number, [x, y, z]: At, opacity = 1) {
  const m = put(parent, new PlaneGeometry(w, d), new MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false }), [x, y + 0.0006, z], false);
  m.rotation.x = -Math.PI / 2;
  return m;
}

/** A 9.5 cm coffee mug, the size everyone knows. */
function mug(color: string) {
  const g = new Group();
  const clay = matte({ color, rough: 0.35, env: 0.7 });
  clay.side = DoubleSide;
  put(g, lathe([[0, 0], [0.036, 0], [0.0405, 0.004], [0.041, 0.09], [0.041, 0.095], [0.0385, 0.095], [0.038, 0.09], [0.037, 0.01], [0, 0.008]]), clay, [0, 0, 0]);
  put(g, new CylinderGeometry(0.0375, 0.0375, 0.001, 40), matte({ color: '#2a1509', rough: 0.15, env: 0.8 }), [0, 0.078, 0], false);
  put(g, new TorusGeometry(0.026, 0.0052, 14, 36, Math.PI), clay, [0.039, 0.05, 0]).rotation.z = -Math.PI / 2;
  return g;
}

/** One leaf, bent along its length, growing up from the origin. */
function leaf(length: number, width: number, bend: number) {
  const steps = 10;
  const positions: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const half = (width / 2) * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)) ** 0.8;
    const z = bend * t * t * length;
    const y = length * t * (1 - 0.25 * bend * t);
    positions.push(-half, y, z + half * 0.25, 0, y, z, half, y, z + half * 0.25);
    if (i < steps) {
      const a = i * 3;
      index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function plant({ leaves, length, width, spread, seed }: { leaves: number; length: number; width: number; spread: number; seed: number }) {
  const g = new Group();
  const rand = seeded(seed);
  for (let i = 0; i < leaves; i++) {
    const green = matte({ color: ['#3f5a3a', '#4c6a44', '#35502f', '#587650'][i % 4]!, rough: 0.55 });
    green.side = DoubleSide;
    const m = put(g, leaf(length * (0.65 + rand() * 0.45), width * (0.8 + rand() * 0.4), 0.35 + rand() * 0.6), green, [0, 0, 0]);
    m.rotation.set(spread * (0.25 + rand() * 0.75), (i / leaves) * Math.PI * 2 + rand() * 0.5, 0, 'YXZ');
  }
  return g;
}

export interface WallRoom {
  group: Group;
  /** Hidden while a print stands on the console: they take the same place. */
  books: Group;
}

export function buildWallRoom(): WallRoom {
  const group = new Group();
  const shade = blot();

  const bump = plaster();
  bump.repeat.set(16, 4);
  const paintwork = matte({ color: '#c9c1b5', rough: 0.95, env: 0.25 });
  paintwork.bumpMap = bump;
  paintwork.bumpScale = 0.6;
  put(group, new PlaneGeometry(16, 4), paintwork, [0, 2, 0]).castShadow = false;

  const wood = planks();
  wood.repeat.set(9, 4.5);
  const floor = put(group, new PlaneGeometry(16, 8), matte({ map: wood, rough: 0.55 }), [0, 0, 4]);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  put(group, new BoxGeometry(16, 0.09, 0.014), matte({ color: '#e6e1d8', rough: 0.5 }), [0, 0.045, 0.007]);

  // --- console table: 150 × 38 cm, 76 cm high
  const oakMap = oak(21);
  const board = matte({ map: oakMap, rough: 0.5 });
  put(group, softBox(1.5, 0.028, 0.38, 0.004), board, [0, CONSOLE_TOP - 0.014, 0.2]);
  put(group, new BoxGeometry(1.42, 0.17, 0.33), board, [0, CONSOLE_TOP - 0.113, 0.195]);
  const knob = matte({ color: '#2b2622', rough: 0.35, metal: 0.8, env: 0.9 });
  for (const x of [-0.355, 0.355]) {
    put(group, softBox(0.695, 0.15, 0.016, 0.003), board, [x, CONSOLE_TOP - 0.113, 0.366]);
    put(group, softBox(0.12, 0.01, 0.014, 0.004), knob, [x, CONSOLE_TOP - 0.1, 0.384]);
  }
  for (const x of [-0.68, 0.68]) for (const z of [0.06, 0.33]) put(group, new CylinderGeometry(0.017, 0.012, CONSOLE_TOP - 0.198, 20), board, [x, (CONSOLE_TOP - 0.198) / 2, z]);
  ground(group, shade, 1.9, 0.75, [0, 0, 0.22], 0.9);

  // --- table lamp, 44 cm
  const lamp = new Group();
  lamp.position.set(-0.43, CONSOLE_TOP, 0.17);
  put(lamp, turned([[0.046, 0], [0.052, 0.012], [0.061, 0.055], [0.057, 0.105], [0.036, 0.155], [0.015, 0.19], [0.009, 0.22], [0.009, 0.28]]), matte({ color: '#5d6660', rough: 0.4, env: 0.7 }), [0, 0, 0]);
  const cloth = new MeshStandardMaterial({ color: '#d8c6a6', roughness: 0.95, side: DoubleSide, envMapIntensity: 0.3, emissive: new Color('#ffb869'), emissiveIntensity: 0.3 });
  put(lamp, new CylinderGeometry(0.075, 0.108, 0.17, 56, 1, true), cloth, [0, 0.35, 0]);
  ground(group, shade, 0.2, 0.2, [-0.43, CONSOLE_TOP, 0.17]);
  group.add(lamp);

  // --- vase with leaves
  put(group, turned([[0.036, 0], [0.055, 0.03], [0.06, 0.07], [0.045, 0.125], [0.024, 0.15], [0.026, 0.165], [0.02, 0.165], [0.018, 0.15]]), matte({ color: '#d8cfc2', rough: 0.6 }), [0.46, CONSOLE_TOP, 0.15]);
  const branch = plant({ leaves: 13, length: 0.27, width: 0.05, spread: 0.75, seed: 9 });
  branch.position.set(0.46, CONSOLE_TOP + 0.15, 0.15);
  group.add(branch);
  ground(group, shade, 0.19, 0.19, [0.46, CONSOLE_TOP, 0.15]);

  const cup = mug('#f1eee8');
  cup.position.set(0.345, CONSOLE_TOP, 0.29);
  cup.rotation.y = -0.5;
  group.add(cup);
  ground(group, shade, 0.125, 0.125, [0.345, CONSOLE_TOP, 0.29]);

  // --- three books, 24 × 17 cm
  const books = new Group();
  const pages = matte({ color: '#eee6d6', rough: 0.9 });
  let y = CONSOLE_TOP;
  ([['#8a3b2e', 0.026, 0.05], ['#2f4351', 0.02, -0.07], ['#c8a45c', 0.016, 0.16]] as const).forEach(([color, h, turn]) => {
    const book = new Group();
    const cover = matte({ color, rough: 0.7 });
    put(book, softBox(0.24, 0.0025, 0.17, 0.001), cover, [0, 0.00125, 0]);
    put(book, softBox(0.24, 0.0025, 0.17, 0.001), cover, [0, h - 0.00125, 0]);
    put(book, new BoxGeometry(0.234, h - 0.004, 0.162), pages, [0, h / 2, -0.002]);
    put(book, new BoxGeometry(0.24, h, 0.003), cover, [0, h / 2, 0.0835]);
    book.position.set(-0.13, y, 0.22);
    book.rotation.y = turn;
    books.add(book);
    y += h;
  });
  ground(books, shade, 0.34, 0.26, [-0.13, CONSOLE_TOP, 0.22]);
  group.add(books);

  return { group, books };
}

/** A computer mouse, 11.8 × 6.4 cm, pointing away from the viewer. */
function computerMouse(shade: CanvasTexture) {
  const g = new Group();
  const geometry = new SphereGeometry(1, 56, 36);
  const p = geometry.getAttribute('position');
  const boxy = (v: number, n: number) => Math.sign(v) * Math.abs(v) ** n;
  for (let i = 0; i < p.count; i++) {
    const z = boxy(p.getZ(i), 0.82);
    const top = Math.max(0, p.getY(i)) ** 0.8;
    p.setXYZ(i, boxy(p.getX(i), 0.8) * 0.032 * (1 - 0.06 * z), top * (0.037 + 0.006 * z) + 0.0015, z * 0.059);
  }
  geometry.computeVertexNormals();
  put(g, geometry, matte({ color: '#1d1e21', rough: 0.42, env: 0.8 }), [0, 0, 0]);
  const wheel = put(g, new CylinderGeometry(0.0095, 0.0095, 0.0065, 28), matte({ color: '#6d7076', rough: 0.4, env: 0.9 }), [0, 0.0265, -0.031]);
  wheel.rotation.z = Math.PI / 2;
  ground(g, shade, 0.105, 0.165, [0, 0, 0]);
  return g;
}

/** A compact 36 cm keyboard. */
function keyboard(shade: CanvasTexture) {
  const g = new Group();
  put(g, softBox(0.36, 0.016, 0.132, 0.006), matte({ color: '#2a2b2f', rough: 0.45, env: 0.7 }), [0, 0.008, 0]);
  const pitch = 0.0226;
  // Each row's keys, by width in units of one key.
  const rows = [
    Array<number>(15).fill(1),
    [...Array<number>(13).fill(1), 2],
    [1.5, ...Array<number>(12).fill(1), 1.5],
    [1.75, ...Array<number>(11).fill(1), 2.25],
    [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25],
  ];
  const keys = rows.flatMap((row, r) => {
    let x = -7.5;
    return row.map((w) => { x += w; return { x: (x - w / 2) * pitch, z: (r - 2) * pitch, w }; });
  });
  const caps = new InstancedMesh(softBox(0.0192, 0.008, 0.0192, 0.002), matte({ color: '#ffffff', rough: 0.6 }), keys.length);
  const place = new Matrix4();
  keys.forEach(({ x, z, w }, i) => {
    place.makeScale((w * pitch - 0.0034) / 0.0192, 1, 1).setPosition(x, 0.0195, z);
    caps.setMatrixAt(i, place);
    caps.setColorAt(i, new Color(w > 1 && w < 6 ? '#55585f' : '#d6d3cc'));
  });
  caps.castShadow = true;
  caps.receiveShadow = true;
  g.add(caps);
  ground(g, shade, 0.46, 0.21, [0, 0, 0], 0.8);
  return g;
}

export interface DeskRoom {
  group: Group;
  /** Lies on the pad, or beside it while the pad is looked at on its own. */
  mouse: Group;
}

/** The desk's surface is y = 0, and the middle of the mouse pad the origin. */
export function buildDeskRoom(): DeskRoom {
  const group = new Group();
  const shade = blot();

  const top = walnut(33);
  put(group, softBox(1.8, 0.03, 0.78, 0.005), matte({ map: top, rough: 0.48 }), [0, -0.015, -0.05]);

  const bump = plaster();
  bump.repeat.set(12, 4);
  const paintwork = matte({ color: '#bdb6ab', rough: 0.95, env: 0.25 });
  paintwork.bumpMap = bump;
  paintwork.bumpScale = 0.6;
  put(group, new PlaneGeometry(12, 4), paintwork, [0, 0.6, -0.5]).castShadow = false;
  const wood = planks();
  wood.repeat.set(6, 4);
  const floor = put(group, new PlaneGeometry(12, 8), matte({ map: wood, rough: 0.6 }), [0, -0.74, 3.5]);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;

  // --- 24" monitor
  const black = matte({ color: '#17181a', rough: 0.45, env: 0.7 });
  const screen = new Group();
  put(screen, softBox(0.54, 0.325, 0.022, 0.005), black, [0, 0.285, 0]);
  put(screen, new PlaneGeometry(0.526, 0.3), matte({ color: '#0b0d11', rough: 0.12, env: 0.9 }), [0, 0.289, 0.0115], false);
  put(screen, softBox(0.05, 0.2, 0.018, 0.004), black, [0, 0.1, -0.02]);
  put(screen, softBox(0.22, 0.01, 0.17, 0.004), black, [0, 0.005, 0]);
  screen.position.set(-0.4, 0, -0.29);
  screen.rotation.y = 0.12;
  group.add(screen);
  ground(group, shade, 0.36, 0.27, [-0.4, 0, -0.29]);

  const keys = keyboard(shade);
  keys.position.set(-0.445, 0, 0.02);
  group.add(keys);

  const cup = mug('#b9552f');
  cup.position.set(0.32, 0, -0.17);
  cup.rotation.y = 0.5;
  group.add(cup);
  ground(group, shade, 0.125, 0.125, [0.32, 0, -0.17]);

  const pot = new Group();
  put(pot, lathe([[0, 0], [0.04, 0], [0.052, 0.085], [0.047, 0.085], [0.045, 0.07], [0, 0.07]]), matte({ color: '#d9d2c6', rough: 0.7 }), [0, 0, 0]);
  const herb = plant({ leaves: 16, length: 0.15, width: 0.034, spread: 0.95, seed: 4 });
  herb.position.y = 0.07;
  pot.add(herb);
  pot.position.set(0.17, 0, -0.33);
  group.add(pot);
  ground(group, shade, 0.17, 0.17, [0.17, 0, -0.33]);

  const mouse = computerMouse(shade);
  group.add(mouse);

  return { group, mouse };
}
