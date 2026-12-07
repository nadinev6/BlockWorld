import * as THREE from 'three';
import { createPixelTexture } from './textures.js';

const sharedBox = new THREE.BoxGeometry(1, 1, 1);

function part(parent, mat, x, y, z, sx, sy, sz) {
  const m = new THREE.Mesh(sharedBox, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const flat = (color, roughness = 0.85, metalness = 0.05) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const shiny = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.35, ...extra });

const fill = (c, col, x, y, w, h) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

export function createStarGeometry() {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.22 : 0.48;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) sh.moveTo(px, py);
    else sh.lineTo(px, py);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: 0.28,
    bevelEnabled: true,
    bevelSize: 0.035,
    bevelThickness: 0.035,
    bevelSegments: 2,
  });
  g.translate(0, -0.03, -0.14);
  return g;
}

export function createKnightModel(aniso) {
  const g = new THREE.Group();
  const armor = flat('#94a3b8', 0.35, 0.55);
  const tunic = flat('#e58a2c', 0.85, 0.0);
  const teal = flat('#2fb5a0', 0.55, 0.1);
  const faceTex = createPixelTexture(
    (c) => {
      fill(c, '#8a9099', 0, 0, 16, 6);
      fill(c, '#2fb5a0', 0, 2, 2, 6);
      fill(c, '#2fb5a0', 14, 2, 2, 6);
      fill(c, '#f2c9a5', 2, 5, 12, 6);
      fill(c, '#222', 4, 7, 2, 2);
      fill(c, '#222', 10, 7, 2, 2);
      fill(c, '#a33', 6, 10, 4, 1);
      fill(c, '#8a9099', 0, 11, 16, 5);
    },
    51,
    aniso,
  );
  const headMat = [armor, armor, armor, armor, new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.7 }), armor];
  part(g, armor, -0.16, 0.2, 0, 0.22, 0.4, 0.25);
  part(g, armor, 0.16, 0.2, 0, 0.22, 0.4, 0.25);
  part(g, tunic, 0, 0.62, 0, 0.62, 0.48, 0.42);
  part(g, headMat, 0, 1.14, 0, 0.64, 0.58, 0.62);
  part(g, teal, 0, 1.52, -0.06, 0.18, 0.22, 0.45);
  part(g, shiny('#f59e0b'), 0.4, 0.65, 0.1, 0.12, 0.46, 0.36);
  return g;
}

export function createPrincessModel(aniso) {
  const g = new THREE.Group();
  const pink = flat('#f48fb1', 0.78, 0.04);
  const hair = flat('#f6d34a', 0.75, 0.05);
  const gold = shiny('#ffd54f');
  const faceTex = createPixelTexture(
    (c) => {
      fill(c, '#f6d34a', 0, 0, 16, 6);
      fill(c, '#f6d34a', 0, 0, 2, 11);
      fill(c, '#f6d34a', 14, 0, 2, 11);
      fill(c, '#f2c9a5', 2, 5, 12, 6);
      fill(c, '#c0357b', 4, 7, 2, 2);
      fill(c, '#c0357b', 10, 7, 2, 2);
      fill(c, '#d66', 7, 10, 2, 1);
      fill(c, '#f48fb1', 0, 11, 16, 5);
    },
    52,
    aniso,
  );
  const headMat = [hair, hair, hair, hair, new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.7 }), hair];
  part(g, pink, 0, 0.3, 0, 0.76, 0.6, 0.62);
  part(g, pink, 0, 0.75, 0, 0.52, 0.35, 0.4);
  part(g, headMat, 0, 1.2, 0, 0.6, 0.56, 0.58);
  part(g, gold, 0, 1.55, 0, 0.36, 0.14, 0.36);
  part(g, shiny('#ec4899'), 0, 1.65, 0.12, 0.1, 0.1, 0.1);
  return g;
}

export function createUnicornModel(aniso) {
  const g = new THREE.Group();
  const white = flat('#ffffff', 0.72, 0.02);
  const horn = shiny('#ffd54f', { emissive: '#f59e0b', emissiveIntensity: 0.2 });
  const faceTex = createPixelTexture(
    (c) => {
      fill(c, '#ffffff', 0, 0, 16, 16);
      ['#ff6b9d', '#ffd36b', '#6bd5ff'].forEach((col, k) => fill(c, col, k, k, 16 - k * 2, 1));
      fill(c, '#ff6b9d', 4, 7, 2, 3);
      fill(c, '#ff6b9d', 10, 7, 2, 3);
      fill(c, '#ffc2d6', 2, 10, 2, 2);
      fill(c, '#ffc2d6', 12, 10, 2, 2);
      fill(c, '#e66', 7, 11, 2, 1);
    },
    53,
    aniso,
  );
  const headMat = [white, white, white, white, new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.7 }), white];
  [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0.22],
    [0.22, 0.22],
  ].forEach(([lx, lz]) => part(g, white, lx, 0.18, lz, 0.18, 0.36, 0.18));
  part(g, white, 0, 0.52, 0, 0.62, 0.44, 0.72);
  part(g, headMat, 0, 0.92, 0.22, 0.56, 0.54, 0.56);
  part(g, horn, 0, 1.32, 0.34, 0.1, 0.32, 0.1);
  part(g, flat('#ff6b9d', 0.6), 0, 0.85, -0.28, 0.18, 0.4, 0.25);
  return g;
}

export function createCatModel(aniso) {
  const g = new THREE.Group();
  const orange = flat('#e8923a', 0.82);
  const stripe = flat('#c46f1f', 0.85);
  const faceTex = createPixelTexture(
    (c) => {
      fill(c, '#e8923a', 0, 0, 16, 16);
      fill(c, '#c46f1f', 3, 0, 2, 3);
      fill(c, '#c46f1f', 7, 0, 2, 4);
      fill(c, '#c46f1f', 11, 0, 2, 3);
      fill(c, '#fff', 4, 6, 3, 3);
      fill(c, '#fff', 9, 6, 3, 3);
      fill(c, '#3fae4f', 5, 6, 2, 3);
      fill(c, '#3fae4f', 10, 6, 2, 3);
      fill(c, '#222', 6, 7, 1, 2);
      fill(c, '#222', 11, 7, 1, 2);
      fill(c, '#ff8fa3', 7, 10, 2, 1);
      fill(c, '#fff', 0, 10, 3, 1);
      fill(c, '#fff', 13, 10, 3, 1);
    },
    54,
    aniso,
  );
  part(g, orange, 0, 0.26, -0.08, 0.56, 0.52, 0.8);
  part(g, [orange, orange, orange, orange, new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.78 }), orange], 0, 0.76, 0.22, 0.6, 0.58, 0.58);
  part(g, orange, -0.2, 1.12, 0.22, 0.14, 0.18, 0.1);
  part(g, orange, 0.2, 1.12, 0.22, 0.14, 0.18, 0.1);
  part(g, stripe, 0, 0.54, -0.56, 0.12, 0.56, 0.12);
  return g;
}

export function createDragonModel(aniso) {
  const g = new THREE.Group();
  const green = flat('#3aa05a', 0.75);
  const belly = flat('#e9d36a', 0.8);
  const wing = flat('#2b7d44', 0.65);
  const faceTex = createPixelTexture(
    (c) => {
      fill(c, '#3aa05a', 0, 0, 16, 16);
      fill(c, '#2b7d44', 3, 2, 3, 2);
      fill(c, '#2b7d44', 10, 3, 3, 2);
      fill(c, '#fff', 3, 6, 3, 3);
      fill(c, '#fff', 10, 6, 3, 3);
      fill(c, '#222', 4, 7, 1, 2);
      fill(c, '#222', 11, 7, 1, 2);
      fill(c, '#e9d36a', 4, 11, 8, 5);
      fill(c, '#fff', 5, 10, 1, 1);
      fill(c, '#fff', 10, 10, 1, 1);
    },
    55,
    aniso,
  );
  part(g, green, 0, 0.34, 0, 0.66, 0.68, 0.78);
  part(g, belly, 0, 0.32, 0.34, 0.42, 0.46, 0.12);
  part(g, [green, green, green, green, new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.7 }), green], 0, 0.84, 0.2, 0.64, 0.54, 0.58);
  part(g, wing, -0.5, 0.6, -0.1, 0.35, 0.42, 0.1);
  part(g, wing, 0.5, 0.6, -0.1, 0.35, 0.42, 0.1);
  part(g, belly, -0.18, 1.18, 0.2, 0.1, 0.18, 0.1);
  part(g, belly, 0.18, 1.18, 0.2, 0.1, 0.18, 0.1);
  return g;
}

export function createChestModel(chestMat) {
  const g = new THREE.Group();
  const gold = shiny('#eab308');
  part(g, chestMat, 0, 0.26, 0, 0.88, 0.52, 0.78);
  part(g, chestMat, 0, 0.6, 0, 0.9, 0.2, 0.8);
  part(g, gold, 0, 0.48, 0.41, 0.18, 0.22, 0.06);
  return g;
}

function makePupFace(head, muzzle, aniso) {
  return createPixelTexture(
    (c) => {
      fill(c, head, 0, 0, 16, 16);
      fill(c, muzzle, 3, 8, 10, 8);
      fill(c, '#222', 4, 5, 3, 4);
      fill(c, '#222', 9, 5, 3, 4);
      fill(c, '#fff', 4, 5, 1, 1);
      fill(c, '#fff', 9, 5, 1, 1);
      fill(c, '#222', 6, 8, 4, 2);
      fill(c, '#e55', 7, 11, 2, 2);
    },
    56,
    aniso,
  );
}

export function createPupModel(headCol, earCol, suitCol, hatCol, muzzleCol, aniso) {
  const g = new THREE.Group();
  const hMat = flat(headCol, 0.82);
  const fTex = makePupFace(headCol, muzzleCol, aniso);
  part(g, flat(suitCol, 0.75), 0, 0.3, 0, 0.6, 0.56, 0.48);
  part(g, [hMat, hMat, hMat, hMat, new THREE.MeshStandardMaterial({ map: fTex, roughness: 0.72 }), hMat], 0, 0.92, 0.02, 0.82, 0.72, 0.72);
  [-1, 1].forEach((sd) => {
    part(g, flat(earCol, 0.85), sd * 0.46, 0.88, 0, 0.12, 0.46, 0.28);
    part(g, flat('#ffffff', 0.85), sd * 0.16, 0.06, 0.26, 0.18, 0.12, 0.18);
  });
  part(g, flat(hatCol, 0.45, 0.15), 0, 1.32, 0.02, 0.92, 0.1, 0.82);
  part(g, flat(hatCol, 0.45, 0.15), 0, 1.5, 0.02, 0.64, 0.26, 0.56);
  return g;
}

export function createFireTruckModel() {
  const g = new THREE.Group();
  const red = shiny('#d32f2f', { metalness: 0.15, roughness: 0.35 });
  const grey = flat('#b0bec5', 0.35, 0.65);
  const dark = flat('#1e293b', 0.9);
  part(g, red, 0, 0.48, -0.25, 0.86, 0.52, 1.45);
  part(g, red, 0, 0.62, 0.78, 0.86, 0.78, 0.62);
  part(g, shiny('#8fd3f4', { roughness: 0.15 }), 0, 0.78, 1.1, 0.7, 0.34, 0.04);
  part(g, flat('#fbc02d', 0.5), 0, 0.44, -0.25, 0.88, 0.08, 1.46);
  part(g, grey, 0, 0.86, -0.28, 0.34, 0.1, 1.25);
  part(g, shiny('#ff5252', { emissive: '#ff1744', emissiveIntensity: 0.4 }), -0.2, 1.06, 0.78, 0.18, 0.1, 0.18);
  part(g, shiny('#448aff', { emissive: '#2979ff', emissiveIntensity: 0.4 }), 0.2, 1.06, 0.78, 0.18, 0.1, 0.18);
  [
    [-0.46, 0.76],
    [0.46, 0.76],
    [-0.46, -0.68],
    [0.46, -0.68],
  ].forEach(([x, z]) => part(g, dark, x, 0.18, z, 0.14, 0.36, 0.36));
  return g;
}

export function createSnowmanModel() {
  const g = new THREE.Group();
  const snow = flat('#f8fafc', 0.85);
  const coal = flat('#1e293b', 0.9);
  const scarf = flat('#ef4444', 0.75);
  part(g, snow, 0, 0.35, 0, 0.8, 0.7, 0.8);
  part(g, snow, 0, 0.9, 0, 0.62, 0.52, 0.62);
  part(g, scarf, 0, 1.16, 0, 0.66, 0.12, 0.66);
  part(g, snow, 0, 1.42, 0, 0.48, 0.46, 0.48);
  part(g, flat('#f97316', 0.65), 0, 1.4, 0.32, 0.1, 0.1, 0.22);
  part(g, coal, -0.1, 1.5, 0.25, 0.07, 0.07, 0.05);
  part(g, coal, 0.1, 1.5, 0.25, 0.07, 0.07, 0.05);
  part(g, coal, 0, 1.7, 0, 0.62, 0.08, 0.62);
  part(g, coal, 0, 1.9, 0, 0.4, 0.34, 0.4);
  return g;
}

export function createCloudBuddyModel() {
  const g = new THREE.Group();
  const fluff = flat('#ffffff', 0.92);
  const cheek = flat('#fda4af', 0.7);
  const eye = flat('#334155', 0.4);
  part(g, fluff, 0, 0.45, 0, 0.92, 0.56, 0.7);
  part(g, fluff, -0.35, 0.52, 0, 0.44, 0.42, 0.52);
  part(g, fluff, 0.35, 0.52, 0, 0.44, 0.42, 0.52);
  part(g, fluff, 0, 0.76, 0, 0.54, 0.38, 0.52);
  part(g, eye, -0.16, 0.52, 0.37, 0.08, 0.12, 0.04);
  part(g, eye, 0.16, 0.52, 0.37, 0.08, 0.12, 0.04);
  part(g, cheek, -0.26, 0.42, 0.36, 0.12, 0.08, 0.04);
  part(g, cheek, 0.26, 0.42, 0.36, 0.12, 0.08, 0.04);
  part(g, shiny('#fde047', { emissive: '#facc15', emissiveIntensity: 0.35 }), 0, 1.15, 0, 0.48, 0.08, 0.48);
  return g;
}

export function createSpaceRoverModel() {
  const g = new THREE.Group();
  const body = shiny('#e2e8f0', { metalness: 0.6, roughness: 0.28 });
  const solar = shiny('#1d4ed8', { metalness: 0.75, roughness: 0.2 });
  const wheel = flat('#334155', 0.9);
  const gold = shiny('#fbbf24', { metalness: 0.8, roughness: 0.25 });
  part(g, body, 0, 0.42, 0, 0.82, 0.44, 1.05);
  part(g, solar, -0.58, 0.54, 0, 0.36, 0.06, 0.8);
  part(g, solar, 0.58, 0.54, 0, 0.36, 0.06, 0.8);
  part(g, gold, 0, 0.82, -0.2, 0.1, 0.36, 0.1);
  part(g, body, 0, 1.04, -0.2, 0.44, 0.12, 0.44);
  part(g, shiny('#38bdf8', { emissive: '#0ea5e9', emissiveIntensity: 0.5 }), 0, 0.48, 0.54, 0.44, 0.2, 0.06);
  [
    [-0.44, 0.36],
    [0.44, 0.36],
    [-0.44, -0.36],
    [0.44, -0.36],
  ].forEach(([x, z]) => part(g, wheel, x, 0.18, z, 0.16, 0.36, 0.36));
  return g;
}
