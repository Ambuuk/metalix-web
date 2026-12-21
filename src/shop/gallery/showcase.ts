import {
  ACESFilmicToneMapping, AdditiveBlending, BoxGeometry, type BufferGeometry, CanvasTexture, Color, DirectionalLight,
  ExtrudeGeometry, Group, HemisphereLight, type Material, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  type Object3D, PCFShadowMap, PerspectiveCamera, PMREMGenerator, PointLight, RepeatWrapping, Scene, ShadowMaterial, Shape,
  ShapeGeometry, SRGBColorSpace, type Texture, TextureLoader, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { blot, buildDeskRoom, buildWallRoom, CONSOLE_TOP, ground, walnut, type DeskRoom, type WallRoom } from './rooms';

/**
 * The product page's 3D showcase: the chosen size at its real size, in a room with things everyone knows the size
 * of. A metal print hangs on the wall (or stands on the console), a mouse pad lies on a desk. The camera moves
 * around it; for the back view, the turn buttons and auto-spin the piece comes off its place and turns.
 * Draws only while something moves. Units are metres.
 */

export type ViewKey = 'room' | 'front' | 'side' | 'back' | 'close';

export interface ShowItem {
  kind: 'plate' | 'pad';
  /** Real width and height, in metres. */
  w: number;
  h: number;
  /** Thickness as drawn, in metres. */
  t: number;
  image: string;
  /** Which part of the picture shows when it doesn't fit the shape: 0 = top or left end, 100 = bottom or right end. */
  crop: number;
  /** A MOUNTS key; 'stand' puts the print on the console, in a wooden stand. */
  mount: string;
  /** Written on the measuring lines. */
  labels: { w: string; h: string };
}

interface Options {
  stage: HTMLElement;
  /** Empty <svg> over the stage for the measuring lines. */
  ruler: SVGSVGElement;
  reduced: () => boolean;
  /** The current item is drawn (also after a failure that has passed). */
  onReady: () => void;
  /** The picture or 3D itself is not available: the page shows the plain picture instead. */
  onFail: () => void;
  /** The visitor moved the piece by hand, so no preset view is active any more. */
  onMove: () => void;
}

const FOV = 28;
const HALF = Math.tan((FOV * Math.PI) / 360);
/** How much of the stage the piece fills when seen face-on. The page's stand-in picture uses the same number. */
export const FRONT_FILL = 0.74;

const RAD = Math.PI / 180;
const WALL_GAP = 0.001; // a print hangs almost flat on the wall: a wider gap reads as a thicker print
const HANG_Y = 1.27; // height of a hanging print's middle
const STAND_TILT = 9; // degrees a print on a stand leans back
const STAND = { height: 0.028, depth: 0.07, slot: 0.01 }; // the wooden block, and how deep the print sits in it
const ROOM = {
  plate: { target: new Vector3(0, 1.13, 0.05), dist: 2.85, yaw: -17, pitch: 3 },
  pad: { target: new Vector3(0, 0, -0.07), dist: 2.1, yaw: 13, pitch: 47 },
};
const LIMITS = {
  plate: { yaw: 68, pitch: [-14, 40] },
  pad: { yaw: 70, pitch: [0, 76] },
} as const;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

// ---------------------------------------------------------------- the piece

function outline(w: number, h: number, r: number) {
  const s = new Shape();
  const [x, y] = [w / 2, h / 2];
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** The printed side. The picture covers it like CSS `object-fit: cover` with `object-position: <crop>%`; `ratio` is the picture's width / height. */
function face(shape: Shape, w: number, h: number, ratio: number, crop: number) {
  const geometry = new ShapeGeometry(shape, 10);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const [su, sv] = ratio > w / h ? [w / h / ratio, 1] : [1, ratio / (w / h)];
  const off = crop / 100 - 0.5;
  const [cu, cv] = [0.5 + (1 - su) * off, 0.5 - (1 - sv) * off]; // v runs upwards
  for (let i = 0; i < position.count; i++) uv.setXY(i, cu + (position.getX(i) / w) * su, cv + (position.getY(i) / h) * sv);
  return geometry;
}

function tile(size: number, metres: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(1 / metres, 1 / metres); // ShapeGeometry's uv are metres
  texture.anisotropy = 8;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Threads of the cloth, laid over the picture. */
const weave = () => tile(32, 0.0028, (g) => {
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      g.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.13)';
      g.fillRect(x * 16, y * 16, 16, 16);
    }
  }
});

/** The non-slip pattern under a mouse pad. */
const rubber = () => tile(64, 0.008, (g) => {
  g.fillStyle = '#1b1b1c';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#2e2e30';
  for (const [x, y] of [[16, 16], [48, 48]] as const) {
    g.beginPath();
    g.arc(x, y, 11, 0, 7);
    g.fill();
  }
});

const brushed = () => tile(256, 0.12, (g) => {
  g.fillStyle = '#b9bbbf';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(70,72,78,.1)';
    g.fillRect(0, (i * 97) % 256, 256, 1);
  }
});

const dispose = (root: Object3D) => root.traverse((o) => {
  const { geometry, material } = o as Partial<Mesh>;
  geometry?.dispose();
  for (const m of [material ?? []].flat()) {
    const { map, bumpMap } = m as Material & { map?: Texture | null; bumpMap?: Texture | null };
    if (!o.userData.sharedMaps) map?.dispose();
    bumpMap?.dispose();
    m.dispose();
  }
});

// ---------------------------------------------------------------- the showcase

export function createShowcase({ stage, ruler, reduced, onReady, onFail, onMove }: Options) {
  const stop = new AbortController();
  const { signal } = stop;

  const renderer = new WebGLRenderer({ antialias: true }); // throws where WebGL is missing
  const canvas = renderer.domElement;
  canvas.className = 'viewer-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  stage.prepend(canvas);

  const scene = new Scene();
  scene.background = new Color('#a39c91');
  const pmrem = new PMREMGenerator(renderer);
  const surroundings = pmrem.fromScene(new RoomEnvironment(renderer), 0.03);
  scene.environment = surroundings.texture;
  pmrem.dispose();

  const camera = new PerspectiveCamera(FOV, 0.8, 0.04, 30);
  const sky = new HemisphereLight('#fff6ea', '#8b7864', 0.75);
  const sun = new DirectionalLight('#fff1de', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.004;
  Object.assign(sun.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: 0.3, far: 7 });
  const glow = new PointLight('#ffc27d', 0, 2.5, 2); // the table lamp
  glow.position.set(-0.43, CONSOLE_TOP + 0.36, 0.2);
  scene.add(sky, sun, sun.target, glow);

  let wall: WallRoom | null = null;
  let desk: DeskRoom | null = null;

  // place: where the piece belongs · body: comes off it and turns
  const place = new Group();
  const body = new Group();
  place.add(body);
  scene.add(place);
  const stand = new Group();
  scene.add(stand);

  const textures = { weave: weave(), rubber: rubber(), brushed: brushed(), wood: walnut(7), shade: blot() };
  textures.wood.repeat.set(0.4, 0.09); // a small piece of the grain, so it is not squeezed onto the block

  // --- where things are, and where they are heading
  let item: ShowItem | null = null;
  let view: ViewKey | null = 'room';
  let held = false; // face-on, for the zoom from and to a card
  let spinning = false;
  const now = { yaw: 0, pitch: 0, dist: 1, turn: 0, lift: 0, aside: 0, sx: 1, sy: 1 };
  const goal = { ...now };
  let tau = 0.13; // how softly `now` follows `goal`, in seconds

  const leaning = () => (item?.kind === 'plate' && item.mount === 'stand' ? STAND_TILT : 0);
  const frontDist = (i: ShowItem) => Math.max(i.h, i.w / camera.aspect) / (FRONT_FILL * 2 * HALF);
  const nearestTurn = (deg: number) => deg + Math.round((now.turn - deg) / 360) * 360;

  function aim(k: ViewKey) {
    if (!item) return;
    const front = frontDist(item);
    const room = ROOM[item.kind];
    const pad = item.kind === 'pad';
    const face = leaning();
    const views = {
      room: { yaw: room.yaw, pitch: room.pitch, dist: room.dist },
      front: { yaw: 0, pitch: face, dist: front },
      side: pad ? { yaw: 24, pitch: 73, dist: front * 0.95 } : { yaw: 64, pitch: 5 + face, dist: front * 1.12 },
      back: { yaw: pad ? 8 : -12, pitch: pad ? 22 : 5 + face, dist: front + 0.5 },
      close: { yaw: 0, pitch: face, dist: front * 0.48 },
    };
    Object.assign(goal, views[k], { turn: nearestTurn(k === 'back' ? 180 : 0), lift: k === 'back' ? 1 : 0, aside: k === 'room' || k === 'side' ? 0 : 1 });
  }

  // --- drawing
  const target = new Vector3();
  const [right, up, normal, toCamera] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const liftHeight = () => (item ? item.w / 2 + 0.07 : 0);

  function pose() {
    if (!item) return;
    const { kind } = item;
    const pad = kind === 'pad';
    body.position.z = now.lift * liftHeight();
    body.rotation.y = now.turn * RAD;
    body.scale.set(now.sx, now.sy, 1);
    if (desk) desk.mouse.position.set(0.12 + 0.19 * now.aside, 0.0042 * (1 - now.aside), 0.055 + 0.03 * now.aside);

    right.set(1, 0, 0);
    if (pad) { up.set(0, 0, -1); normal.set(0, 1, 0); } else { up.set(0, 1, 0); normal.set(0, 0, 1); }
    const [yaw, pitch] = [now.yaw * RAD, now.pitch * RAD];
    if (pad) { // from straight above (pitch 0) down toward the desk's near edge
      const level = right.clone().multiplyScalar(Math.sin(yaw)).addScaledVector(up, -Math.cos(yaw));
      toCamera.copy(normal).multiplyScalar(Math.cos(pitch)).addScaledVector(level, Math.sin(pitch));
      camera.up.copy(level).negate();
    } else {
      toCamera.copy(normal).multiplyScalar(Math.cos(pitch) * Math.cos(yaw))
        .addScaledVector(right, Math.cos(pitch) * Math.sin(yaw))
        .addScaledVector(up, Math.sin(pitch));
      camera.up.copy(up);
    }
    // Close up the camera looks at the piece; stepping back it looks at the room.
    const front = frontDist(item);
    const back = smooth(clamp((now.dist - front) / Math.max(0.2, ROOM[kind].dist - front), 0, 1));
    target.copy(place.position).addScaledVector(normal, body.position.z);
    target.lerp(ROOM[kind].target, back * (1 - now.lift));
    camera.position.copy(target).addScaledVector(toCamera, now.dist);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
  }

  const spot = new Vector3();
  const onStage = (x: number, y: number) => {
    spot.set(x, y, 0).applyMatrix4(body.matrixWorld).project(camera);
    return [((spot.x + 1) / 2) * stage.clientWidth, ((1 - spot.y) / 2) * stage.clientHeight] as const;
  };
  const measure = (key: 'w' | 'h', a: readonly [number, number], b: readonly [number, number]) => {
    const line = ruler.querySelector<SVGPathElement>(`[data-line="${key}"]`);
    const text = ruler.querySelector<SVGTextElement>(`[data-text="${key}"]`);
    if (!line || !text || !item) return;
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const len = Math.hypot(dx, dy) || 1;
    const [nx, ny] = [(-dy / len) * 5, (dx / len) * 5];
    const tick = (p: readonly [number, number]) => `M${p[0] - nx} ${p[1] - ny}L${p[0] + nx} ${p[1] + ny}`;
    line.setAttribute('d', `M${a[0]} ${a[1]}L${b[0]} ${b[1]}${tick(a)}${tick(b)}`);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    text.setAttribute('transform', `translate(${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}) rotate(${angle}) translate(0 -8)`);
    text.textContent = item.labels[key];
  };
  /** Measuring lines above and to the right of the piece, while it is seen from the front in its place. */
  function drawRuler() {
    if (!item) return;
    const facing = Math.cos(now.yaw * RAD) * (item.kind === 'pad' ? Math.cos(now.pitch * RAD) : 1);
    const shown = !held && now.lift < 0.02 && now.dist > frontDist(item) * 0.93 && facing > 0.55;
    ruler.style.opacity = shown ? '1' : '0';
    if (!shown) return;
    const gap = now.dist * 0.017;
    const [x, y] = [(item.w / 2), (item.h / 2)];
    measure('w', onStage(-x, y + gap), onStage(x, y + gap));
    measure('h', onStage(x + gap, y), onStage(x + gap, -y));
  }

  function draw() {
    pose();
    renderer.render(scene, camera);
    drawRuler();
  }

  let raf = 0;
  let last = 0;
  const KEYS = Object.keys(now) as (keyof typeof now)[];
  function frame(time: number) {
    const dt = Math.min(0.4, Math.max(0, time - last) / 1000); // real time, so a slow device is not a slow camera
    last = time;
    if (spinning && !pointers.size) goal.turn += dt * 26;
    let moving = spinning;
    const k = reduced() ? 1 : 1 - Math.exp(-dt / tau);
    for (const key of KEYS) {
      const left = goal[key] - now[key];
      if (left === 0) continue;
      const done = Math.abs(left) < (key === 'yaw' || key === 'pitch' || key === 'turn' ? 0.02 : 0.0004);
      now[key] = done ? goal[key] : now[key] + left * k;
      if (!done) moving = true;
      if (key !== 'yaw' && key !== 'pitch' && key !== 'dist') renderer.shadowMap.needsUpdate = true;
    }
    draw();
    raf = moving ? requestAnimationFrame(frame) : 0;
  }
  function wake() {
    if (raf || signal.aborted || !item) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  const snap = () => Object.assign(now, goal);

  // --- putting an item in its place
  function build(next: ShowItem, map: Texture) {
    const before = item;
    item = next;
    const pad = next.kind === 'pad';
    const { w, h } = next;
    dispose(body);
    body.clear();

    const picture = map.image as { width: number; height: number };
    const { t } = next;
    const r = pad ? 0.012 : 0.005; // corner radius
    const shape = outline(w, h, r);
    const add = (geometry: BufferGeometry, material: Material, z: number) => {
      const mesh = new Mesh(geometry, material);
      mesh.position.z = z;
      mesh.userData.sharedMaps = true;
      body.add(mesh);
      return mesh;
    };
    const slab = new ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 10 });
    const metal = { roughness: 0.38, metalness: 0.9, envMapIntensity: 1 };
    add(slab, pad ? new MeshStandardMaterial({ color: '#161617', roughness: 0.95, envMapIntensity: 0.3 }) : new MeshStandardMaterial({ color: '#c9cbcf', ...metal }), -t).castShadow = true;
    // The picture keeps its exact colours: it takes no part in the room's lighting…
    add(face(shape, w, h, picture.width / picture.height, next.crop), new MeshBasicMaterial({ map, toneMapped: false }), 0.0002);
    if (pad) {
      add(new ShapeGeometry(shape, 10), new MeshBasicMaterial({ map: textures.weave, transparent: true, depthWrite: false, toneMapped: false }), 0.0004);
      add(new ShapeGeometry(shape, 10), new ShadowMaterial({ opacity: 0.42, depthWrite: false }), 0.0006).receiveShadow = true;
    } else { // …only the gloss on top of it does
      add(new ShapeGeometry(shape, 10), new MeshPhysicalMaterial({ color: '#000000', roughness: 0.14, ior: 1.8, envMapIntensity: 0.8, transparent: true, blending: AdditiveBlending, depthWrite: false }), 0.0004);
    }
    const underside = add(new ShapeGeometry(shape, 10), pad
      ? new MeshStandardMaterial({ map: textures.rubber, roughness: 0.9, envMapIntensity: 0.5 })
      : new MeshStandardMaterial({ map: textures.brushed, ...metal }), -t - 0.0003);
    underside.rotation.y = Math.PI;
    if (!pad && next.mount === 'wall') { // the thin hidden hanger
      const hanger = add(new BoxGeometry(w * 0.5, h * 0.3, WALL_GAP * 0.75), new MeshStandardMaterial({ color: '#3b3d42', roughness: 0.6 }), -t - WALL_GAP / 2);
      hanger.position.y = h * 0.12;
    }

    // --- its place
    if (pad) desk ??= addRoom(buildDeskRoom());
    else wall ??= addRoom(buildWallRoom());
    if (wall) wall.group.visible = !pad;
    if (desk) desk.group.visible = pad;
    const tilt = leaning() * RAD;
    dispose(stand);
    stand.clear();
    if (pad) {
      place.position.set(0, t, 0);
      place.rotation.x = -Math.PI / 2;
      sun.position.set(-1.1, 1.9, 0.75);
      sun.target.position.set(0, 0, 0);
      glow.intensity = 0;
    } else {
      if (tilt) {
        place.position.set(0, CONSOLE_TOP + STAND.height - STAND.slot + (h / 2) * Math.cos(tilt), 0.215 - (h / 2) * Math.sin(tilt));
        buildStand(w, t, 0.215);
      } else {
        place.position.set(0, HANG_Y, WALL_GAP + t);
      }
      place.rotation.x = -tilt;
      wall!.books.visible = !tilt;
      sun.position.set(-1.7, 3.2, 2.7);
      sun.target.position.set(0, 1.05, 0);
      glow.intensity = 0.32;
    }
    renderer.shadowMap.needsUpdate = true;

    if (!before || before.kind !== next.kind) { // another room: start face-on, then step back into it
      aim('front');
      snap();
      if (!held && view) aim(view);
      tau = 0.3;
    } else {
      if (before.w !== next.w || before.h !== next.h) { // grow or shrink from the size before
        now.sx = before.w / w;
        now.sy = before.h / h;
        tau = 0.13;
      }
      if (held) { aim('front'); snap(); } else if (view) aim(view);
    }
  }

  function addRoom<T extends WallRoom | DeskRoom>(room: T): T {
    scene.add(room.group);
    return room;
  }

  /** A walnut block with a slot across its top that the print's lower edge stands in. */
  function buildStand(w: number, t: number, z: number) {
    const wood = new MeshStandardMaterial({ map: textures.wood, roughness: 0.55, envMapIntensity: 0.45 });
    const add = (geometry: BufferGeometry, material: Material, y: number, dz: number) => {
      const mesh = new Mesh(geometry, material);
      mesh.position.set(0, CONSOLE_TOP + y, z + dz);
      mesh.userData.sharedMaps = true;
      stand.add(mesh);
      return mesh;
    };
    const { height, depth, slot } = STAND;
    const wide = w * 0.7;
    const block = add(new RoundedBoxGeometry(wide, height, depth, 4, 0.003), wood, height / 2, -0.008);
    block.castShadow = true;
    block.receiveShadow = true;
    // Seen when the print is lifted out; as deep as the wood is dark.
    add(new BoxGeometry(wide - 0.0004, 0.0006, t + 0.003), new MeshStandardMaterial({ color: '#160d07', roughness: 1 }), height + 0.0001, -slot * Math.tan(STAND_TILT * RAD) - t / 2);
    ground(stand, textures.shade, wide * 1.25, depth * 1.9, [0, CONSOLE_TOP, z - 0.008]).userData.sharedMaps = true;
  }

  // --- pictures: the last one is kept, so changing only the size is instant
  const loader = new TextureLoader();
  let shownMap: { src: string; map: Texture } | null = null;
  let wanted = 0;
  async function show(next: ShowItem) {
    const ticket = ++wanted;
    let map = shownMap?.src === next.image ? shownMap.map : null;
    if (!map) {
      try {
        map = await loader.loadAsync(next.image);
      } catch (err) {
        if (ticket === wanted && !signal.aborted) {
          console.warn('The picture for the showcase did not load.', err);
          onFail();
        }
        return;
      }
      if (ticket !== wanted || signal.aborted) return map.dispose();
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = renderer.capabilities.getMaxAnisotropy();
      shownMap?.map.dispose();
      shownMap = { src: next.image, map };
    }
    build(next, map);
    draw();
    onReady();
    wake();
  }

  // --- the visitor's hands
  const pointers = new Map<number, { x: number; y: number }>();
  let gesture: { pinch: number; dist: number } | { x: number; y: number; yaw: number; pitch: number; turn: number } | null = null;
  const off = () => goal.lift > 0.5; // off its place, so dragging turns the piece itself
  const apart = () => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) || 1 : 0;
  };
  const moved = () => {
    view = null;
    tau = 0.09;
    onMove();
    wake();
  };
  const setDist = (dist: number) => {
    if (item) goal.dist = clamp(dist, frontDist(item) * 0.3, ROOM[item.kind].dist * 1.25);
  };
  const begin = () => {
    const [a] = [...pointers.values()];
    if (pointers.size > 1) gesture = { pinch: apart(), dist: goal.dist };
    else gesture = a ? { ...a, yaw: goal.yaw, pitch: goal.pitch, turn: goal.turn } : null;
  };
  const listen = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, passive = true) =>
    stage.addEventListener(type, fn, { signal, passive });

  listen('pointerdown', (e) => {
    if (held || !item || (e.target as Element).closest('button')) return;
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    begin();
    stage.classList.add('dragging');
  });
  listen('pointermove', (e) => {
    if (!item || !gesture || !pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if ('pinch' in gesture) {
      setDist((gesture.dist * gesture.pinch) / apart());
    } else {
      const [dx, dy] = [e.clientX - gesture.x, e.clientY - gesture.y];
      const { yaw, pitch } = LIMITS[item.kind];
      if (off()) goal.turn = gesture.turn + dx * 0.45;
      else goal.yaw = clamp(gesture.yaw - dx * 0.28, -yaw, yaw);
      goal.pitch = clamp(gesture.pitch + dy * (item.kind === 'pad' ? -0.22 : 0.18), pitch[0], pitch[1]);
    }
    moved();
  });
  const release = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return;
    begin();
    if (!pointers.size) stage.classList.remove('dragging');
  };
  listen('pointerup', release);
  listen('pointercancel', release);
  listen('wheel', (e) => {
    e.preventDefault();
    if (held || !item) return;
    setDist(goal.dist * Math.exp(e.deltaY * 0.0015));
    moved();
  }, false);

  const resize = () => {
    const [w, h] = [stage.clientWidth, stage.clientHeight];
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    ruler.setAttribute('viewBox', `0 0 ${w} ${h}`);
    if (item) draw(); // setSize clears the canvas: draw in the same frame, so it never blinks
  };
  const watcher = new ResizeObserver(resize);
  watcher.observe(stage);
  resize();
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onFail(); }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    if (!item) return;
    renderer.shadowMap.needsUpdate = true;
    draw();
    onReady();
  }, { signal });

  return {
    show,
    goTo(k: ViewKey) {
      view = k;
      spinning = false;
      tau = k === 'room' ? 0.2 : 0.12;
      aim(k);
      wake();
    },
    /** Hold the piece face-on (while it zooms in from or out to a card); it steps back into the room when released. */
    hold(on: boolean) {
      if (held === on) return;
      held = on;
      if (!item) return;
      if (on) {
        spinning = false;
        aim('front');
        snap();
        draw();
      } else {
        aim(view ?? 'room');
        tau = 0.3;
        wake();
      }
    },
    zoomBy(factor: number) {
      setDist(goal.dist / factor);
      moved();
    },
    turnBy(deg: number) {
      spinning = false;
      goal.turn = Math.round((goal.turn + deg) / 45) * 45;
      goal.lift = goal.turn % 360 === 0 ? 0 : 1;
      goal.aside = 1;
      moved();
      tau = 0.13;
    },
    setSpin(on: boolean) {
      spinning = on;
      if (on) {
        goal.lift = 1;
        goal.aside = 1;
      }
      moved();
      tau = 0.13;
    },
    dispose() {
      stop.abort();
      watcher.disconnect();
      cancelAnimationFrame(raf);
      dispose(scene);
      shownMap?.map.dispose();
      Object.values(textures).forEach((t) => t.dispose());
      surroundings.dispose();
      sun.shadow.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

export type ShowcaseScene = ReturnType<typeof createShowcase>;
