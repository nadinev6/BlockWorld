import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sfx } from './audio.js';
import {
  BASE_GRAVITY,
  JUMP_SPEED,
  OCEAN_Y,
  PLATFORMS,
  PLAYER_EYE,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  REACH_DIST_CLOSE,
  REACH_DIST_SKY,
  WALK_SPEED,
  WORLD_MAX_X,
  WORLD_MAX_Z,
  WORLD_MIN_X,
  WORLD_MIN_Z,
} from './config.js';
import {
  createCatModel,
  createChestModel,
  createCloudBuddyModel,
  createDragonModel,
  createFireTruckModel,
  createKnightModel,
  createPrincessModel,
  createPupModel,
  createSnowmanModel,
  createSpaceRoverModel,
  createStarGeometry,
  createUnicornModel,
} from './models.js';
import { clearWorldSave, loadWorldSave, saveWorldState } from './storage.js';
import { createMaterialBank } from './textures.js';
import { buildWorldBlueprint } from './worldData.js';

// Pre-allocated math helpers (zero GC inside animation loop)
const _dummy = new THREE.Object3D();
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _ndcCenter = new THREE.Vector2(0, 0);
const _ndcPointer = new THREE.Vector2(0, 0);

const cellKey = (x, y, z) => `${x},${y},${z}`;

function detectSoftwareWebGL() {
  try {
    const cv = document.createElement('canvas');
    const gl = cv.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class BlockWorldEngine {
  constructor(container, onStateChange) {
    this.container = container;
    this.onStateChange = onStateChange;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.starGeo = createStarGeometry();
    this.blueprint = buildWorldBlueprint();

    this.worldGroup = new THREE.Group();
    this.terrainGroup = new THREE.Group();
    this.blocksGroup = new THREE.Group();
    this.starsGroup = new THREE.Group();
    this.friendsGroup = new THREE.Group();
    this.snowGroup = new THREE.Group();

    this.clouds = [];
    this.snowParticles = [];
    this.animatedStars = [];
    this.occ = new Map();
    this.blocks = [];
    this.friends = [];
    this.rayTargets = [];
    this.staticRayTargets = [];
    this.distantColliders = [];
    this.collectibleStars = [];
    this.instancedTerrains = [];

    // Player & unified zoom camera state
    this.playerPos = new THREE.Vector3(8.5, 0.5, 10.6);
    this.playerVel = new THREE.Vector3(0, 0, 0);
    this.smoothEyeY = 0.5 + PLAYER_EYE;
    this.yaw = 0;
    this.pitch = -0.16;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.stepCooldown = 0;
    this.currentFov = 62;
    this.bounceCooldown = 0;
    this.bobTimer = 0;

    // Continuous blend: 0 = Close Explore View (board clearly framed), 1 = Elevated Sky View
    this.viewBlend = 0.14;
    this.targetViewBlend = 0.14;
    this.lastEmittedBlend = 0.14;

    // Input state
    this.keys = new Set();
    this.virtualMove = { x: 0, z: 0 };
    this.activePointers = new Map();
    this.prevPinchDist = null;
    this.isDraggingLook = false;
    this.isTrayDragging = false;
    this.held = null;
    this.pendingFriend = null;
    this.binElement = null;
    this.starCaseElement = null;
    this.dragDist = 0;
    this.lastPointer = { x: 0, y: 0 };
    this.pointerScreen = { x: 0, y: 0, active: false };
    this.raycaster = new THREE.Raycaster();
    this.lastHoverRaycast = 0;
    this.saveTimer = null;

    this.aimTarget = { placeCell: null, eraseBlock: null };

    this.state = {
      cameraMode: 'first-person',
      viewBlend: this.viewBlend,
      toolMode: 'explore',
      selectedBlock: 'brick',
      gravity: 1.0,
      theme: 'summer',
      starsCollected: 0,
      totalStars: this.blueprint.stars.length,
      currentPlatform: 'meadow',
      muted: false,
      binHot: false,
      starCaseHot: false,
      webglError: false,
    };

    this.clock = new THREE.Clock();
    this.frameId = 0;
    this.disposed = false;
    this.envRT = null;
    this.cleanupListeners = [];

    try {
      this.initScene();
      this.buildBackdropAndClouds();
      this.buildSnowSystem();
      this.buildInstancedTerrain();
      const restored = this.populateWorld(true);
      this.attachEvents();
      this.teleportToPlatform('meadow', false);
      if (restored && restored.theme === 'winter') {
        this.setTheme('winter', false);
      }
      if (restored && typeof restored.gravity === 'number') {
        this.state.gravity = THREE.MathUtils.clamp(restored.gravity, 0.1, 2.0);
      }
      this.emitState();
      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }
      this.startLoop();
    } catch {
      this.state.webglError = true;
      this.emitState();
    }
  }

  emitState() {
    this.onStateChange({ ...this.state });
  }

  scheduleSave() {
    if (this.saveTimer) {
      window.clearTimeout(this.saveTimer);
    }
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      const collectedStarIds = this.collectibleStars.filter((s) => s.collected).map((s) => s.id);
      saveWorldState({
        theme: this.state.theme,
        gravity: this.state.gravity,
        starsCollected: this.state.starsCollected,
        collectedStarIds,
        blocks: this.blocks.map((b) => ({
          x: b.x,
          y: b.y,
          z: b.z,
          kind: b.kind,
          decor: b.decor || undefined,
        })),
        friends: this.friends.map((f) => ({
          id: f.id,
          x: Number(f.x.toFixed(2)),
          z: Number(f.z.toFixed(2)),
        })),
      });
    }, 350);
  }

  setBinElement(el) {
    this.binElement = el;
  }

  setStarCaseElement(el) {
    this.starCaseElement = el;
  }

  isOverBin(clientX, clientY) {
    if (!this.binElement) return false;
    const r = this.binElement.getBoundingClientRect();
    return clientX >= r.left - 8 && clientX <= r.right + 8 && clientY >= r.top - 8 && clientY <= r.bottom + 8;
  }

  isOverStarCase(clientX, clientY) {
    if (!this.starCaseElement) return false;
    const r = this.starCaseElement.getBoundingClientRect();
    return clientX >= r.left - 12 && clientX <= r.right + 12 && clientY >= r.top - 12 && clientY <= r.bottom + 12;
  }

  initScene() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7cc4ff');
    this.scene.fog = new THREE.Fog('#d0eeff', 95, 270);

    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.1, 360);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // Subtle studio reflection so gold stars, ice, and space rover gleam without washing out bright toy colors
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.35;
    pmrem.dispose();

    // Natural 3D vertical gradient sky dome matching the original bright sky
    this.skyUniforms = {
      uTop: { value: new THREE.Color('#2b88ff') },
      uMid: { value: new THREE.Color('#7cc4ff') },
      uHorizon: { value: new THREE.Color('#d8f2ff') },
    };
    const skyGeo = new THREE.SphereGeometry(310, 28, 18);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vLocalPos;
        void main() {
          float h = normalize(vLocalPos).y;
          float t1 = smoothstep(-0.08, 0.28, h);
          float t2 = smoothstep(0.22, 0.85, h);
          vec3 col = mix(uHorizon, uMid, t1);
          col = mix(col, uTop, t2);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.matBank = createMaterialBank(maxAniso);

    this.hemi = new THREE.HemisphereLight('#ffffff', '#6a8f3a', 2.1);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight('#fff5d6', 2.45);
    this.sun.position.set(-6, 32, 20);
    this.sun.target.position.set(16, 1, 0);
    this.sun.castShadow = !this.isSoftwareGl;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.02;
    Object.assign(this.sun.shadow.camera, {
      left: -34,
      right: 34,
      top: 34,
      bottom: -34,
      near: 2,
      far: 90,
    });
    this.scene.add(this.sun, this.sun.target);

    const rim = new THREE.DirectionalLight('#d8f0ff', 0.45);
    rim.position.set(36, 18, -28);
    this.scene.add(rim);

    this.ghostMat = new THREE.LineBasicMaterial({ color: '#ffffff' });
    this.ghostMesh = new THREE.LineSegments(new THREE.EdgesGeometry(this.boxGeo), this.ghostMat);
    this.ghostMesh.scale.setScalar(1.03);
    this.ghostMesh.visible = false;
    this.scene.add(this.ghostMesh);

    this.dragPreviewMesh = new THREE.Mesh(this.boxGeo, this.matBank.materials.brick);
    this.dragPreviewMesh.visible = false;
    this.scene.add(this.dragPreviewMesh);

    this.worldGroup.add(this.terrainGroup, this.blocksGroup, this.starsGroup, this.friendsGroup);
    this.scene.add(this.worldGroup, this.snowGroup);
  }

  buildBackdropAndClouds() {
    const oceanGeo = new THREE.PlaneGeometry(600, 600);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMat = new THREE.MeshStandardMaterial({
      color: '#3ca9f7',
      roughness: 0.42,
      metalness: 0.05,
    });
    const ocean = new THREE.Mesh(oceanGeo, this.oceanMat);
    ocean.position.set(16, OCEAN_Y, 0);
    ocean.receiveShadow = true;
    ocean.userData = { oceanFloor: true };
    this.scene.add(ocean);
    this.staticRayTargets.push(ocean);

    const distantMatGreen = new THREE.MeshStandardMaterial({ color: '#6fb85b', roughness: 0.9 });
    const distantMatRock = new THREE.MeshStandardMaterial({ color: '#78909c', roughness: 0.9 });
    const distantSpots = [
      [-26, -3.5, -18, 12, 4, 10],
      [54, -3.0, -16, 14, 5, 12],
      [52, -4.0, 26, 12, 3, 10],
      [-24, -3.5, 28, 10, 4, 10],
      [16, -3.0, -44, 18, 5, 12],
    ];
    distantSpots.forEach(([x, y, z, sx, sy, sz]) => {
      const m = new THREE.Mesh(this.boxGeo, distantMatRock);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.receiveShadow = true;
      m.userData = { staticSurface: true };
      this.scene.add(m);
      this.staticRayTargets.push(m);
      this.distantColliders.push({
        minX: x - sx * 0.5,
        maxX: x + sx * 0.5,
        minY: y - sy * 0.5,
        maxY: y + sy * 0.5,
        minZ: z - sz * 0.5,
        maxZ: z + sz * 0.5,
      });

      const topY = y + sy * 0.5 + 0.5;
      const top = new THREE.Mesh(this.boxGeo, distantMatGreen);
      top.position.set(x, topY, z);
      top.scale.set(sx + 1, 1, sz + 1);
      top.receiveShadow = true;
      top.userData = { staticSurface: true };
      this.scene.add(top);
      this.staticRayTargets.push(top);
      this.distantColliders.push({
        minX: x - (sx + 1) * 0.5,
        maxX: x + (sx + 1) * 0.5,
        minY: topY - 0.5,
        maxY: topY + 0.5,
        minZ: z - (sz + 1) * 0.5,
        maxZ: z + (sz + 1) * 0.5,
      });
    });

    const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 });
    const cloudCoords = [
      [-10, 12, -8],
      [20, 14, -18],
      [42, 13, -6],
      [-8, 11, 18],
      [38, 12, 20],
      [16, 16, 26],
    ];
    cloudCoords.forEach(([x, y, z], i) => {
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      [
        [0, 0, 0, 5.2, 1.2, 3.2],
        [-2.1, 0.5, 0.3, 3.1, 1.0, 2.5],
        [2.2, 0.4, -0.3, 3.0, 1.1, 2.3],
        [0.2, 1.0, 0, 2.6, 0.9, 2.1],
      ].forEach(([a, b, d, w, h, l]) => {
        const m = new THREE.Mesh(this.boxGeo, cloudMat);
        m.position.set(a, b, d);
        m.scale.set(w, h, l);
        grp.add(m);
      });
      this.scene.add(grp);
      this.clouds.push({ group: grp, baseX: x, speed: 0.28 + i * 0.04, phase: i * 1.1 });
    });
  }

  buildSnowSystem() {
    this.snowGroup.visible = false;
    const flakeMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (let i = 0; i < 120; i++) {
      const m = new THREE.Mesh(this.boxGeo, flakeMat);
      m.scale.setScalar(0.1 + Math.random() * 0.12);
      const bx = -6 + Math.random() * 48;
      const by = Math.random() * 20;
      const bz = -20 + Math.random() * 40;
      m.position.set(bx, by, bz);
      this.snowGroup.add(m);
      this.snowParticles.push({
        mesh: m,
        speed: 1.5 + Math.random() * 1.8,
        swayPhase: Math.random() * Math.PI * 2,
        baseX: bx,
      });
    }
  }

  // Batch all immutable island terrain blocks into InstancedMeshes (~12 draw calls instead of ~1,200!)
  buildInstancedTerrain() {
    const byKind = new Map();
    for (const t of this.blueprint.terrain) {
      if (!byKind.has(t.kind)) byKind.set(t.kind, []);
      byKind.get(t.kind).push(t);
    }

    for (const [kind, cells] of byKind.entries()) {
      const mat =
        kind === 'water'
          ? this.matBank.materials.water
          : kind === 'dirt'
            ? this.matBank.materials.dirt
            : this.matBank.getMaterialForBlock(kind);

      const inst = new THREE.InstancedMesh(this.boxGeo, mat, cells.length);
      inst.castShadow = !this.isSoftwareGl;
      inst.receiveShadow = true;

      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        _dummy.position.set(c.x, c.y, c.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        inst.setMatrixAt(i, _dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.userData = { instancedTerrain: true, instanceCells: cells };

      this.terrainGroup.add(inst);
      this.instancedTerrains.push(inst);
      this.staticRayTargets.push(inst);
    }

    for (const br of this.blueprint.bridges) {
      const m = new THREE.Mesh(this.boxGeo, this.matBank.getMaterialForBlock(br.kind));
      m.position.set(br.x, br.y, br.z);
      m.scale.set(br.sx, br.sy, br.sz);
      m.castShadow = !this.isSoftwareGl;
      m.receiveShadow = true;
      this.terrainGroup.add(m);
    }
  }

  addBlockRecord(x, y, z, kind, popIn = false, decor = undefined) {
    const key = cellKey(x, y, z);
    const existing = this.occ.get(key);
    if (existing) return existing;

    const mat =
      kind === 'water'
        ? this.matBank.materials.water
        : kind === 'dirt'
          ? this.matBank.materials.dirt
          : this.matBank.getMaterialForBlock(kind);

    const mesh = new THREE.Mesh(kind === 'star' ? this.starGeo : this.boxGeo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = !this.isSoftwareGl;
    mesh.receiveShadow = true;

    if (decor === 'door') {
      const door = new THREE.Mesh(this.boxGeo, new THREE.MeshStandardMaterial({ color: '#8a5a35', roughness: 0.85 }));
      door.position.set(0, 0, 0.51);
      door.scale.set(0.5, 0.94, 0.03);
      mesh.add(door);
    } else if (decor === 'window') {
      const win = new THREE.Mesh(
        this.boxGeo,
        new THREE.MeshStandardMaterial({ color: '#8fd3f4', roughness: 0.2, metalness: 0.1 }),
      );
      win.position.set(0, 0, 0.51);
      win.scale.set(0.5, 0.5, 0.03);
      mesh.add(win);
    } else if (decor && decor.startsWith('bauble-')) {
      const col = decor === 'bauble-red' ? '#e53935' : decor === 'bauble-blue' ? '#1e88e5' : '#fdd835';
      mesh.material = new THREE.MeshStandardMaterial({ color: col, roughness: 0.25, metalness: 0.35 });
    }

    if (kind === 'star') {
      this.animatedStars.push({ mesh, baseY: y, phase: Math.random() * Math.PI * 2 });
    }

    const rec = {
      mesh,
      x,
      y,
      z,
      kind,
      decor,
      removable: true,
      targetScale: 1,
      currentScale: popIn ? 0.35 : 1,
      targetPos: new THREE.Vector3(x, y, z),
    };
    mesh.scale.setScalar(rec.currentScale);
    mesh.userData = { blockRecord: rec };

    this.occ.set(key, rec);
    this.blocksGroup.add(mesh);
    this.blocks.push(rec);
    this.rayTargets.push(mesh);
    return rec;
  }

  surfaceYAt(x, z) {
    for (let y = 22; y >= -5; y--) {
      if (this.occ.has(cellKey(x, y, z))) {
        return y + 0.5;
      }
    }
    let bestY = OCEAN_Y;
    for (const c of this.distantColliders) {
      if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ && c.maxY > bestY) {
        bestY = c.maxY;
      }
    }
    return bestY;
  }

  settleFriends(skip = null) {
    for (const f of this.friends) {
      if (f === skip) continue;
      f.targetPos.set(f.x, this.surfaceYAt(Math.round(f.x), Math.round(f.z)), f.z);
    }
  }

  createFriendMesh(id, maxAniso) {
    switch (id) {
      case 'knight':
        return createKnightModel(maxAniso);
      case 'princess':
        return createPrincessModel(maxAniso);
      case 'unicorn':
        return createUnicornModel(maxAniso);
      case 'dragon':
        return createDragonModel(maxAniso);
      case 'cat':
        return createCatModel(maxAniso);
      case 'chest':
        return createChestModel(this.matBank.materials.chest);
      case 'fireTruck':
        return createFireTruckModel();
      case 'pupBlue':
        return createPupModel('#8b9099', '#4a4f57', '#1e56b8', '#1e56b8', '#d9b88f', maxAniso);
      case 'pupYellow':
        return createPupModel('#c8955a', '#8a5a2b', '#fbc02d', '#fbc02d', '#ecd2a8', maxAniso);
      case 'snowman':
        return createSnowmanModel();
      case 'cloudBuddy':
        return createCloudBuddyModel();
      case 'spaceRover':
        return createSpaceRoverModel();
      default:
        return createCatModel(maxAniso);
    }
  }

  populateWorld(useSaved = true) {
    this.clearDynamicObjects();

    // Register immutable terrain in spatial occupancy map
    for (const t of this.blueprint.terrain) {
      this.occ.set(cellKey(t.x, t.y, t.z), {
        x: t.x,
        y: t.y,
        z: t.z,
        kind: t.kind,
        removable: false,
      });
    }

    const saved = useSaved ? loadWorldSave() : null;
    const blockList = saved ? saved.blocks : this.blueprint.blocks;
    for (const b of blockList) {
      this.addBlockRecord(b.x, b.y, b.z, b.kind, false, b.decor);
    }

    const collectedSet = new Set(saved && Array.isArray(saved.collectedStarIds) ? saved.collectedStarIds : []);
    this.collectibleStars = this.blueprint.stars.map((s) => {
      const collected = collectedSet.has(s.id);
      const mesh = new THREE.Mesh(this.starGeo, this.matBank.starMat);
      mesh.position.set(s.x, s.y, s.z);
      mesh.scale.setScalar(0.85);
      mesh.castShadow = !this.isSoftwareGl;
      mesh.visible = !collected;
      const rec = { ...s, mesh, collected };
      mesh.userData = { collectibleStar: rec };
      this.starsGroup.add(mesh);
      return rec;
    });
    this.state.starsCollected =
      saved && typeof saved.starsCollected === 'number'
        ? THREE.MathUtils.clamp(saved.starsCollected, 0, this.state.totalStars)
        : collectedSet.size;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const savedFriendsMap = saved ? new Map(saved.friends.map((f) => [f.id, f])) : null;

    for (const spec of this.blueprint.friends) {
      if (savedFriendsMap && !savedFriendsMap.has(spec.id)) continue;
      const pos = savedFriendsMap ? savedFriendsMap.get(spec.id) : spec;
      const x = pos.x;
      const z = pos.z;
      const y = this.surfaceYAt(Math.round(x), Math.round(z));
      const model = this.createFriendMesh(spec.id, maxAniso);
      model.position.set(x, y, z);
      model.rotation.y = spec.rotY;

      const rec = {
        id: spec.id,
        soundKind: spec.soundKind,
        group: model,
        x,
        z,
        baseRotY: spec.rotY,
        targetPos: new THREE.Vector3(x, y, z),
        hopOffset: 0,
        hopVel: 0,
        wiggleTimer: 0,
      };
      model.traverse((child) => {
        child.userData.friendRecord = rec;
      });
      this.friends.push(rec);
      this.friendsGroup.add(model);
    }

    return saved;
  }

  clearDynamicObjects() {
    this.occ.clear();
    this.blocks = [];
    this.friends = [];
    this.held = null;
    this.pendingFriend = null;
    this.rayTargets = [...this.staticRayTargets];
    this.animatedStars = [];
    this.collectibleStars = [];
    while (this.blocksGroup.children.length) this.blocksGroup.remove(this.blocksGroup.children[0]);
    while (this.starsGroup.children.length) this.starsGroup.remove(this.starsGroup.children[0]);
    while (this.friendsGroup.children.length) this.friendsGroup.remove(this.friendsGroup.children[0]);
  }

  triggerFriendHop(rec) {
    rec.hopVel = 6.2;
    rec.wiggleTimer = 0.5;
    sfx.playFriendSound(rec.soundKind);
  }

  attachEvents() {
    const canvas = this.renderer.domElement;

    const onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    const onKeyDown = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      this.keys.add(e.code);
      if (e.code === 'Space') {
        e.preventDefault();
        this.jump();
      }
      if (e.code === 'KeyB') this.setToolMode(this.state.toolMode === 'build' ? 'explore' : 'build');
      if (e.code === 'KeyE') this.setToolMode(this.state.toolMode === 'erase' ? 'explore' : 'erase');
      if (e.code.startsWith('Digit')) {
        const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
        const list = this.getSwatches();
        if (idx >= 0 && idx < list.length) {
          this.setSelectedBlock(list[idx].kind);
        }
      }
    };

    const onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    const onWheel = (e) => {
      e.preventDefault();
      sfx.unlock();
      const step = Math.sign(e.deltaY) * Math.min(0.16, Math.abs(e.deltaY) * 0.0012);
      this.setTargetViewBlend(this.targetViewBlend + step);
    };

    const onPointerDown = (e) => {
      sfx.unlock();
      if (e.button === 2) {
        if (this.state.toolMode !== 'explore') {
          this.performAction('erase', e);
        }
        return;
      }

      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.updatePointerNdc(e.clientX, e.clientY);

      if (this.activePointers.size === 2) {
        if (this.held) this.releaseHeld(e.clientX, e.clientY);
        this.pendingFriend = null;
        const pts = Array.from(this.activePointers.values());
        this.prevPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.isDraggingLook = false;
        return;
      }

      if (this.state.toolMode === 'explore') {
        const pickResult = this.tryPickUpAtPointer(e);
        if (pickResult) {
          canvas.setPointerCapture?.(e.pointerId);
          return;
        }
      }

      this.isDraggingLook = true;
      this.dragDist = 0;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e) => {
      this.updatePointerNdc(e.clientX, e.clientY);

      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.prevPinchDist !== null) {
          const delta = dist - this.prevPinchDist;
          this.setTargetViewBlend(this.targetViewBlend - delta * 0.0042);
        }
        this.prevPinchDist = dist;
        return;
      }

      // Promote pending friend tap into magnetic drag once pointer moves >= 10px
      if (this.pendingFriend && this.pendingFriend.pointerId === e.pointerId) {
        const moved = Math.hypot(e.clientX - this.pendingFriend.startX, e.clientY - this.pendingFriend.startY);
        if (moved >= 10) {
          const friendRec = this.pendingFriend.rec;
          this.pendingFriend = null;
          const origPos = { x: friendRec.x, z: friendRec.z };
          this.held = {
            kind: 'friend',
            rec: friendRec,
            origPos,
            targetXZ: { ...origPos },
          };
          friendRec.targetPos.set(
            origPos.x,
            this.surfaceYAt(Math.round(origPos.x), Math.round(origPos.z)) + 0.55,
            origPos.z,
          );
          sfx.playChime();
          this.updateHeldMove(e.clientX, e.clientY);
        }
        return;
      }

      if (this.held) {
        this.updateHeldMove(e.clientX, e.clientY);
        return;
      }

      if (this.isDraggingLook) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.dragDist += Math.hypot(dx, dy);
        this.yaw -= dx * 0.0045;
        const minPitch = this.viewBlend > 0.25 ? -1.15 : -0.82;
        const maxPitch = this.viewBlend > 0.25 ? -0.18 : 0.42;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0042, minPitch, maxPitch);
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
    };

    const onPointerUp = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.prevPinchDist = null;
      }
      if (e.button === 2) return;

      // Short tap on a friend triggers playful hop + sound!
      if (this.pendingFriend && this.pendingFriend.pointerId === e.pointerId) {
        const rec = this.pendingFriend.rec;
        this.pendingFriend = null;
        this.triggerFriendHop(rec);
        return;
      }

      if (this.held) {
        this.releaseHeld(e.clientX, e.clientY);
        return;
      }

      if (this.isDraggingLook) {
        this.isDraggingLook = false;
        if (this.dragDist < 8 && this.state.toolMode !== 'explore') {
          this.performAction(this.state.toolMode, e);
        }
      }
    };

    const onContextMenu = (e) => e.preventDefault();

    const onContextLost = (e) => {
      e.preventDefault();
      this.state.webglError = true;
      this.emitState();
    };

    const onContextRestored = () => {
      this.state.webglError = false;
      this.emitState();
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    this.cleanupListeners.push(() => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
    });
  }

  tryPickUpAtPointer(e) {
    _ndcPointer.set(this.pointerScreen.x, this.pointerScreen.y);
    this.raycaster.setFromCamera(_ndcPointer, this.camera);
    this.raycaster.far = this.viewBlend < 0.2 ? REACH_DIST_CLOSE : REACH_DIST_SKY;

    const pickables = [
      ...this.collectibleStars.filter((s) => !s.collected).map((s) => s.mesh),
      ...this.blocks.map((b) => b.mesh),
      ...this.friends.map((f) => f.group),
    ];
    const hits = this.raycaster.intersectObjects(pickables, true);
    if (!hits.length) return false;

    const hitObj = hits[0].object;

    const starRec = hitObj.userData.collectibleStar;
    if (starRec && !starRec.collected) {
      const origPos = { x: starRec.x, y: starRec.y, z: starRec.z };
      this.held = {
        kind: 'star',
        rec: starRec,
        origPos,
        targetPos: { ...origPos },
      };
      starRec.mesh.position.set(origPos.x, origPos.y + 0.45, origPos.z);
      sfx.playChime();
      return true;
    }

    const blockRec = hitObj.userData.blockRecord;
    if (blockRec && blockRec.removable) {
      this.occ.delete(cellKey(blockRec.x, blockRec.y, blockRec.z));
      const rtIdx = this.rayTargets.indexOf(blockRec.mesh);
      if (rtIdx > -1) this.rayTargets.splice(rtIdx, 1);

      const origCell = { x: blockRec.x, y: blockRec.y, z: blockRec.z };
      this.held = {
        kind: 'block',
        rec: blockRec,
        origCell,
        targetCell: { ...origCell },
      };
      blockRec.targetPos.set(origCell.x, origCell.y + 0.55, origCell.z);
      this.ghostMat.color.set('#ffffff');
      this.ghostMesh.position.set(origCell.x, origCell.y, origCell.z);
      this.ghostMesh.scale.setScalar(1.03);
      this.ghostMesh.visible = true;
      this.settleFriends();
      sfx.playChime();
      return true;
    }

    let cur = hitObj;
    let friendRec = null;
    while (cur && !friendRec) {
      friendRec = cur.userData.friendRecord || null;
      cur = cur.parent;
    }
    if (friendRec) {
      this.pendingFriend = {
        rec: friendRec,
        startX: e.clientX,
        startY: e.clientY,
        pointerId: e.pointerId,
      };
      return true;
    }

    return false;
  }

  updateHeldMove(clientX, clientY) {
    if (!this.held) return;

    const isStarItem =
      this.held.kind === 'star' || (this.held.kind === 'block' && this.held.rec.kind === 'star');
    const overCase = isStarItem && this.isOverStarCase(clientX, clientY);
    if (overCase !== this.state.starCaseHot) {
      this.state.starCaseHot = overCase;
      this.emitState();
    }
    if (overCase) {
      this.ghostMesh.visible = false;
      return;
    }

    const overBin = this.isOverBin(clientX, clientY);
    if (overBin !== this.state.binHot) {
      this.state.binHot = overBin;
      this.emitState();
    }
    if (overBin) {
      this.ghostMesh.visible = false;
      return;
    }

    this.computeAimTarget('build', true);
    if (!this.aimTarget.placeCell) return;

    const c = this.aimTarget.placeCell;
    if (this.held.kind === 'block') {
      this.held.targetCell = { ...c };
      this.held.rec.targetPos.set(c.x, c.y + 0.55, c.z);
      this.ghostMat.color.set('#ffffff');
      this.ghostMesh.position.set(c.x, c.y, c.z);
      this.ghostMesh.visible = true;
    } else if (this.held.kind === 'star') {
      this.held.targetPos = { x: c.x, y: c.y + 0.2, z: c.z };
      this.held.rec.mesh.position.set(c.x, c.y + 0.55, c.z);
      this.ghostMesh.visible = false;
    } else {
      this.held.targetXZ = { x: c.x, z: c.z };
      this.held.rec.targetPos.set(c.x, this.surfaceYAt(c.x, c.z) + 0.55, c.z);
      this.ghostMesh.visible = false;
    }
  }

  releaseHeld(clientX, clientY) {
    const item = this.held;
    if (!item) return;
    this.held = null;
    this.ghostMesh.visible = false;

    const isStarItem = item.kind === 'star' || (item.kind === 'block' && item.rec.kind === 'star');
    const overCase = isStarItem && this.isOverStarCase(clientX, clientY);
    const overBin = this.isOverBin(clientX, clientY);

    if (this.state.binHot || this.state.starCaseHot) {
      this.state.binHot = false;
      this.state.starCaseHot = false;
      this.emitState();
    }

    if (overCase) {
      if (item.kind === 'star') {
        item.rec.collected = true;
        item.rec.mesh.visible = false;
      } else if (item.kind === 'block') {
        this.blocksGroup.remove(item.rec.mesh);
        const idx = this.blocks.indexOf(item.rec);
        if (idx > -1) this.blocks.splice(idx, 1);
      }
      this.state.starsCollected = Math.min(this.state.totalStars, this.state.starsCollected + 1);
      sfx.playStar();
      this.emitState();
      this.scheduleSave();
      return;
    }

    if (overBin) {
      if (item.kind === 'block') {
        this.blocksGroup.remove(item.rec.mesh);
        const idx = this.blocks.indexOf(item.rec);
        if (idx > -1) this.blocks.splice(idx, 1);
      } else if (item.kind === 'friend') {
        this.friendsGroup.remove(item.rec.group);
        const idx = this.friends.indexOf(item.rec);
        if (idx > -1) this.friends.splice(idx, 1);
      } else if (item.kind === 'star') {
        item.rec.collected = true;
        item.rec.mesh.visible = false;
      }
      sfx.playErase();
      this.settleFriends();
      this.scheduleSave();
      return;
    }

    if (item.kind === 'block') {
      const t = item.targetCell;
      item.rec.x = t.x;
      item.rec.y = t.y;
      item.rec.z = t.z;
      item.rec.mesh.userData.blockRecord = item.rec;
      item.rec.targetPos.set(t.x, t.y, t.z);
      this.occ.set(cellKey(t.x, t.y, t.z), item.rec);
      this.rayTargets.push(item.rec.mesh);
      sfx.playPlace();
      this.settleFriends();
    } else if (item.kind === 'star') {
      const t = item.targetPos;
      item.rec.x = t.x;
      item.rec.y = t.y;
      item.rec.z = t.z;
      item.rec.mesh.position.set(t.x, t.y, t.z);
      sfx.playPlace();
    } else {
      const { x, z } = item.targetXZ;
      item.rec.x = x;
      item.rec.z = z;
      item.rec.targetPos.set(x, this.surfaceYAt(Math.round(x), Math.round(z)), z);
      sfx.playPlace();
    }
    this.scheduleSave();
  }

  setTargetViewBlend(next) {
    this.targetViewBlend = THREE.MathUtils.clamp(next, 0, 1);
    // Keep sightline comfortably angled over the board when zooming closer
    if (this.targetViewBlend < 0.25 && this.pitch < -0.52) {
      this.pitch = THREE.MathUtils.lerp(this.pitch, -0.22, 0.35);
    }
  }

  updatePointerNdc(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerScreen.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerScreen.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerScreen.active = true;
  }

  computeAimTarget(forceMode, usePointer = false) {
    const mode = forceMode || this.state.toolMode;

    if (mode === 'explore' && !this.isTrayDragging && !this.held) {
      this.ghostMesh.visible = false;
      this.aimTarget = { placeCell: null, eraseBlock: null };
      return;
    }

    if (this.pointerScreen.active || usePointer) {
      _ndcPointer.set(this.pointerScreen.x, this.pointerScreen.y);
      this.raycaster.setFromCamera(_ndcPointer, this.camera);
    } else {
      this.raycaster.setFromCamera(_ndcCenter, this.camera);
    }

    this.raycaster.far = this.viewBlend < 0.2 ? REACH_DIST_CLOSE : REACH_DIST_SKY;
    const hits = this.raycaster.intersectObjects(this.rayTargets, false);
    if (!hits.length) {
      this.ghostMesh.visible = false;
      this.aimTarget = { placeCell: null, eraseBlock: null };
      return;
    }

    const hit = hits[0];
    const rec = hit.object.userData.blockRecord;
    const isInstancedTerrain = Boolean(hit.object.userData.instancedTerrain);
    const isOceanFloor = Boolean(hit.object.userData.oceanFloor);
    const isStaticSurface = Boolean(hit.object.userData.staticSurface);

    if (mode === 'erase') {
      if (rec && rec.removable) {
        this.aimTarget = { placeCell: null, eraseBlock: rec };
        this.ghostMat.color.set('#ff5252');
        this.ghostMesh.position.set(rec.x, rec.y, rec.z);
        this.ghostMesh.scale.setScalar(1.06);
        this.ghostMesh.visible = true;
      } else {
        this.ghostMesh.visible = false;
        this.aimTarget = { placeCell: null, eraseBlock: null };
      }
      return;
    }

    let nx = 0;
    let ny = 0;
    let nz = 0;

    if (rec) {
      const n = hit.face && hit.face.normal;
      if (!n) return;
      const ax = Math.abs(n.x);
      const ay = Math.abs(n.y);
      const az = Math.abs(n.z);
      nx = rec.x;
      ny = rec.y;
      nz = rec.z;
      if (ax >= ay && ax >= az) nx += Math.sign(n.x);
      else if (ay >= az) ny += Math.sign(n.y);
      else nz += Math.sign(n.z);
    } else if (isInstancedTerrain && typeof hit.instanceId === 'number') {
      const cell = hit.object.userData.instanceCells[hit.instanceId];
      const n = hit.face && hit.face.normal;
      if (!cell || !n) return;
      const ax = Math.abs(n.x);
      const ay = Math.abs(n.y);
      const az = Math.abs(n.z);
      nx = cell.x;
      ny = cell.y;
      nz = cell.z;
      if (ax >= ay && ax >= az) nx += Math.sign(n.x);
      else if (ay >= az) ny += Math.sign(n.y);
      else nz += Math.sign(n.z);
    } else if (isOceanFloor) {
      nx = Math.round(hit.point.x);
      ny = -5;
      nz = Math.round(hit.point.z);
    } else if (isStaticSurface) {
      const n = hit.face && hit.face.normal;
      if (!n) return;
      nx = Math.round(hit.point.x + n.x * 0.5);
      ny = Math.round(hit.point.y + n.y * 0.5);
      nz = Math.round(hit.point.z + n.z * 0.5);
    } else {
      this.ghostMesh.visible = false;
      this.aimTarget = { placeCell: null, eraseBlock: null };
      return;
    }

    ny = THREE.MathUtils.clamp(ny, -5, 22);
    while (this.occ.has(cellKey(nx, ny, nz)) && ny < 22) {
      ny += 1;
    }
    if (this.occ.has(cellKey(nx, ny, nz))) {
      this.ghostMesh.visible = false;
      this.aimTarget = { placeCell: null, eraseBlock: null };
      return;
    }

    if (this.viewBlend < 0.15 && this.overlapsPlayer(nx, ny, nz)) {
      this.ghostMesh.visible = false;
      this.aimTarget = { placeCell: null, eraseBlock: null };
      return;
    }

    this.aimTarget = { placeCell: { x: nx, y: ny, z: nz }, eraseBlock: null };
    this.ghostMat.color.set('#ffffff');
    this.ghostMesh.position.set(nx, ny, nz);
    this.ghostMesh.scale.setScalar(1.03);
    this.ghostMesh.visible = true;
  }

  // ---------- Drag-from-Tray & Star Case Support ----------
  updateTrayDragPreview(kind, clientX, clientY) {
    this.isTrayDragging = true;

    if (kind === 'star') {
      const overCase = this.isOverStarCase(clientX, clientY);
      if (overCase !== this.state.starCaseHot) {
        this.state.starCaseHot = overCase;
        this.emitState();
      }
      if (overCase) {
        this.dragPreviewMesh.visible = false;
        this.ghostMesh.visible = false;
        return;
      }
    }

    this.updatePointerNdc(clientX, clientY);
    this.computeAimTarget('build', true);

    if (this.aimTarget.placeCell) {
      const { x, y, z } = this.aimTarget.placeCell;
      this.dragPreviewMesh.geometry = kind === 'star' ? this.starGeo : this.boxGeo;
      this.dragPreviewMesh.material = this.matBank.getMaterialForBlock(kind);
      this.dragPreviewMesh.position.set(x, y + 0.4, z);
      this.dragPreviewMesh.visible = true;
    } else {
      this.dragPreviewMesh.visible = false;
    }
  }

  finishTrayDragDrop(kind, clientX, clientY, cancelled) {
    this.isTrayDragging = false;
    this.dragPreviewMesh.visible = false;
    this.ghostMesh.visible = false;

    if (kind === 'star' && this.isOverStarCase(clientX, clientY)) {
      if (this.state.starCaseHot) this.state.starCaseHot = false;
      this.state.starsCollected = Math.min(this.state.totalStars, this.state.starsCollected + 1);
      sfx.playStar();
      this.emitState();
      this.scheduleSave();
      return;
    }

    if (this.state.starCaseHot) {
      this.state.starCaseHot = false;
      this.emitState();
    }
    if (cancelled) return;

    this.updatePointerNdc(clientX, clientY);
    this.computeAimTarget('build', true);
    if (this.aimTarget.placeCell) {
      const { x, y, z } = this.aimTarget.placeCell;
      this.addBlockRecord(x, y, z, kind, true);
      this.settleFriends();
      sfx.playPlace();
      this.scheduleSave();
    }
  }

  finishStarCaseDragDrop(clientX, clientY, cancelled) {
    this.isTrayDragging = false;
    this.dragPreviewMesh.visible = false;
    this.ghostMesh.visible = false;
    if (this.state.starCaseHot) {
      this.state.starCaseHot = false;
      this.emitState();
    }
    if (cancelled || this.state.starsCollected <= 0) return;

    this.updatePointerNdc(clientX, clientY);
    this.computeAimTarget('build', true);
    if (this.aimTarget.placeCell) {
      const { x, y, z } = this.aimTarget.placeCell;
      this.addBlockRecord(x, y, z, 'star', true);
      this.state.starsCollected = Math.max(0, this.state.starsCollected - 1);
      this.settleFriends();
      sfx.playPlace();
      this.emitState();
      this.scheduleSave();
    }
  }

  overlapsPlayer(bx, by, bz) {
    const pMinX = this.playerPos.x - PLAYER_RADIUS;
    const pMaxX = this.playerPos.x + PLAYER_RADIUS;
    const pMinY = this.playerPos.y;
    const pMaxY = this.playerPos.y + PLAYER_HEIGHT;
    const pMinZ = this.playerPos.z - PLAYER_RADIUS;
    const pMaxZ = this.playerPos.z + PLAYER_RADIUS;
    return (
      pMaxX > bx - 0.5 &&
      pMinX < bx + 0.5 &&
      pMaxY > by - 0.5 &&
      pMinY < by + 0.5 &&
      pMaxZ > bz - 0.5 &&
      pMinZ < bz + 0.5
    );
  }

  performAction(mode, e) {
    if (mode === 'explore') return;
    if (e) this.updatePointerNdc(e.clientX, e.clientY);
    this.computeAimTarget(mode, Boolean(e));

    if (mode === 'build' && this.aimTarget.placeCell) {
      const { x, y, z } = this.aimTarget.placeCell;
      this.addBlockRecord(x, y, z, this.state.selectedBlock, true);
      this.settleFriends();
      sfx.playPlace();
      this.scheduleSave();
    } else if (mode === 'erase' && this.aimTarget.eraseBlock) {
      const rec = this.aimTarget.eraseBlock;
      this.occ.delete(cellKey(rec.x, rec.y, rec.z));
      this.blocksGroup.remove(rec.mesh);
      const bIdx = this.blocks.indexOf(rec);
      if (bIdx > -1) this.blocks.splice(bIdx, 1);
      const idx = this.rayTargets.indexOf(rec.mesh);
      if (idx > -1) this.rayTargets.splice(idx, 1);
      this.settleFriends();
      sfx.playErase();
      this.scheduleSave();
    }
  }

  // ---------- Physics, Smooth 1-Block Auto-Step & Board-Framing Camera ----------
  collidesAt(px, py, pz) {
    const minX = Math.floor(px - PLAYER_RADIUS + 0.5);
    const maxX = Math.floor(px + PLAYER_RADIUS + 0.5);
    const minZ = Math.floor(pz - PLAYER_RADIUS + 0.5);
    const maxZ = Math.floor(pz + PLAYER_RADIUS + 0.5);
    const minY = Math.floor(py + 0.05 + 0.5);
    const maxY = Math.floor(py + PLAYER_HEIGHT - 0.05 + 0.5);

    for (let x = minX; x <= maxX; x++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let y = minY; y <= maxY; y++) {
          if (this.occ.has(cellKey(x, y, z))) return true;
        }
      }
    }

    const pMinX = px - PLAYER_RADIUS;
    const pMaxX = px + PLAYER_RADIUS;
    const pMinY = py + 0.05;
    const pMaxY = py + PLAYER_HEIGHT - 0.05;
    const pMinZ = pz - PLAYER_RADIUS;
    const pMaxZ = pz + PLAYER_RADIUS;

    for (const c of this.distantColliders) {
      if (
        pMaxX > c.minX &&
        pMinX < c.maxX &&
        pMaxY > c.minY &&
        pMinY < c.maxY &&
        pMaxZ > c.minZ &&
        pMinZ < c.maxZ
      ) {
        return true;
      }
    }

    return false;
  }

  tryAutoStep(nextX, nextZ) {
    if (!this.grounded || this.stepCooldown > 0) return false;
    const stepY = this.playerPos.y + 1.0;
    // Ensure headroom above current spot AND clear landing on the 1-block ledge
    if (
      !this.collidesAt(this.playerPos.x, stepY, this.playerPos.z) &&
      !this.collidesAt(nextX, stepY, nextZ) &&
      this.collidesAt(nextX, stepY - 0.2, nextZ)
    ) {
      this.playerPos.x = nextX;
      this.playerPos.z = nextZ;
      this.playerPos.y = stepY;
      this.stepCooldown = 0.14;
      return true;
    }
    return false;
  }

  updatePhysicsAndCamera(dt) {
    if (this.bounceCooldown > 0) this.bounceCooldown -= dt;
    if (this.stepCooldown > 0) this.stepCooldown -= dt;
    if (this.grounded) {
      this.coyoteTimer = 0.14;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer -= dt;
    }

    this.viewBlend = THREE.MathUtils.damp(this.viewBlend, this.targetViewBlend, 9, dt);
    if (Math.abs(this.viewBlend - this.targetViewBlend) < 0.002) {
      this.viewBlend = this.targetViewBlend;
    }

    const nextMode = this.viewBlend >= 0.35 ? 'sky' : 'first-person';
    if (
      nextMode !== this.state.cameraMode ||
      Math.abs(this.viewBlend - this.lastEmittedBlend) > 0.03
    ) {
      this.state.cameraMode = nextMode;
      this.state.viewBlend = this.viewBlend;
      this.lastEmittedBlend = this.viewBlend;
      this.emitState();
    }

    const forwardInput =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
      this.virtualMove.z;
    const strafeInput =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
      this.virtualMove.x;

    if (this.keys.has('KeyQ')) this.yaw += 2.0 * dt;
    if (this.keys.has('KeyC')) this.yaw -= 2.0 * dt;

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    _vec3A.set(0, 0, 0);
    _vec3A.addScaledVector(_forward, forwardInput);
    _vec3A.addScaledVector(_right, strafeInput);
    if (_vec3A.lengthSq() > 1) _vec3A.normalize();

    const targetVx = _vec3A.x * WALK_SPEED;
    const targetVz = _vec3A.z * WALK_SPEED;
    const accel = this.grounded ? 16 : 8;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, accel, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, accel, dt);

    this.playerVel.y -= BASE_GRAVITY * this.state.gravity * dt;
    this.playerVel.y = Math.max(this.playerVel.y, -26);

    const nextX = THREE.MathUtils.clamp(this.playerPos.x + this.playerVel.x * dt, WORLD_MIN_X, WORLD_MAX_X);
    if (!this.collidesAt(nextX, this.playerPos.y, this.playerPos.z)) {
      this.playerPos.x = nextX;
    } else if (!this.tryAutoStep(nextX, this.playerPos.z)) {
      this.playerVel.x = 0;
    }

    const nextZ = THREE.MathUtils.clamp(this.playerPos.z + this.playerVel.z * dt, WORLD_MIN_Z, WORLD_MAX_Z);
    if (!this.collidesAt(this.playerPos.x, this.playerPos.y, nextZ)) {
      this.playerPos.z = nextZ;
    } else if (!this.tryAutoStep(this.playerPos.x, nextZ)) {
      this.playerVel.z = 0;
    }

    const nextY = this.playerPos.y + this.playerVel.y * dt;
    if (nextY <= OCEAN_Y) {
      this.playerPos.y = OCEAN_Y;
      this.playerVel.y = 0;
      this.grounded = true;
    } else if (!this.collidesAt(this.playerPos.x, nextY, this.playerPos.z)) {
      this.playerPos.y = nextY;
      this.grounded = false;
    } else {
      if (this.playerVel.y < 0) {
        const footCellY = Math.floor(nextY + 0.05 + 0.5);
        this.playerPos.y = footCellY + 0.5;
        this.grounded = true;
      }
      this.playerVel.y = 0;
    }

    // Green Bouncy Trampoline pads
    if (this.grounded && this.bounceCooldown <= 0) {
      const underX = Math.round(this.playerPos.x);
      const underY = Math.round(this.playerPos.y - 0.5);
      const underZ = Math.round(this.playerPos.z);
      const under = this.occ.get(cellKey(underX, underY, underZ));
      if (under && under.kind === 'bounce') {
        const boost = THREE.MathUtils.clamp(11.8 / Math.sqrt(Math.max(0.2, this.state.gravity)), 11.5, 19);
        this.playerVel.y = boost;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.bounceCooldown = 0.25;
        sfx.playBounce();
      }
    }

    // Walk into stars to collect them into the Star Case
    for (const s of this.collectibleStars) {
      if (s.collected) continue;
      const playerCenterY = this.playerPos.y + 0.9;
      const distSq =
        (this.playerPos.x - s.x) ** 2 + (playerCenterY - s.y) ** 2 + (this.playerPos.z - s.z) ** 2;
      if (distSq < 1.35 * 1.35) {
        s.collected = true;
        s.mesh.visible = false;
        this.state.starsCollected = Math.min(this.state.totalStars, this.state.starsCollected + 1);
        sfx.playStar();
        this.emitState();
        this.scheduleSave();
      }
    }

    const detected = this.detectPlatform(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (detected !== this.state.currentPlatform) {
      this.state.currentPlatform = detected;
      this.emitState();
    }

    // Smoothly damped camera eye height (makes 1-block auto-steps glide gently instead of snapping!)
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.grounded && horizSpeed > 0.4) {
      this.bobTimer += dt * 10;
    }
    const bobOffset =
      this.grounded && this.viewBlend < 0.2
        ? Math.sin(this.bobTimer) * Math.min(horizSpeed / WALK_SPEED, 1) * 0.032 * (1 - this.viewBlend * 5)
        : 0;

    this.smoothEyeY = THREE.MathUtils.damp(this.smoothEyeY, this.playerPos.y + PLAYER_EYE, 14, dt);

    // Recalibrated smooth zoom arc:
    // At viewBlend = 0, stands cleanly above the board looking forward across the village (never dipping low!)
    // As viewBlend -> 1, pulls back and rises smoothly along a gentle arc into Sky View.
    const pullBackDist = Math.pow(this.viewBlend, 1.2) * 26.0;
    const arcLiftY = Math.pow(this.viewBlend, 1.05) * 4.5;
    const closePitch = THREE.MathUtils.clamp(this.pitch, -0.78, 0.42);
    const skyPitch = Math.min(this.pitch, -0.56);
    const effectivePitch = THREE.MathUtils.lerp(closePitch, skyPitch, this.viewBlend);

    _euler.set(effectivePitch, this.yaw, 0, 'YXZ');
    _vec3B.set(0, 0, pullBackDist).applyEuler(_euler);

    this.camera.position.set(
      this.playerPos.x + _vec3B.x,
      this.smoothEyeY + bobOffset + arcLiftY + _vec3B.y,
      this.playerPos.z + _vec3B.z,
    );
    this.camera.quaternion.setFromEuler(_euler);
    this.skyDome.position.copy(this.camera.position);

    const baseFov = THREE.MathUtils.lerp(62, 42, this.viewBlend);
    const speedFov = (1 - this.viewBlend) * ((horizSpeed / WALK_SPEED) * 3.0);
    const targetFov = baseFov + speedFov;
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
  }

  detectPlatform(x, z, y) {
    if (x >= 20 && z < -2) return 'volcano';
    if (z < -2 && y >= 2.2) return 'candy';
    if (x >= 20 && z >= -2) return 'frosty';
    return 'meadow';
  }

  // ---------- Animation Loop ----------
  startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;

      // Animate blocks
      for (const rec of this.blocks) {
        if (Math.abs(rec.currentScale - rec.targetScale) > 0.005) {
          rec.currentScale = THREE.MathUtils.damp(rec.currentScale, rec.targetScale, 14, dt);
          rec.mesh.scale.setScalar(rec.currentScale);
        }
        rec.mesh.position.x = THREE.MathUtils.damp(rec.mesh.position.x, rec.targetPos.x, 18, dt);
        rec.mesh.position.y = THREE.MathUtils.damp(rec.mesh.position.y, rec.targetPos.y, 18, dt);
        rec.mesh.position.z = THREE.MathUtils.damp(rec.mesh.position.z, rec.targetPos.z, 18, dt);
      }

      // Animate friends (magnetic glide + playful tap-to-hop spring + wiggle)
      for (const f of this.friends) {
        if (f.hopOffset > 0 || f.hopVel !== 0) {
          f.hopVel -= 22 * dt;
          f.hopOffset += f.hopVel * dt;
          if (f.hopOffset <= 0) {
            f.hopOffset = 0;
            f.hopVel = 0;
          }
        }
        if (f.wiggleTimer > 0) {
          f.wiggleTimer = Math.max(0, f.wiggleTimer - dt);
          const t = f.wiggleTimer / 0.5;
          f.group.rotation.y = f.baseRotY + Math.sin(t * Math.PI * 4) * 0.35 * t;
          const stretch = Math.sin(t * Math.PI) * 0.16;
          f.group.scale.set(1 - stretch * 0.45, 1 + stretch, 1 - stretch * 0.45);
        } else {
          f.group.rotation.y = THREE.MathUtils.damp(f.group.rotation.y, f.baseRotY, 12, dt);
          f.group.scale.x = THREE.MathUtils.damp(f.group.scale.x, 1, 14, dt);
          f.group.scale.y = THREE.MathUtils.damp(f.group.scale.y, 1, 14, dt);
          f.group.scale.z = THREE.MathUtils.damp(f.group.scale.z, 1, 14, dt);
        }

        f.group.position.x = THREE.MathUtils.damp(f.group.position.x, f.targetPos.x, 18, dt);
        const baseY = THREE.MathUtils.damp(f.group.position.y - f.hopOffset, f.targetPos.y, 16, dt);
        f.group.position.y = baseY + f.hopOffset;
        f.group.position.z = THREE.MathUtils.damp(f.group.position.z, f.targetPos.z, 18, dt);
      }

      for (const c of this.clouds) {
        c.group.position.x = c.baseX + Math.sin(elapsed * c.speed + c.phase) * 3.5;
      }

      for (const st of this.animatedStars) {
        st.mesh.rotation.y = Math.sin(elapsed * 0.7 + st.phase) * 0.35;
      }
      for (const s of this.collectibleStars) {
        if (!s.collected) {
          s.mesh.rotation.y = elapsed * 0.55;
        }
      }

      if (this.state.theme === 'winter') {
        for (const p of this.snowParticles) {
          p.mesh.position.y -= p.speed * dt;
          p.mesh.position.x = p.baseX + Math.sin(elapsed * 1.3 + p.swayPhase) * 1.1;
          if (p.mesh.position.y < -4) p.mesh.position.y = 18;
        }
      }

      this.updatePhysicsAndCamera(dt);

      // Throttle passive hover raycasts for smooth iPad performance
      const nowMs = performance.now();
      if (!this.held && !this.isTrayDragging && this.state.toolMode !== 'explore' && nowMs - this.lastHoverRaycast > 50) {
        this.lastHoverRaycast = nowMs;
        this.computeAimTarget();
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  afterDraw(cb) {
    const gl = this.renderer.getContext();
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  // ---------- Public Controls ----------
  jump() {
    if (this.grounded || this.coyoteTimer > 0) {
      this.playerVel.y = JUMP_SPEED;
      this.grounded = false;
      this.coyoteTimer = 0;
      sfx.playJump(this.state.gravity);
    }
  }

  setVirtualMove(x, z) {
    this.virtualMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMove.z = THREE.MathUtils.clamp(z, -1, 1);
  }

  setViewBlend(val) {
    this.setTargetViewBlend(val);
  }

  setToolMode(mode) {
    this.state.toolMode = mode;
    if (mode === 'explore') {
      this.ghostMesh.visible = false;
      this.aimTarget = { placeCell: null, eraseBlock: null };
    }
    this.emitState();
  }

  setSelectedBlock(kind) {
    this.state.selectedBlock = kind;
    sfx.playChime();
    this.emitState();
  }

  setGravity(multiplier) {
    this.state.gravity = THREE.MathUtils.clamp(multiplier, 0.1, 2.0);
    this.emitState();
    this.scheduleSave();
  }

  setTheme(theme, playSound = true) {
    this.state.theme = theme;
    this.matBank.setTheme(theme);
    const isWinter = theme === 'winter';
    const topColor = isWinter ? '#5a84be' : '#2b88ff';
    const midColor = isWinter ? '#a8c3e2' : '#7cc4ff';
    const horizonColor = isWinter ? '#eaf2fb' : '#d8f2ff';
    this.skyUniforms.uTop.value.set(topColor);
    this.skyUniforms.uMid.value.set(midColor);
    this.skyUniforms.uHorizon.value.set(horizonColor);
    this.scene.background = new THREE.Color(midColor);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(isWinter ? '#e2edf8' : '#d0eeff');
    }
    this.hemi.color.set(isWinter ? '#dbe7ff' : '#ffffff');
    this.hemi.groundColor.set(isWinter ? '#8c9cb8' : '#6a8f3a');
    this.hemi.intensity = isWinter ? 1.85 : 2.1;
    this.sun.color.set(isWinter ? '#dfe9ff' : '#fff5d6');
    this.sun.intensity = isWinter ? 1.8 : 2.45;
    this.oceanMat.color.set(isWinter ? '#7ea8d4' : '#3ca9f7');
    this.snowGroup.visible = isWinter;
    if (playSound) sfx.playChime();
    this.emitState();
    this.scheduleSave();
  }

  teleportToPlatform(id, playSound = true) {
    const plat = PLATFORMS.find((p) => p.id === id) || PLATFORMS[0];
    this.playerPos.set(plat.spawn.x, plat.spawn.y + 0.5, plat.spawn.z);
    this.smoothEyeY = this.playerPos.y + PLAYER_EYE;
    this.playerVel.set(0, 0, 0);
    this.yaw = plat.spawn.yaw;
    this.pitch = this.viewBlend > 0.35 ? -0.56 : -0.16;
    this.grounded = false;
    this.state.currentPlatform = id;
    if (playSound) sfx.playChime();
    this.emitState();
  }

  resetWorld() {
    clearWorldSave();
    this.populateWorld(false);
    this.teleportToPlatform(this.state.currentPlatform, true);
    this.emitState();
  }

  toggleMuted() {
    this.state.muted = !this.state.muted;
    sfx.muted = this.state.muted;
    this.emitState();
  }

  getSwatches() {
    return this.matBank.swatches;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.cleanupListeners.forEach((fn) => fn());
    this.boxGeo.dispose();
    this.starGeo.dispose();
    this.skyDome.geometry.dispose();
    this.skyDome.material.dispose();
    this.ghostMesh.geometry.dispose();
    this.ghostMat.dispose();
    this.dragPreviewMesh.geometry.dispose();
    this.matBank.dispose();
    if (this.envRT) this.envRT.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
