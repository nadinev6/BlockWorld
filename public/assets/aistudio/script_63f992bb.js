import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import gsap from "gsap";

const W = 18, D = 12, BASE = 0.5; // grid size; ground top height

// ---------- renderer / camera ----------
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 200);
camera.position.set(21, 19, 25);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById("scene").appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(8.5, 1.5, 5.5);
controls.enableDamping = true;
controls.maxPolarAngle = 1.45;
controls.minDistance = 8;
controls.maxDistance = 65;

const hemi = new THREE.HemisphereLight("#ffffff", "#6a8f3a", 2.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff3d0", 2.6);
sun.position.set(-6, 24, 16);
sun.target.position.set(8.5, 0, 5.5);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 });
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun, sun.target);

// ---------- pixel textures (drawn in code, nearest-filtered) ----------
const n = (x, y, s) => {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(s + 7, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const S = 16;
const P = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const each = (c, f) => { for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) P(c, f(i, j), i, j, 1, 1); };
const hsl = (h, s, l, k, i, j, sd) => `hsl(${h} ${s}% ${l + (n(i, j, sd) - 0.5) * k}%)`;
function tex(draw, seed = 1) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  draw(cv.getContext("2d"), seed);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
}
const M = {
  grass: tex((c, s) => each(c, (i, j) => hsl(100, 55, 42, 12, i, j, s))),
  dirt: tex((c, s) => each(c, (i, j) => hsl(28, 45, 32, 10, i, j, s)), 2),
  gside: tex((c, s) => each(c, (i, j) => j < 3 + (n(i, 0, s) > 0.5 ? 1 : 0) ? hsl(100, 55, 42, 12, i, j, s) : hsl(28, 45, 32, 10, i, j, s)), 3),
  water: tex((c, s) => each(c, (i, j) => (n(i >> 1, j, s) > 0.8 ? "hsl(190 90% 78%)" : hsl(195, 90, 52, 8, i, j, s))), 4),
  brick: tex((c, s) => each(c, (i, j) => (j % 5 === 4 || (i + ((j / 5) | 0) * 4) % 8 === 0 ? "hsl(0 0% 52%)" : hsl(0, 0, 80, 8, i, j, s))), 5),
  rock: tex((c, s) => each(c, (i, j) => (n(i >> 1, j >> 1, s) > 0.72 ? hsl(230, 8, 34, 6, i, j, s) : hsl(230, 8, 20, 8, i, j, s))), 6),
  cobble: tex((c, s) => each(c, (i, j) => (n(i >> 1, j >> 1, s) > 0.5 ? hsl(0, 0, 66, 8, i, j, s) : hsl(0, 0, 52, 8, i, j, s))), 7),
  lava: tex((c, s) => each(c, (i, j) => (n(i >> 1, j >> 1, s) > 0.55 ? hsl(42, 100, 55, 12, i, j, s) : hsl(10, 95, 45, 10, i, j, s))), 8),
  volt: tex((c, s) => each(c, (i, j) => (n(i, j, s) > 0.86 ? "hsl(280 90% 85%)" : hsl(272, 70, 42, 12, i, j, s))), 9),
  cherry: tex((c, s) => each(c, (i, j) => (n(i, j, s) > 0.72 ? hsl(340, 70, 68, 6, i, j, s) : hsl(345, 65, 84, 6, i, j, s))), 10),
  bark: tex((c, s) => each(c, (i, j) => hsl(28, 35, 28, 8, i >> 1, 0, s)), 11),
  plank: tex((c, s) => each(c, (i, j) => (j % 4 === 3 ? "hsl(28 45% 24%)" : hsl(30, 50, 42, 7, i, j, s))), 12),
  tnt: tex((c, s) => {
    each(c, (i, j) => hsl(5, 75, 45, 5, i, j, s));
    P(c, "#eee", 0, 5, 16, 6);
    c.fillStyle = "#222"; c.font = "bold 6px monospace"; c.fillText("TNT", 1, 10.5);
  }, 13),
  pine: tex((c, s) => each(c, (i, j) => (n(i, j, s) > 0.8 ? hsl(120, 50, 42, 6, i, j, s) : hsl(135, 45, 26, 10, i, j, s))), 15),
  chest: tex((c, s) => {
    each(c, (i, j) => hsl(28, 40, 34, 8, i, j, s));
    P(c, "#d9b24a", 0, 6, 16, 2); P(c, "#d9b24a", 7, 5, 2, 4);
  }, 14),
};
const faces = {
  knight: (c) => {
    P(c, "#8a9099", 0, 0, 16, 6); P(c, "#2fb5a0", 0, 2, 2, 6); P(c, "#2fb5a0", 14, 2, 2, 6);
    P(c, "#f2c9a5", 2, 5, 12, 6); P(c, "#222", 4, 7, 2, 2); P(c, "#222", 10, 7, 2, 2); P(c, "#a33", 6, 10, 4, 1);
    P(c, "#8a9099", 0, 11, 16, 5); P(c, "#e58a2c", 4, 11, 8, 5); P(c, "#b5651d", 7, 11, 2, 5);
  },
  princess: (c) => {
    P(c, "#f6d34a", 0, 0, 16, 6); P(c, "#f6d34a", 0, 0, 2, 11); P(c, "#f6d34a", 14, 0, 2, 11);
    P(c, "#f2c9a5", 2, 5, 12, 6); P(c, "#c0357b", 4, 7, 2, 2); P(c, "#c0357b", 10, 7, 2, 2); P(c, "#d66", 7, 10, 2, 1);
    P(c, "#f48fb1", 0, 11, 16, 5); P(c, "#fff", 7, 12, 2, 2);
  },
  unicorn: (c) => {
    P(c, "#fff", 0, 0, 16, 16);
    ["#ff6b9d", "#ffd36b", "#6bd5ff"].forEach((col, k) => P(c, col, k, k, 16 - k * 2, 1));
    P(c, "#ff6b9d", 4, 7, 2, 3); P(c, "#ff6b9d", 10, 7, 2, 3);
    P(c, "#ffc2d6", 2, 10, 2, 2); P(c, "#ffc2d6", 12, 10, 2, 2); P(c, "#e66", 7, 11, 2, 1);
  },
  cat: (c) => {
    P(c, "#e8923a", 0, 0, 16, 16); P(c, "#c46f1f", 3, 0, 2, 3); P(c, "#c46f1f", 7, 0, 2, 4); P(c, "#c46f1f", 11, 0, 2, 3);
    P(c, "#fff", 4, 6, 3, 3); P(c, "#fff", 9, 6, 3, 3); P(c, "#3fae4f", 5, 6, 2, 3); P(c, "#3fae4f", 10, 6, 2, 3);
    P(c, "#222", 6, 7, 1, 2); P(c, "#222", 11, 7, 1, 2); P(c, "#ff8fa3", 7, 10, 2, 1); P(c, "#222", 6, 11, 1, 1); P(c, "#222", 9, 11, 1, 1);
    P(c, "#fff", 0, 10, 3, 1); P(c, "#fff", 13, 10, 3, 1);
  },
  dragon: (c) => {
    P(c, "#3aa05a", 0, 0, 16, 16); P(c, "#2b7d44", 3, 2, 3, 2); P(c, "#2b7d44", 10, 3, 3, 2);
    P(c, "#fff", 3, 6, 3, 3); P(c, "#fff", 10, 6, 3, 3); P(c, "#222", 4, 7, 1, 2); P(c, "#222", 11, 7, 1, 2);
    P(c, "#e9d36a", 4, 11, 8, 5); P(c, "#fff", 5, 10, 1, 1); P(c, "#fff", 10, 10, 1, 1);
  },
};

// ---------- building helpers ----------
const geo = new THREE.BoxGeometry(1, 1, 1);
function box(parent, m, x, y, z, sx = 1, sy = 1, sz = 1) {
  const b = new THREE.Mesh(geo, m);
  b.position.set(x, y, z);
  b.scale.set(sx, sy, sz);
  b.castShadow = b.receiveShadow = true;
  parent.add(b);
  return b;
}
const flat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
const shiny = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.2, ...extra });

// ---------- terrain (fixed) ----------
const terrain = [];
const grassBlock = [M.gside, M.gside, M.grass, M.dirt, M.gside, M.gside];
for (let x = 0; x < W; x++)
  for (let z = 0; z < D; z++) {
    const m =
      x === 2 ? M.water
      : x >= 6 && x <= 8 && z === 3 ? M.lava
      : x >= 5 && x <= 9 && z >= 1 && z <= 5 ? M.cobble
      : grassBlock;
    const top = box(scene, m, x, 0, z);
    top.userData.ground = { x, z };
    terrain.push(top);
    box(scene, M.dirt, x, -1, z);
    if (x >= 1 && x <= W - 2 && z >= 1 && z <= D - 2) box(scene, M.dirt, x, -2, z);
    if (x >= 3 && x <= W - 4 && z >= 2 && z <= D - 3) box(scene, M.dirt, x, -3, z);
  }
box(scene, M.plank, 2, 0.5, 3, 1, 0.12, 1);
box(scene, M.plank, 2, 0.5, 4, 1, 0.12, 1);

// ---------- loose blocks: every one can be picked up and restacked ----------
const occ = new Map();
const key = (x, y, z) => x + "," + y + "," + z;
const blocks = [], figures = [];
function solid(m, x, y, z, g) {
  const b = box(scene, m, x, y, z);
  if (g) b.geometry = g;
  b.userData = { drag: true, kind: "block", home: { x, y, z }, cell: { x, y, z } };
  occ.set(key(x, y, z), b);
  blocks.push(b);
  return b;
}
// black-stone gate with lava lintel and lightning blocks
for (let y = 1; y <= 3; y++) { solid(M.rock, 5, y, 3); solid(M.rock, 9, y, 3); }
for (let x = 5; x <= 9; x++) solid(x % 2 ? M.lava : M.rock, x, 4, 3);
[[6, 5], [7, 5], [8, 5], [7, 6]].forEach(([x, y]) => solid(M.volt, x, y, 3));
// stone-brick tower (door and window ride along with their blocks)
for (let y = 1; y <= 4; y++) {
  const b = solid(M.brick, 12, y, 3);
  if (y === 1) box(b, flat("#8a5a35"), 0, 0, 0.51, 0.5, 0.95, 0.02);
  if (y === 3) box(b, flat("#8fd3f4"), 0, 0, 0.51, 0.5, 0.5, 0.02);
}
[11, 13].forEach((x) => solid(M.brick, x, 3, 3));
solid(M.brick, 12, 5, 3);
// cherry-blossom trees
function cherryTree(x, z) {
  for (let k = 1; k <= 3; k++) solid(M.bark, x, k, z);
  [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => solid(M.cherry, x + a, 4, z + b));
  solid(M.cherry, x, 5, z);
}
cherryTree(1, 1); cherryTree(1, 5); cherryTree(4, 5);
// five-pointed star that fits inside one cell
function starGeo() {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.22 : 0.5, a = Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    i ? sh.lineTo(px, py) : sh.moveTo(px, py);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  g.translate(0, -0.04, -0.15);
  return g;
}
// Christmas tree: trunk, 3x3 skirt with baubles, plus-shaped middle, tip, star
function xmasTree(x, z) {
  const bauble = [shiny("#e53935"), shiny("#1e88e5"), shiny("#fdd835"), shiny("#e53935")];
  solid(M.bark, x, 1, z);
  let k = 0;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const corner = a !== 0 && b !== 0;
      solid(corner ? bauble[k++] : M.pine, x + a, 2, z + b);
    }
  [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => solid(M.pine, x + a, 3, z + b));
  solid(M.pine, x, 4, z);
  const star = solid(shiny("#ffd33a", { emissive: "#ffb300", emissiveIntensity: 0.6 }), x, 5, z, starGeo());
  gsap.fromTo(star.rotation, { y: -0.5 }, { y: 0.5, duration: 2, yoyo: true, repeat: -1, ease: "sine.inOut" });
}
xmasTree(11, 8);
// Wrapped presents: ribbon on the sides, a bow on top. Some tucked under the tree, some out front.
function gift(base, rib) {
  const side = tex((c) => { P(c, base, 0, 0, 16, 16); P(c, rib, 7, 0, 2, 16); });
  const top = tex((c) => {
    P(c, base, 0, 0, 16, 16); P(c, rib, 7, 0, 2, 16); P(c, rib, 0, 7, 16, 2);
    P(c, rib, 4, 4, 3, 3); P(c, rib, 9, 4, 3, 3); P(c, "#ffffff", 7, 7, 2, 2);
  });
  return [side, side, top, side, side, side];
}
[[10, 1, 8, "#e53935", "#fff3c4"], [12, 1, 8, "#1e88e5", "#e0e0e0"], [11, 1, 9, "#43a047", "#e53935"],
 [10, 1, 9, "#8e24aa", "#fdd835"], [14, 1, 9, "#ffb300", "#e53935"], [15, 1, 9, "#ec407a", "#ffffff"]
].forEach(([x, y, z, base, rib]) => solid(gift(base, rib), x, y, z));

// ---------- figures: stand on top of whatever blocks are beneath ----------
function figure(g, x, z) {
  g.userData = { drag: true, kind: "figure", home: { x, z } };
  g.position.set(x, BASE, z);
  scene.add(g);
  figures.push(g);
}
function character(face, bodyColor, w, h) {
  const g = new THREE.Group();
  const side = flat(bodyColor);
  box(g, [side, side, side, side, tex(faces[face]), side], 0, h / 2, 0, w, h, w);
  return g;
}
function cat() {
  const g = new THREE.Group();
  const o = flat("#e8923a");
  box(g, o, 0, 0.25, -0.1, 0.6, 0.5, 0.85);
  box(g, [o, o, o, o, tex(faces.cat), o], 0, 0.78, 0.22, 0.62, 0.62, 0.62);
  box(g, o, -0.2, 1.17, 0.22, 0.14, 0.2, 0.1);
  box(g, o, 0.2, 1.17, 0.22, 0.14, 0.2, 0.1);
  box(g, flat("#c46f1f"), 0, 0.55, -0.6, 0.12, 0.6, 0.12);
  return g;
}
function chest() {
  const g = new THREE.Group();
  box(g, M.chest, 0, 0.35, 0, 0.9, 0.7, 0.9);
  return g;
}
figure(character("knight", "#8a9099", 0.8, 1.3), 7, 5);
figure(character("princess", "#f48fb1", 0.8, 1.3), 12, 5);
figure(character("unicorn", "#ffffff", 0.9, 0.9), 0, 3);
figure(character("dragon", "#3aa05a", 0.9, 0.9), 3, 3);
figure(cat(), 7, 4);
figure(chest(), 0, 4);
// Cube pup rescue crew (original designs, no logos) and a blocky fire truck
function pupFace(head, muzzle, spots) {
  return tex((c) => {
    P(c, head, 0, 0, 16, 16);
    if (spots) [[2, 2], [11, 1], [13, 6], [1, 9], [12, 12]].forEach(([x, y]) => P(c, "#222", x, y, 2, 2));
    P(c, muzzle, 3, 8, 10, 8);
    P(c, "#222", 4, 5, 3, 4); P(c, "#222", 9, 5, 3, 4); P(c, "#fff", 4, 5, 1, 1); P(c, "#fff", 9, 5, 1, 1);
    P(c, "#222", 6, 8, 4, 2); P(c, "#e55", 7, 11, 2, 2);
  });
}
function pup(head, ear, suit, hat, spots, muzzle = "#f2f2f2") {
  const g = new THREE.Group(), h = flat(head);
  box(g, flat(suit), 0, 0.3, 0, 0.62, 0.6, 0.5);
  box(g, [h, h, h, h, pupFace(head, muzzle, spots), h], 0, 1, 0.02, 0.9, 0.8, 0.8);
  [-1, 1].forEach((sd) => {
    box(g, flat(ear), sd * 0.5, 0.95, 0, 0.12, 0.5, 0.3);
    box(g, flat("#ffffff"), sd * 0.18, 0.06, 0.3, 0.2, 0.12, 0.2);
  });
  box(g, flat(hat), 0, 1.45, 0.02, 1, 0.1, 0.9);
  box(g, flat(hat), 0, 1.65, 0.02, 0.7, 0.3, 0.6);
  return g;
}
function fireTruck() {
  const g = new THREE.Group(), red = flat("#d32f2f"), grey = flat("#b0bec5"), dark = flat("#222");
  box(g, red, 0, 0.55, -0.25, 0.85, 0.55, 1.5);
  box(g, red, 0, 0.7, 0.8, 0.85, 0.8, 0.65);
  box(g, flat("#8fd3f4"), 0, 0.85, 1.13, 0.7, 0.35, 0.04);
  box(g, flat("#fbc02d"), 0, 0.5, -0.25, 0.87, 0.08, 1.5);
  box(g, grey, 0, 0.95, -0.3, 0.35, 0.1, 1.3);
  [-0.15, 0.15].forEach((x) => box(g, grey, x, 1.02, -0.3, 0.05, 0.06, 1.3));
  box(g, shiny("#ff5252"), -0.2, 1.15, 0.8, 0.2, 0.1, 0.2);
  box(g, shiny("#448aff"), 0.2, 1.15, 0.8, 0.2, 0.1, 0.2);
  [-0.28, 0.28].forEach((x) => box(g, flat("#fff59d"), x, 0.55, 1.14, 0.16, 0.14, 0.04));
  [[-0.48, 0.8], [0.48, 0.8], [-0.48, -0.7], [0.48, -0.7]].forEach(([x, z]) => box(g, dark, x, 0.2, z, 0.16, 0.4, 0.4));
  return g;
}
figure(fireTruck(), 6, 9);
figure(pup("#8b9099", "#4a4f57", "#1e56b8", "#1e56b8", false, "#d9b88f"), 8, 7);
figure(pup("#c8955a", "#8a5a2b", "#fbc02d", "#fbc02d", false, "#ecd2a8"), 5, 7);

// ---------- sky: drifting block clouds ----------
const cloudMat = flat("#ffffff");
[[-8, 9, -6], [22, 11, -4], [6, 13, -12], [26, 8, 14], [-6, 10, 18], [12, 14, 22]].forEach(([x, y, z], i) => {
  const c = new THREE.Group();
  c.position.set(x, y, z);
  [[0, 0, 0, 5, 1.2, 3], [-2, 0.5, 0.4, 3, 1, 2.4], [2.2, 0.4, -0.3, 3, 1.1, 2.2], [0.2, 1, 0, 2.5, 0.9, 2]].forEach(([a, b, d, w, h, l]) => {
    const m = box(c, cloudMat, a, b, d, w, h, l);
    m.castShadow = false;
  });
  scene.add(c);
  gsap.to(c.position, { x: x + 4, duration: 9 + i * 2, repeat: -1, yoyo: true, ease: "sine.inOut" });
});

// ---------- dragging ----------
// Free cell above any contiguous stack starting at the ground (1 = on the grass).
const landIdx = (x, z) => { let y = 1; while (occ.has(key(x, y, z))) y++; return y; };
const rest = (o, x, z) => (o.userData.kind === "block" ? landIdx(x, z) : landIdx(x, z) - 0.5);
function settle(skip) {
  figures.forEach((f) => {
    if (f === skip) return;
    gsap.to(f.position, { y: rest(f, Math.round(f.position.x), Math.round(f.position.z)), duration: 0.3, ease: "bounce.out", overwrite: "auto" });
  });
}
const ray = new THREE.Raycaster();
const ptr = new THREE.Vector2();
const ghost = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: "#ffffff" }));
ghost.scale.setScalar(1.03);
ghost.visible = false;
scene.add(ghost);
let held = null;
const setPtr = (e) => {
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
};
// Magnetic placement: aim at a face of any block (or the grass) and the piece
// snaps to the neighbouring cell on that face: on top, or stuck to the side.
function pickTarget() {
  const h = ray.intersectObjects([...blocks.filter((b) => b !== held), ...terrain], true)[0];
  if (!h) return null;
  let o = h.object;
  while (o && !o.userData.cell && !o.userData.ground) o = o.parent;
  if (!o) return null;
  let x, y, z;
  if (o.userData.ground) { x = o.userData.ground.x; z = o.userData.ground.z; y = 1; }
  else {
    const c = o.userData.cell, n = h.face.normal;
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z); // strongest axis, so slanted faces still snap
    if (ax >= ay && ax >= az) x = c.x + Math.sign(n.x), y = c.y, z = c.z;
    else if (ay >= az) x = c.x, y = c.y + Math.sign(n.y), z = c.z;
    else x = c.x, y = c.y, z = c.z + Math.sign(n.z);
  }
  x = THREE.MathUtils.clamp(x, 0, W - 1);
  z = THREE.MathUtils.clamp(z, 0, D - 1);
  y = Math.max(1, y);
  while (occ.has(key(x, y, z)) && y < 16) y++;
  return { x, y, z };
}
function aim(c) {
  const o = held;
  if (o.userData.kind === "block") {
    o.userData.t = c;
    ghost.position.set(c.x, c.y, c.z);
    ghost.visible = true;
    gsap.to(o.position, { x: c.x, y: c.y + 0.6, z: c.z, duration: 0.15, ease: "power2.out", overwrite: "auto" });
  } else {
    o.userData.t = { x: c.x, z: c.z };
    ghost.visible = false;
    gsap.to(o.position, { x: c.x, y: rest(o, c.x, c.z) + 0.6, z: c.z, duration: 0.15, ease: "power2.out", overwrite: "auto" });
  }
}
renderer.domElement.addEventListener("pointerdown", (e) => {
  setPtr(e);
  const h = ray.intersectObjects([...blocks, ...figures], true)[0];
  if (!h) return;
  let o = h.object;
  while (o && !o.userData.drag) o = o.parent;
  if (!o) return;
  held = o;
  controls.enabled = false;
  renderer.domElement.setPointerCapture(e.pointerId);
  if (o.userData.kind === "block") {
    const c = o.userData.cell;
    occ.delete(key(c.x, c.y, c.z));
    o.userData.t = { ...c };
  } else o.userData.t = { x: Math.round(o.position.x), z: Math.round(o.position.z) };
  settle(o);
  aim(o.userData.kind === "block" ? { ...o.userData.t } : { ...o.userData.t });
});
// ---------- bin: drop any piece on it to delete it (Tidy up brings the originals back) ----------
const bin = document.getElementById("bin");
const over = (el, e) => { const r = el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
const removed = [];
function discard(o) {
  const list = o.userData.kind === "block" ? blocks : figures;
  const i = list.indexOf(o);
  if (i > -1) list.splice(i, 1);
  if (o.userData.home) removed.push(o);
  gsap.to(o.scale, { x: 0, y: 0, z: 0, duration: 0.2, overwrite: "auto", onComplete: () => { if (o.userData.home) o.visible = false; else scene.remove(o); } });
}
const onMove = (e) => {
  if (!held) return;
  if (over(bin, e)) { bin.classList.add("hot"); ghost.visible = false; return; }
  bin.classList.remove("hot");
  setPtr(e);
  const c = pickTarget();
  if (c) aim(c);
};
renderer.domElement.addEventListener("pointermove", onMove);
const drop = (e) => {
  if (!held) return;
  bin.classList.remove("hot");
  if (e && e.type === "pointerup" && (over(bin, e) || (held.userData.spawned && over(document.getElementById("tray"), e)))) {
    const o = held;
    held = null; ghost.visible = false; controls.enabled = true;
    discard(o);
    settle();
    return;
  }
  const t = held.userData.t;
  if (held.userData.kind === "block") {
    held.userData.cell = { ...t };
    occ.set(key(t.x, t.y, t.z), held);
    gsap.to(held.position, { x: t.x, y: t.y, z: t.z, duration: 0.4, ease: "bounce.out", overwrite: "auto" });
  } else gsap.to(held.position, { x: t.x, z: t.z, y: rest(held, t.x, t.z), duration: 0.45, ease: "bounce.out", overwrite: "auto" });
  ghost.visible = false;
  held = null;
  controls.enabled = true;
  settle();
};
renderer.domElement.addEventListener("pointerup", drop);
renderer.domElement.addEventListener("pointercancel", drop);

// ---------- block tray: press a swatch and drag a fresh block out ----------
const GIFTS = [["#e53935", "#fff3c4"], ["#1e88e5", "#e0e0e0"], ["#43a047", "#e53935"], ["#8e24aa", "#fdd835"], ["#ffb300", "#e53935"], ["#ec407a", "#ffffff"]].map(([a, b]) => gift(a, b));
const swatches = [];
const TRAY = [
  { label: "Grass", mat: () => grassBlock, img: M.gside }, { label: "Dirt", mat: () => M.dirt, img: M.dirt },
  { label: "Brick", mat: () => M.brick, img: M.brick }, { label: "Rock", mat: () => M.rock, img: M.rock },
  { label: "Cobble", mat: () => M.cobble, img: M.cobble }, { label: "Planks", mat: () => M.plank, img: M.plank },
  { label: "Bark", mat: () => M.bark, img: M.bark }, { label: "Pine", mat: () => M.pine, img: M.pine },
  { label: "Blossom", mat: () => M.cherry, img: M.cherry }, { label: "Lava", mat: () => M.lava, img: M.lava },
  { label: "Lightning", mat: () => M.volt, img: M.volt },
  { label: "Present", mat: () => GIFTS[Math.floor(Math.random() * GIFTS.length)], img: GIFTS[0][2] },
  { label: "Star", mat: () => shiny("#ffd33a", { emissive: "#ffb300", emissiveIntensity: 0.6 }), geo: starGeo, star: true },
];
function spawn(item, e) {
  const b = box(scene, item.mat(), 0, 12, 0);
  if (item.geo) b.geometry = item.geo();
  b.userData = { drag: true, kind: "block", home: null, cell: { x: 0, y: 0, z: 0 }, spawned: true };
  blocks.push(b);
  held = b;
  controls.enabled = false;
  setPtr(e);
  const c = pickTarget() || { x: 8, y: 1, z: 10 };
  b.position.set(c.x, c.y + 4, c.z);
  b.scale.setScalar(0.4);
  gsap.to(b.scale, { x: 1, y: 1, z: 1, duration: 0.25, ease: "back.out(2)" });
  aim(c);
  const end = (ev) => { removeEventListener("pointermove", onMove); removeEventListener("pointerup", end); removeEventListener("pointercancel", end); drop(ev); };
  addEventListener("pointermove", onMove);
  addEventListener("pointerup", end);
  addEventListener("pointercancel", end);
}
const tray = document.getElementById("tray");
TRAY.forEach((item) => {
  const d = document.createElement("div");
  d.className = "swatch";
  d.title = d.ariaLabel = item.label;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 32;
  const cx = cv.getContext("2d");
  cx.imageSmoothingEnabled = false;
  const draw = () => {
    cx.clearRect(0, 0, 32, 32);
    if (item.star) {
      cx.fillStyle = "#ffd33a";
      cx.beginPath();
      for (let k = 0; k < 10; k++) { const r = k % 2 ? 6 : 14, a = -Math.PI / 2 + (k * Math.PI) / 5; cx[k ? "lineTo" : "moveTo"](16 + Math.cos(a) * r, 17 + Math.sin(a) * r); }
      cx.fill();
    } else cx.drawImage(item.img.map.image, 0, 0, 32, 32);
  };
  draw();
  swatches.push({ draw });
  d.appendChild(cv);
  d.addEventListener("pointerdown", (e) => { e.preventDefault(); if (!held) spawn(item, e); });
  tray.appendChild(d);
});

document.getElementById("reset").addEventListener("click", () => {
  occ.clear();
  removed.splice(0).forEach((o) => { // bring back anything that went in the bin
    const h = o.userData.home;
    o.visible = true;
    o.scale.set(0, 0, 0);
    (o.userData.kind === "block" ? blocks : figures).push(o);
    o.position.set(h.x, o.userData.kind === "block" ? h.y : BASE, h.z);
    gsap.to(o.scale, { x: 1, y: 1, z: 1, duration: 0.4, ease: "back.out(2)", overwrite: "auto" });
  });
  blocks.filter((b) => !b.userData.home).forEach((b) =>
    gsap.to(b.scale, { x: 0, y: 0, z: 0, duration: 0.25, onComplete: () => { scene.remove(b); const k = blocks.indexOf(b); if (k > -1) blocks.splice(k, 1); } })
  );
  blocks.forEach((b) => { const h = b.userData.home; if (h) { b.userData.cell = { ...h }; occ.set(key(h.x, h.y, h.z), b); } });
  [...blocks, ...figures].forEach((o, k) => {
    const h = o.userData.home;
    if (!h) return;
    gsap.to(o.position, { x: h.x, z: h.z, y: o.userData.kind === "block" ? h.y : rest(o, h.x, h.z), duration: 0.7, delay: k * 0.01, ease: "power3.inOut", overwrite: "auto" });
  });
});

// ---------- summer / winter theme ----------
const winterMats = {
  grass: tex((c, s) => each(c, (i, j) => hsl(205, 25, 94, 6, i, j, s)), 21),
  gside: tex((c, s) => each(c, (i, j) => (j < 4 + (n(i, 0, s) > 0.5 ? 1 : 0) ? hsl(205, 25, 94, 6, i, j, s) : hsl(28, 45, 32, 10, i, j, s))), 22),
  water: tex((c, s) => each(c, (i, j) => (n(i >> 1, j, s) > 0.8 ? "hsl(190 60% 94%)" : hsl(195, 55, 76, 8, i, j, s))), 23),
  cherry: tex((c, s) => each(c, (i, j) => (n(i, j, s) > 0.75 ? hsl(340, 40, 82, 6, i, j, s) : hsl(200, 35, 92, 6, i, j, s))), 24),
  pine: tex((c, s) => each(c, (i, j) => (n(i, j, s) > 0.62 ? hsl(200, 30, 94, 5, i, j, s) : hsl(140, 40, 24, 10, i, j, s))), 25),
};
const dayMaps = Object.fromEntries(Object.keys(winterMats).map((k) => [k, M[k].map]));
const snowFlakes = new THREE.Group();
snowFlakes.visible = false;
scene.add(snowFlakes);
const flakeMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
const flakeTweens = [];
for (let i = 0; i < 140; i++) {
  const m = new THREE.Mesh(geo, flakeMat);
  m.scale.setScalar(0.1 + Math.random() * 0.12);
  m.position.set(-8 + Math.random() * (W + 16), 0, -8 + Math.random() * (D + 16));
  snowFlakes.add(m);
  flakeTweens.push(gsap.fromTo(m.position, { y: 18 }, { y: -4, duration: 7 + Math.random() * 7, ease: "none", repeat: -1, delay: -Math.random() * 14, paused: true }));
  flakeTweens.push(gsap.to(m.position, { x: "+=1.6", duration: 2 + Math.random() * 2, yoyo: true, repeat: -1, ease: "sine.inOut", paused: true }));
}
const themeBtn = document.getElementById("theme");
let winter = false;
function setTheme(w) {
  winter = w;
  document.body.dataset.theme = w ? "winter" : "day";
  Object.keys(winterMats).forEach((k) => { M[k].map = w ? winterMats[k].map : dayMaps[k]; M[k].needsUpdate = true; });
  gsap.to(hemi, { intensity: w ? 1.9 : 2.2, duration: 0.6 });
  gsap.to(sun, { intensity: w ? 1.8 : 2.6, duration: 0.6 });
  hemi.color.set(w ? "#dbe7ff" : "#ffffff");
  hemi.groundColor.set(w ? "#8c9cb8" : "#6a8f3a");
  sun.color.set(w ? "#dfe9ff" : "#fff3d0");
  cloudMat.color.set(w ? "#dce3ee" : "#ffffff");
  snowFlakes.visible = w;
  flakeTweens.forEach((t) => (w ? t.play() : t.pause()));
  swatches.forEach((r) => r.draw());
  themeBtn.setAttribute("aria-pressed", String(w));
}
themeBtn.addEventListener("click", () => setTheme(!winter));

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});
