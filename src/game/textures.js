import * as THREE from 'three';

const S = 16;

function hashNoise(x, y, s) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(s + 7, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const fillPixel = (c, col, x, y, w, h) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

const forEachPixel = (c, fn) => {
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      fillPixel(c, fn(i, j), i, j, 1, 1);
    }
  }
};

const hsl = (h, s, l, k, i, j, sd) =>
  `hsl(${h} ${s}% ${l + (hashNoise(i, j, sd) - 0.5) * k}%)`;

function makeCanvas(draw, seed = 1) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  draw(ctx, seed);
  return cv;
}

export function createPixelTexture(draw, seed = 1, maxAnisotropy = 4) {
  const cv = makeCanvas(draw, seed);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.anisotropy = maxAnisotropy;
  return t;
}

export function createMaterialBank(maxAnisotropy) {
  const texturesToDispose = [];
  const materialsToDispose = [];

  const makeMat = (draw, seed = 1, opts = {}) => {
    const t = createPixelTexture(draw, seed, maxAnisotropy);
    texturesToDispose.push(t);
    const m = new THREE.MeshStandardMaterial({
      map: t,
      roughness: 0.88,
      metalness: 0.04,
      ...opts,
    });
    materialsToDispose.push(m);
    return m;
  };

  const M = {
    grass: makeMat((c, s) => forEachPixel(c, (i, j) => hsl(102, 60, 46, 12, i, j, s)), 1),
    dirt: makeMat((c, s) => forEachPixel(c, (i, j) => hsl(28, 48, 35, 10, i, j, s)), 2),
    gside: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          j < 3 + (hashNoise(i, 0, s) > 0.5 ? 1 : 0)
            ? hsl(102, 60, 46, 12, i, j, s)
            : hsl(28, 48, 35, 10, i, j, s),
        ),
      3,
    ),
    water: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          hashNoise(i >> 1, j, s) > 0.78 ? 'hsl(190 95% 80%)' : hsl(195, 92, 54, 8, i, j, s),
        ),
      4,
      { roughness: 0.22, metalness: 0.08 },
    ),
    brick: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          j % 5 === 4 || (i + ((j / 5) | 0) * 4) % 8 === 0
            ? 'hsl(0 0% 54%)'
            : hsl(0, 0, 82, 8, i, j, s),
        ),
      5,
    ),
    rock: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          hashNoise(i >> 1, j >> 1, s) > 0.7 ? hsl(230, 10, 36, 6, i, j, s) : hsl(230, 10, 22, 8, i, j, s),
        ),
      6,
    ),
    cobble: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          hashNoise(i >> 1, j >> 1, s) > 0.5 ? hsl(0, 0, 70, 8, i, j, s) : hsl(0, 0, 55, 8, i, j, s),
        ),
      7,
    ),
    lava: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          hashNoise(i >> 1, j >> 1, s) > 0.54 ? hsl(42, 100, 58, 12, i, j, s) : hsl(10, 96, 48, 10, i, j, s),
        ),
      8,
      { emissive: new THREE.Color('#ff5722'), emissiveIntensity: 0.45, roughness: 0.4 },
    ),
    volt: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          hashNoise(i, j, s) > 0.84 ? 'hsl(280 95% 88%)' : hsl(272, 74, 46, 12, i, j, s),
        ),
      9,
      { emissive: new THREE.Color('#9c27b0'), emissiveIntensity: 0.4, roughness: 0.35 },
    ),
    cherry: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          hashNoise(i, j, s) > 0.72 ? hsl(340, 78, 72, 6, i, j, s) : hsl(345, 74, 86, 6, i, j, s),
        ),
      10,
    ),
    bark: makeMat((c, s) => forEachPixel(c, (i) => hsl(28, 38, 30, 8, i >> 1, 0, s)), 11),
    plank: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) => (j % 4 === 3 ? 'hsl(28 45% 24%)' : hsl(30, 54, 45, 7, i, j, s))),
      12,
    ),
    pine: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          hashNoise(i, j, s) > 0.8 ? hsl(120, 52, 44, 6, i, j, s) : hsl(135, 48, 28, 10, i, j, s),
        ),
      15,
    ),
    chest: makeMat(
      (c, s) => {
        forEachPixel(c, (i, j) => hsl(28, 42, 36, 8, i, j, s));
        fillPixel(c, '#d9b24a', 0, 6, 16, 2);
        fillPixel(c, '#d9b24a', 7, 5, 2, 4);
      },
      14,
      { roughness: 0.65 },
    ),
    snow: makeMat((c, s) => forEachPixel(c, (i, j) => hsl(205, 30, 95, 6, i, j, s)), 30, { roughness: 0.7 }),
    ice: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          (i + j) % 7 === 0 ? 'hsl(195 95% 95%)' : hsl(196, 84, 76, 10, i, j, s),
        ),
      31,
      { roughness: 0.18, metalness: 0.15 },
    ),
    candy: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          (i + j) % 4 < 2 ? hsl(335, 90, 74, 6, i, j, s) : hsl(45, 96, 93, 5, i, j, s),
        ),
      32,
      { roughness: 0.35 },
    ),
    cloud: makeMat((c, s) => forEachPixel(c, (i, j) => hsl(210, 40, 98, 4, i, j, s)), 33, { roughness: 0.95 }),
    rainbow: makeMat(
      (c) => {
        const cols = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'];
        for (let j = 0; j < S; j++) {
          fillPixel(c, cols[Math.floor((j / S) * cols.length)], 0, j, S, 1);
        }
      },
      34,
      { roughness: 0.4 },
    ),
    bounce: makeMat(
      (c) => {
        fillPixel(c, '#00c853', 0, 0, 16, 16);
        fillPixel(c, '#69f0ae', 2, 2, 12, 12);
        fillPixel(c, '#ffffff', 5, 6, 6, 2);
        fillPixel(c, '#ffffff', 7, 4, 2, 6);
        fillPixel(c, '#007e33', 0, 13, 16, 3);
      },
      35,
      { emissive: new THREE.Color('#00e676'), emissiveIntensity: 0.25, roughness: 0.3 },
    ),
    basalt: makeMat(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          hashNoise(i, j >> 1, s) > 0.65 ? hsl(245, 14, 30, 6, i, j, s) : hsl(245, 12, 18, 6, i, j, s),
        ),
      36,
    ),
    space: makeMat(
      (c, s) => {
        forEachPixel(c, (i, j) => hsl(220, 20, 68, 6, i, j, s));
        fillPixel(c, '#38bdf8', 3, 3, 10, 2);
        fillPixel(c, '#38bdf8', 3, 11, 10, 2);
        fillPixel(c, '#334155', 1, 1, 2, 2);
        fillPixel(c, '#334155', 13, 1, 2, 2);
        fillPixel(c, '#334155', 1, 13, 2, 2);
        fillPixel(c, '#334155', 13, 13, 2, 2);
      },
      37,
      { metalness: 0.55, roughness: 0.35 },
    ),
  };

  const winterTex = {
    grass: createPixelTexture((c, s) => forEachPixel(c, (i, j) => hsl(205, 28, 94, 6, i, j, s)), 21, maxAnisotropy),
    gside: createPixelTexture(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          j < 4 + (hashNoise(i, 0, s) > 0.5 ? 1 : 0)
            ? hsl(205, 28, 94, 6, i, j, s)
            : hsl(28, 45, 33, 10, i, j, s),
        ),
      22,
      maxAnisotropy,
    ),
    water: createPixelTexture(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          hashNoise(i >> 1, j, s) > 0.8 ? 'hsl(190 60% 94%)' : hsl(195, 55, 76, 8, i, j, s),
        ),
      23,
      maxAnisotropy,
    ),
    cherry: createPixelTexture(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          hashNoise(i, j, s) > 0.75 ? hsl(340, 40, 82, 6, i, j, s) : hsl(200, 35, 92, 6, i, j, s),
        ),
      24,
      maxAnisotropy,
    ),
    pine: createPixelTexture(
      (c, s) =>
        forEachPixel(c, (i, j) =>
          hashNoise(i, j, s) > 0.62 ? hsl(200, 30, 94, 5, i, j, s) : hsl(140, 40, 24, 10, i, j, s),
        ),
      25,
      maxAnisotropy,
    ),
  };
  Object.values(winterTex).forEach((t) => texturesToDispose.push(t));
  const summerTex = Object.fromEntries(Object.keys(winterTex).map((k) => [k, M[k].map]));

  const grassBlock = [M.gside, M.gside, M.grass, M.dirt, M.gside, M.gside];

  function makeGiftMats(base, rib) {
    const sideTex = createPixelTexture((c) => {
      fillPixel(c, base, 0, 0, 16, 16);
      fillPixel(c, rib, 7, 0, 2, 16);
    }, 40, maxAnisotropy);
    const topTex = createPixelTexture((c) => {
      fillPixel(c, base, 0, 0, 16, 16);
      fillPixel(c, rib, 7, 0, 2, 16);
      fillPixel(c, rib, 0, 7, 16, 2);
      fillPixel(c, rib, 4, 4, 3, 3);
      fillPixel(c, rib, 9, 4, 3, 3);
      fillPixel(c, '#ffffff', 7, 7, 2, 2);
    }, 41, maxAnisotropy);
    texturesToDispose.push(sideTex, topTex);
    const side = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.6 });
    const top = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.55 });
    materialsToDispose.push(side, top);
    return [side, side, top, side, side, side];
  }

  const gifts = [
    ['#e53935', '#fff3c4'],
    ['#1e88e5', '#e0e0e0'],
    ['#43a047', '#e53935'],
    ['#8e24aa', '#fdd835'],
    ['#ffb300', '#e53935'],
    ['#ec407a', '#ffffff'],
  ].map(([b, r]) => makeGiftMats(b, r));

  const starMat = new THREE.MeshStandardMaterial({
    color: '#ffd33a',
    emissive: '#ffb300',
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.65,
  });
  materialsToDispose.push(starMat);

  const swatchSpecs = [
    { kind: 'grass', label: 'Grass', mat: M.gside },
    { kind: 'dirt', label: 'Dirt', mat: M.dirt },
    { kind: 'brick', label: 'Brick', mat: M.brick },
    { kind: 'cobble', label: 'Cobble', mat: M.cobble },
    { kind: 'plank', label: 'Planks', mat: M.plank },
    { kind: 'bark', label: 'Bark', mat: M.bark },
    { kind: 'cherry', label: 'Blossom', mat: M.cherry },
    { kind: 'pine', label: 'Pine', mat: M.pine },
    { kind: 'snow', label: 'Snow', mat: M.snow },
    { kind: 'ice', label: 'Ice', mat: M.ice },
    { kind: 'candy', label: 'Candy', mat: M.candy },
    { kind: 'cloud', label: 'Cloud', mat: M.cloud },
    { kind: 'rainbow', label: 'Rainbow', mat: M.rainbow },
    { kind: 'bounce', label: 'Bouncy', mat: M.bounce },
    { kind: 'rock', label: 'Rock', mat: M.rock },
    { kind: 'lava', label: 'Lava', mat: M.lava },
    { kind: 'volt', label: 'Lightning', mat: M.volt },
    { kind: 'space', label: 'Space', mat: M.space },
    { kind: 'gift', label: 'Present', mat: gifts[0][2] },
    { kind: 'star', label: 'Star', star: true },
  ];

  const renderSwatchUrl = (item) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const cx = cv.getContext('2d');
    cx.imageSmoothingEnabled = false;
    if (item.star) {
      cx.fillStyle = '#0f172a';
      cx.fillRect(0, 0, 32, 32);
      cx.fillStyle = '#ffd33a';
      cx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 6 : 13;
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const px = 16 + Math.cos(a) * r;
        const py = 17 + Math.sin(a) * r;
        if (k === 0) cx.moveTo(px, py);
        else cx.lineTo(px, py);
      }
      cx.closePath();
      cx.fill();
    } else if (item.mat && item.mat.map && item.mat.map.image) {
      cx.drawImage(item.mat.map.image, 0, 0, 32, 32);
    }
    return cv.toDataURL();
  };

  const swatches = swatchSpecs.map((spec) => ({
    kind: spec.kind,
    label: spec.label,
    dataUrl: renderSwatchUrl(spec),
  }));

  const setTheme = (theme) => {
    const isWinter = theme === 'winter';
    Object.keys(winterTex).forEach((k) => {
      M[k].map = isWinter ? winterTex[k] : summerTex[k];
      M[k].needsUpdate = true;
    });
    swatches.forEach((sw, i) => {
      sw.dataUrl = renderSwatchUrl(swatchSpecs[i]);
    });
  };

  const getMaterialForBlock = (kind) => {
    if (kind === 'grass') return grassBlock;
    if (kind === 'gift') return gifts[Math.floor(Math.random() * gifts.length)];
    if (kind === 'star') return starMat;
    return M[kind] || M.brick;
  };

  return {
    materials: M,
    grassBlock,
    gifts,
    starMat,
    swatches,
    setTheme,
    getMaterialForBlock,
    dispose: () => {
      texturesToDispose.forEach((t) => t.dispose());
      materialsToDispose.forEach((m) => m.dispose());
    },
  };
}
