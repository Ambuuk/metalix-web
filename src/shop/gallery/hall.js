import {
  BackSide, BoxGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, Fog, Group, Mesh, MeshBasicMaterial,
  NoToneMapping, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer,
} from 'three';

/* A round hall seen from inside: prints hang on the outer wall (radius R) and on the
   pillar in the middle (radius RIN). The camera walks the ring between them. */
const R = 18;
const RIN = 12.2;
const H = 6.2;
const TALL = 1.9; // height of an upright print in metres, and the width of one lying down
const WIDE = 2;
const PY = 1.95; // height of a print's centre
const TURN = Math.PI * 2;

const TAU = 0.36; // how softly the walk catches up with the scroll, in seconds
const GLIDE = 950; // walk <-> close-up, in ms
const INTRO = 1400;

// The shop's zinc palette (src/shop/styles/shop.css)
const C = { ink: '#09090b', ink3: '#18181b', text: '#fafafa' };
const BRUSHED = [[0, '#52525b'], [0.28, '#d4d4d8'], [0.46, '#71717a'], [0.64, '#f4f4f5'], [1, '#3f3f46']];

const SMALL = window.matchMedia('(max-width: 819px), (orientation: landscape) and (max-height: 500px)');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

const easeOut = (t, n) => 1 - (1 - t) ** n;
const mix = (a, b, k) => a + (b - a) * k;
const clamp01 = (t) => Math.min(1, Math.max(0, t));

// ---------------------------------------------------------------- textures

function paint(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const withStops = (gradient, stops) => {
  stops.forEach(([at, color]) => gradient.addColorStop(at, color));
  return gradient;
};

const fill = (w, h, make) => paint(w, h, (g) => {
  g.fillStyle = make(g);
  g.fillRect(0, 0, w, h);
});

const vertical = (stops) => fill(4, 256, (g) => withStops(g.createLinearGradient(0, 0, 0, 256), stops));

// Light falling from a spot above the print, fading out before the floor.
const spotTexture = () => paint(256, 512, (g, w, h) => {
  g.save();
  g.translate(128, 186);
  g.scale(1, 1.3);
  g.fillStyle = withStops(g.createRadialGradient(0, 0, 0, 0, 0, 128), [
    [0, 'rgba(244,244,245,.62)'], [0.32, 'rgba(212,212,216,.36)'], [0.66, 'rgba(161,161,170,.12)'], [1, 'rgba(161,161,170,0)'],
  ]);
  g.fillRect(-128, -186, 256, 512);
  g.restore();
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = withStops(g.createLinearGradient(0, 0, 0, h), [
    [0, '#000'], [0.4, '#000'], [0.7, 'rgba(0,0,0,.16)'], [0.9, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(0, 0, w, h);
});

const shadowTexture = () => fill(256, 256, (g) => withStops(g.createRadialGradient(128, 128, 0, 128, 128, 128), [
  [0, 'rgba(0,0,0,.6)'], [0.25, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)'],
]));

const brushedTexture = () => paint(256, 256, (g, w, h) => {
  g.fillStyle = withStops(g.createLinearGradient(0, 0, w, h), BRUSHED);
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.06)';
  for (let x = 0; x < w; x += 3) g.fillRect(x, 0, 1, h);
});

// The band of light that slides over a glossy plate as you walk past it.
const glareTexture = () => paint(256, 256, (g, w, h) => {
  g.fillStyle = withStops(g.createLinearGradient(48, 0, w - 48, 96), [
    [0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,.34)'], [1, 'rgba(255,255,255,0)'],
  ]);
  g.fillRect(0, 0, w, h);
});

const LABEL = { w: 640, h: 90 };
const labelTexture = (print) => paint(LABEL.w, LABEL.h, (g) => {
  g.fillStyle = C.text;
  g.font = '600 54px "Exo 2", sans-serif';
  g.fillText(print.name.toUpperCase(), 4, 66, 632);
});

// Canvas text doesn't wait for web fonts: fetch the exact face first, Mongolian letters included.
async function labelFonts() {
  if (document.readyState !== 'complete') await new Promise((done) => window.addEventListener('load', done, { once: true }));
  await document.fonts.load('600 54px "Exo 2"', 'Aa Яя Өө Үү 0');
}

// ---------------------------------------------------------------- the hall

/* stage  – element that receives the pointer and holds the canvas
   pill   – the tag that follows the cursor over a close-up print
   startAt – id of a print to stand in front of on arrival
   onFocus(print | null), onOpen(print), onReady() */
export function createHall({ stage, pill, prints, startAt, onFocus, onOpen, onReady }) {
  const stop = new AbortController();
  const { signal } = stop;
  const N = prints.length;
  // About 36 places on the outer wall and 21 on the pillar, in whole rounds of the prints
  // so the same one never hangs next to itself.
  const OUTER = N * Math.max(1, Math.round(36 / N));
  const INNER = N * Math.max(1, Math.round(21 / N));
  const STEP = TURN / OUTER;

  // A canvas of its own every time: the one of a closed hall can't be drawn on again.
  const renderer = new WebGLRenderer({ antialias: true });
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NoToneMapping;
  const scene = new Scene();
  scene.background = new Color(C.ink);
  scene.fog = new Fog(C.ink, 10, 44);
  const camera = new PerspectiveCamera(56, 1, 0.05, 100);

  const basic = (o) => new MeshBasicMaterial(o);
  const soft = { transparent: true, depthWrite: false };

  // --- room
  const wall = new Mesh(new CylinderGeometry(R, R, H, 160, 1, true), basic({
    side: BackSide,
    map: vertical([[0, '#0d0d0f'], [0.2, '#1c1c1f'], [0.6, '#1f1f23'], [0.86, '#161619'], [1, '#0b0b0d']]),
  }));
  const pillar = new Mesh(new CylinderGeometry(RIN, RIN, H, 120, 1, true), basic({
    map: vertical([[0, '#101012'], [0.3, '#232327'], [0.8, '#1d1d20'], [1, '#0c0c0e']]),
  }));
  const floor = new Mesh(new CircleGeometry(R, 160), basic({
    map: fill(1024, 1024, (g) => withStops(g.createRadialGradient(512, 512, (512 * RIN) / R, 512, 512, 512), [
      [0, '#0b0b0d'], [0.55, '#151517'], [1, '#0c0c0e'],
    ])),
  }));
  const ceiling = new Mesh(new CircleGeometry(R, 160), basic({ color: '#0f0f11', side: BackSide }));
  wall.position.y = H / 2;
  pillar.position.y = H / 2;
  floor.rotation.x = -Math.PI / 2;
  ceiling.rotation.x = -Math.PI / 2;
  ceiling.position.y = H;
  scene.add(wall, pillar, floor, ceiling);

  // --- prints
  // The light lies on a curved wall, so its plane is bent to the same radius.
  const bent = (w, h, radius, sign) => {
    const g = new PlaneGeometry(1.75 * w, 1.6 * h, 32, 1);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k);
      p.setZ(k, sign * (radius - Math.sqrt(radius * radius - x * x)));
    }
    return g;
  };
  const shapes = prints.map(({ art }) => {
    const aspect = art.w / art.h;
    const [w, h] = aspect > 1 ? [WIDE, WIDE / aspect] : [TALL * aspect, TALL];
    return {
      w,
      h,
      out: bent(w, h, 17.98, 1),
      in: bent(w, h, 12.22, -1),
      shadow: new PlaneGeometry(1.25 * w, 1.18 * h),
      plate: new BoxGeometry(w + 0.05, h + 0.05, 0.05),
      print: new PlaneGeometry(w, h),
    };
  });
  const labelShape = new PlaneGeometry(0.92, (0.92 * LABEL.h) / LABEL.w);
  const mat = {
    spot: basic({ map: spotTexture(), ...soft }),
    shadow: basic({ map: shadowTexture(), ...soft }),
    plate: basic({ map: brushedTexture() }),
  };
  const printMats = prints.map(() => basic({ color: C.ink3 }));
  const labelMats = prints.map(() => basic({ ...soft, visible: false }));
  const glare = glareTexture();

  const outer = [];
  const inner = [];
  const hang = (i, side, angle, radius) => {
    const g = new Group();
    const geo = shapes[i];
    const add = (geometry, material, x, y, z, order = 0) => {
      const m = new Mesh(geometry, material);
      m.position.set(x, y, z);
      m.renderOrder = order;
      g.add(m);
      return m;
    };
    g.position.set(radius * Math.cos(angle), 0, radius * Math.sin(angle));
    add(geo[side], mat.spot, 0, PY + 0.276 * geo.h, 0.005, 1);
    add(geo.shadow, mat.shadow, 0.05, PY - 0.06, 0.01, 2);
    add(geo.plate, mat.plate, 0, PY, 0.045);
    add(labelShape, labelMats[i], -geo.w / 2 + 0.46, PY - geo.h / 2 - 0.205, 0.02, 3);
    const shine = glare.clone();
    add(geo.print, basic({ map: shine, ...soft }), 0, PY, 0.079, 4);
    const mesh = add(geo.print, printMats[i], 0, PY, 0.075);
    mesh.userData = { i, side, angle, shine, normal: new Vector3(), at: new Vector3() };
    g.lookAt(side === 'out' ? new Vector3() : g.position.clone().multiplyScalar(2));
    scene.add(g);
    (side === 'out' ? outer : inner).push(mesh);
  };
  for (let s = 0; s < OUTER; s++) hang(s % N, 'out', s * STEP, 17.98);
  for (let k = 0; k < INNER; k++) hang((k + 3) % N, 'in', ((k + 0.5) * TURN) / INNER, 12.22);
  scene.updateMatrixWorld(true);
  const all = [...outer, ...inner];
  all.forEach((m) => {
    m.getWorldPosition(m.userData.at);
    m.userData.normal.set(1, 0, 0).transformDirection(m.matrixWorld); // along the print's width
  });

  // --- where the camera stands
  const tall = () => window.innerHeight > window.innerWidth;
  const lead = () => (tall() ? 0.14 + 0.9 * STEP : 0.14); // keeps a print well placed at rest
  let D = lead();
  let th = D; // where the walk is, and where it is heading
  let target = D;
  let focus = null; // { mesh, th } while one print is in close-up
  let glide = null; // { from, t0 } while moving between the two
  let intro = null; // start time of the opening step; Infinity once it is over

  const walkPose = (a) => (tall()
    ? { th: a, r: 15.4, yaw: -0.42, y: 1.9, pitch: -0.1 }
    : { th: a, r: 15.6, yaw: -0.3, y: 1.92, pitch: -0.12 });
  const closePose = (f) => {
    const d = tall() ? 5.2 : 4.5;
    const out = f.mesh.userData.side === 'out';
    return { th: f.th, r: out ? R - d : RIN + d, yaw: out ? Math.PI / 2 : -Math.PI / 2, y: PY - (tall() ? 1.0 : 0.68), pitch: 0 };
  };
  let pose = walkPose(th);

  const nearestTurn = (angle) => angle + Math.round((pose.th - angle) / TURN) * TURN;
  const startGlide = () => { glide = { from: { ...pose }, t0: performance.now() }; };

  function focusOn(mesh) {
    focus = { mesh, th: nearestTurn(mesh.userData.angle) };
    intro = Infinity;
    startGlide();
    onFocus(prints[mesh.userData.i]);
  }
  function stepBack() {
    if (!focus) return;
    th = pose.th + D;
    target = th;
    focus = null;
    startGlide();
    onFocus(null);
  }
  // Walking: one print further (1) or back (-1). In close-up: the neighbour on the right or left.
  function step(d) {
    if (focus) {
      // the two rows face each other, so "to the right" runs opposite ways
      const [row, way] = focus.mesh.userData.side === 'out' ? [outer, d] : [inner, -d];
      focusOn(row[(row.indexOf(focus.mesh) + way + row.length) % row.length]);
    } else {
      target = (Math.round((target - D) / STEP) - d) * STEP + D;
    }
  }

  let prev = performance.now();
  function advance(now) {
    const dt = Math.max(0, now - prev) / 1000;
    prev = now;
    if (!focus) {
      th += (target - th) * (REDUCED.matches ? 1 : 1 - Math.exp(-dt / TAU));
      if (Math.abs(target - th) < 1e-5) th = target;
    }
    const to = focus ? closePose(focus) : walkPose(th);
    if (glide) {
      const t = REDUCED.matches ? 1 : clamp01((now - glide.t0) / GLIDE);
      const { from } = glide;
      pose = {
        th: mix(from.th, to.th, easeOut(t, 4)),
        yaw: mix(from.yaw, to.yaw, easeOut(t, 2)),
        r: mix(from.r, to.r, easeOut(t, 3)),
        y: mix(from.y, to.y, easeOut(t, 3)),
        pitch: mix(from.pitch, to.pitch, easeOut(t, 3)),
      };
      if (t === 1) glide = null;
    } else {
      pose = to;
    }
    if (!focus && intro !== Infinity) { // a gentle step forward on arrival
      const t = intro === null ? 0 : REDUCED.matches ? 1 : clamp01((now - intro) / INTRO);
      const rest = t === 1 ? 0 : 2 ** (-10 * t);
      pose.th += 0.16 * rest;
      pose.r -= 0.35 * rest;
      if (t === 1) intro = Infinity;
    }
  }

  // --- drawing: only when something moved
  const look = new Vector3();
  const toCamera = new Vector3();
  let dirty = true;
  let drawn = '';
  function draw() {
    const c = Math.cos(pose.th);
    const s = Math.sin(pose.th);
    const cy = Math.cos(pose.yaw);
    const sy = Math.sin(pose.yaw);
    camera.position.set(pose.r * c, pose.y, pose.r * s);
    look.set(cy * s + sy * c, pose.pitch, -cy * c + sy * s).add(camera.position);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    all.forEach(({ userData: u }) => {
      toCamera.copy(camera.position).sub(u.at).normalize();
      u.shine.offset.x = toCamera.dot(u.normal) * 1.5 + 0.3;
    });
    renderer.render(scene, camera);
  }
  let raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    advance(now);
    const key = `${pose.th}|${pose.r}|${pose.yaw}|${pose.y}|${pose.pitch}`;
    if (key === drawn && !dirty) return;
    drawn = key;
    dirty = false;
    draw();
    updateHover();
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w >= h ? 56 : 70;
    camera.updateProjectionMatrix();
    const d = lead(); // keep the prints in place when the layout changes
    th += d - D;
    target += d - D;
    D = d;
    dirty = true;
  }

  // --- pointer, wheel, keys
  const ray = new Raycaster();
  const point = new Vector3();
  const solid = [...all, pillar, wall];
  let press = null;
  let mouse = null;

  function pick(x, y) {
    ray.setFromCamera(point.set((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2, 0), camera);
    const hit = ray.intersectObjects(solid, false)[0]?.object;
    return hit && hit !== wall && hit !== pillar ? hit : null;
  }
  function updateHover() {
    const hit = mouse && !press?.moved ? pick(mouse.x, mouse.y) : null;
    stage.classList.toggle('over', !!hit);
    const show = !!hit && hit === focus?.mesh;
    if (show) pill.style.translate = `${mouse.x}px ${mouse.y}px`;
    pill.classList.toggle('on', show);
  }
  const open = (mesh) => onOpen(prints[mesh.userData.i]);
  const listen = (el, type, fn, options) => el.addEventListener(type, fn, { signal, ...options });

  listen(stage, 'pointerdown', (e) => {
    if (press || e.button) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, th, moved: false };
    stage.setPointerCapture(e.pointerId);
  });
  listen(stage, 'pointermove', (e) => {
    mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
    if (press?.id === e.pointerId) {
      let dx = e.clientX - press.x;
      let dy = e.clientY - press.y;
      if (!press.moved && Math.hypot(dx, dy) > 6) {
        press.moved = true;
        stage.classList.add('drag');
        if (focus) {
          stepBack();
          Object.assign(press, { x: e.clientX, y: e.clientY, th });
          dx = 0;
          dy = 0;
        }
      }
      if (press.moved) target = press.th + (Math.abs(dx) > Math.abs(dy) ? dx : dy) * (SMALL.matches ? 0.0042 : 0.0022);
    }
    updateHover();
  });
  listen(stage, 'pointerleave', () => { mouse = null; updateHover(); });
  const release = (e, click) => {
    if (press?.id !== e.pointerId) return;
    const { moved } = press;
    press = null;
    stage.classList.remove('drag');
    if (click && !moved) {
      const hit = pick(e.clientX, e.clientY);
      if (hit && hit === focus?.mesh) open(hit);
      else if (hit) focusOn(hit);
      else stepBack();
    }
    updateHover();
  };
  listen(stage, 'pointerup', (e) => release(e, true));
  listen(stage, 'pointercancel', (e) => release(e, false));

  const covered = () => !!document.querySelector('dialog[open]');
  listen(window, 'wheel', (e) => {
    if (e.ctrlKey || !e.deltaY || covered()) return;
    if (focus) return stepBack();
    target -= e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? window.innerHeight : 1) * 0.0016;
  }, { passive: true });
  listen(window, 'keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || covered() || e.target.matches?.('input, select, textarea')) return;
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (e.key === 'Escape') stepBack();
    else if (d) {
      e.preventDefault();
      step(d);
    } else if (e.key === 'Enter' && focus && document.activeElement === document.body) open(focus.mesh);
  });
  listen(window, 'resize', resize);
  listen(canvas, 'webglcontextrestored', () => { dirty = true; });

  // --- start
  resize();
  const first = outer[prints.findIndex((p) => p.id === startAt)];
  if (first) {
    focusOn(first);
    pose = closePose(focus);
    glide = null;
  }
  raf = requestAnimationFrame(frame);

  const sharpest = renderer.capabilities.getMaxAnisotropy();
  const loader = new TextureLoader();
  const art = Promise.all(prints.map(async (p, i) => {
    try {
      const map = await loader.loadAsync(p.art.src);
      if (signal.aborted) return;
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = sharpest;
      Object.assign(printMats[i], { map, needsUpdate: true }).color.set('#fff');
      dirty = true;
    } catch (err) {
      console.warn(`The picture for ${p.id} did not load.`, err);
    }
  }));
  const labels = labelFonts().catch(() => {}).then(() => {
    if (signal.aborted) return;
    prints.forEach((p, i) => {
      const map = labelTexture(p);
      map.anisotropy = sharpest;
      Object.assign(labelMats[i], { map, visible: true, needsUpdate: true });
    });
    dirty = true;
  });

  let entered = false;
  const enter = () => {
    if (entered || signal.aborted) return;
    entered = true;
    draw(); // uploads the textures before the clock starts
    prev = performance.now();
    intro ??= prev;
    onReady();
  };
  const patience = setTimeout(enter, 4000); // a slow picture doesn't hold the door
  Promise.all([art, labels]).then(enter);

  const corner = new Vector3();
  return {
    step,
    stepBack,
    /** Where the close-up print's picture is on screen (CSS px, viewport-relative), or null when none is in close-up. */
    printRect() {
      if (!focus) return null;
      const { mesh } = focus;
      const { w, h } = shapes[mesh.userData.i];
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (const [x, y] of [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]) {
        corner.set(x, y, 0).applyMatrix4(mesh.matrixWorld).project(camera);
        const px = ((corner.x + 1) / 2) * window.innerWidth;
        const py = ((1 - corner.y) / 2) * window.innerHeight;
        left = Math.min(left, px); right = Math.max(right, px);
        top = Math.min(top, py); bottom = Math.max(bottom, py);
      }
      return { left, top, width: right - left, height: bottom - top };
    },
    dispose() {
      stop.abort();
      clearTimeout(patience);
      cancelAnimationFrame(raf);
      // Free the graphics memory now; the browser may keep it for as long as the visitor stays on the site.
      scene.traverse(({ geometry, material }) => {
        geometry?.dispose();
        material?.map?.dispose();
        material?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
