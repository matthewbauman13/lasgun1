import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  COURTYARD_X_MAX,
  COURTYARD_X_MIN,
  COURTYARD_Y_MAX,
  GATE_X_MAX,
  GATE_X_MIN,
  GATE_Y,
  RaycastResult,
} from './engine';
import {
  CameraView,
  Enemy,
  FireMode,
  GameState,
  LaserBolt,
  Particle,
  Pickup,
  Pillar,
  Player,
} from './types';

export const WORLD_SCALE = 1 / 20; // 1200x720 -> 60x36 Three.js world units
const HALF_W = (ARENA_WIDTH * WORLD_SCALE) / 2; // 30
const HALF_H = (ARENA_HEIGHT * WORLD_SCALE) / 2; // 18
const MUZZLE_Y = 0.85;
const EYE_HEIGHT = 1.65; // Standing eye height
const FPS_BOLT_Y = 1.28;
const FPS_FOV = 74;
const TACTICAL_FOV = 40;

export function arenaToWorldX(ax: number): number {
  return ax * WORLD_SCALE - HALF_W;
}

export function arenaToWorldZ(ay: number): number {
  return ay * WORLD_SCALE - HALF_H;
}

export function worldToArenaX(wx: number): number {
  return (wx + HALF_W) / WORLD_SCALE;
}

export function worldToArenaY(wz: number): number {
  return (wz + HALF_H) / WORLD_SCALE;
}

// Reusable math scratchpads (zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -MUZZLE_Y);

export interface RenderSyncState {
  player: Player;
  pillars: Pillar[];
  enemies: Enemy[];
  bolts: LaserBolt[];
  particles: Particle[];
  pickups: Pickup[];
  sightRay: RaycastResult;
  isBeamFiring: boolean;
  fireMode: FireMode;
  gameState: GameState;
  pointerArenaX: number;
  pointerArenaY: number;
  pointerDown: boolean;
  screenShake: number;
  cameraView: CameraView;
  cameraYaw: number;
  gateOpen: boolean;
}

interface PlayerRig {
  root: THREE.Group;
  turret: THREE.Group;
  barrelSlide: THREE.Group;
  visorMat: THREE.MeshStandardMaterial;
  radiatorMat: THREE.MeshStandardMaterial;
  muzzleRingMat: THREE.MeshStandardMaterial;
  overdriveRing: THREE.Mesh;
  dashThruster: THREE.Mesh;
}

interface FirstPersonGunRig {
  root: THREE.Group;
  barrelSlide: THREE.Group;
  muzzleAnchor: THREE.Object3D;
  radiatorMat: THREE.MeshStandardMaterial;
  muzzleRingMat: THREE.MeshStandardMaterial;
  opticDotMat: THREE.MeshBasicMaterial;
}

interface EnemyRig {
  root: THREE.Group;
  shadow: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  spinner?: THREE.Object3D;
  hpBarGroup: THREE.Group;
  hpFill: THREE.Mesh;
  kind: Enemy['kind'];
}

interface PickupRig {
  root: THREE.Group;
  core: THREE.Object3D;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.35)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArenaFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base dark scorched iron / basalt decking
  ctx.fillStyle = '#120f10';
  ctx.fillRect(0, 0, w, h);

  // Subtle forged steel brush & ash grit
  for (let i = 0; i < 4800; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const len = 5 + Math.random() * 16;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(168, 162, 158, 0.03)' : 'rgba(12, 10, 9, 0.2)';
    ctx.fillRect(x, y, len, 1);
  }

  // Primary armored floor plates
  const step = w / 8;
  ctx.strokeStyle = 'rgba(68, 64, 60, 0.55)';
  ctx.lineWidth = 2.5;
  for (let x = 0; x <= w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Fine sub-grid seams
  const subStep = step / 4;
  ctx.strokeStyle = 'rgba(41, 37, 36, 0.45)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += subStep) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += subStep) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Corner plate rivets & Imperial 8-point Aquila star markings at plate intersections
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.26)';
  ctx.fillStyle = 'rgba(180, 83, 9, 0.35)';
  ctx.lineWidth = 1.5;
  for (let x = step; x < w; x += step) {
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.lineTo(x + 10, y);
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x, y + 10);
      ctx.moveTo(x - 6, y - 6);
      ctx.lineTo(x + 6, y + 6);
      ctx.moveTo(x - 6, y + 6);
      ctx.lineTo(x + 6, y - 6);
      ctx.stroke();

      // Corner rivets around each plate joint
      for (const rx of [-14, 14]) {
        for (const ry of [-14, 14]) {
          ctx.beginPath();
          ctx.arc(x + rx, y + ry, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

function createExtrudedDiamondGeometry(
  rx: number,
  rz: number,
  height: number,
  bevel = 0.08
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(rx, 0);
  shape.lineTo(0, -rz);
  shape.lineTo(-rx * 0.85, 0);
  shape.lineTo(0, rz);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  return geo;
}

function createExtrudedDeltaGeometry(radius: number, height: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(radius * 1.25, 0);
  shape.lineTo(-radius * 0.9, -radius * 0.85);
  shape.lineTo(-radius * 0.45, 0);
  shape.lineTo(-radius * 0.9, radius * 0.85);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.06, 0);
  return geo;
}

export class SunlanceRenderer3D {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private container: HTMLElement;
  private pmremEnvTex: THREE.Texture;
  private shadowTex: THREE.CanvasTexture;
  private floorTex: THREE.CanvasTexture;

  private playerRig: PlayerRig;
  private fpsGunRig: FirstPersonGunRig;
  private enemyRigs = new Map<number, EnemyRig>();
  private pickupRigs = new Map<number, PickupRig>();
  private boltPool: THREE.Mesh[] = [];
  private boltGeo: THREE.CapsuleGeometry;
  private particleMesh: THREE.InstancedMesh;
  private maxParticles = 320;

  // Laser sightline & coherent beam meshes
  private sightLineMesh: THREE.Mesh;
  private sightLineMat: THREE.MeshBasicMaterial;
  private sightDotMesh: THREE.Mesh;
  private sightDotMat: THREE.MeshBasicMaterial;
  private beamCoreMesh: THREE.Mesh;
  private beamMidMesh: THREE.Mesh;
  private beamOuterMesh: THREE.Mesh;
  private beamMidMat: THREE.MeshBasicMaterial;
  private beamOuterMat: THREE.MeshBasicMaterial;
  private beamImpactMesh: THREE.Mesh;
  private muzzleLight: THREE.PointLight;
  private impactLight: THREE.PointLight;

  // 3D Ground Aim Reticle
  private reticleGroup: THREE.Group;
  private reticleRingMat: THREE.MeshBasicMaterial;
  private reticleTickMat: THREE.MeshBasicMaterial;

  // Sentinel telegraph laser lines
  private telegraphPool: THREE.Mesh[] = [];
  private telegraphMat: THREE.MeshBasicMaterial;

  // Arena South Gate energy barrier (visible when wave locks the gate)
  private gateBarrierMesh!: THREE.Mesh;
  private gateBarrierMat!: THREE.MeshBasicMaterial;

  // Camera state
  private camPos = new THREE.Vector3(0, 36.5, 34);
  private camLook = new THREE.Vector3(0, 0, 10.3);
  private camHeight = 36.5;
  private camOrbitDist = 22.8;
  private currentFov = TACTICAL_FOV;
  private renderedCamYaw = 0;
  private raycaster = new THREE.Raycaster();
  private ndcPointer = new THREE.Vector2();

  // Reusable disposables list
  private disposables: Array<{ dispose: () => void }> = [];
  private recoilOffset = 0;
  private fpsRecoilZ = 0;
  private walkPhase = 0;
  private prevYaw = 0;
  private swayX = 0;
  private swayY = 0;
  private prevBoltsCount = 0;
  private contextLost = false;

  constructor(container: HTMLElement, pillars: Pillar[]) {
    this.container = container;

    // 1. Software WebGL detection
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
    });

    // 3. Scene & Atmospheric Ash-Waste Horizon Fog
    this.scene = new THREE.Scene();
    const bgHex = 0x0c090a;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, 0.0085);

    // 4. Studio Environment Reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnvTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.pmremEnvTex;
    pmremGenerator.dispose();

    // 5. Camera (near=0.08 keeps first-person lasgun viewmodel unclipped)
    this.camera = new THREE.PerspectiveCamera(TACTICAL_FOV, width / height, 0.08, 220);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.scene.add(this.camera);

    // 6. Balanced 3-Point Forge-Bastion Lighting Rig
    const hemi = new THREE.HemisphereLight(0x94a3b8, 0x1c1411, 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffdfb8, 2.2);
    keyLight.position.set(18, 38, 20);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 90;
    keyLight.shadow.camera.left = -36;
    keyLight.shadow.camera.right = 36;
    keyLight.shadow.camera.top = 26;
    keyLight.shadow.camera.bottom = -26;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd97706, 0.95);
    rimLight.position.set(-24, 18, -22);
    this.scene.add(rimLight);

    // Dynamic weapon lights (non-shadow casting for performance)
    this.muzzleLight = new THREE.PointLight(0xef4444, 0, 9, 2);
    this.scene.add(this.muzzleLight);
    this.impactLight = new THREE.PointLight(0xfbbf24, 0, 11, 2);
    this.scene.add(this.impactLight);

    // 7. Textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.shadowTex = createContactShadowTexture();
    this.floorTex = createArenaFloorTexture(maxAniso);
    this.disposables.push(this.shadowTex, this.floorTex, this.pmremEnvTex);

    // 8. Arena Environment, Perimeter Walls, Cover Pillars & Outer Ash-Waste Terrain
    this.buildEnvironment(pillars);

    // 9. Player Composite 3D Model & First-Person Kantrael Lasgun Viewmodel
    this.playerRig = this.buildPlayerRig();
    this.scene.add(this.playerRig.root);

    this.fpsGunRig = this.buildFirstPersonGunRig();
    this.fpsGunRig.root.visible = false;
    this.camera.add(this.fpsGunRig.root);

    // 10. Imperial Crimson Laser Sightline & Coherent Hellgun Beam Meshes
    const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10, 1, false);
    this.disposables.push(unitCyl);

    this.sightLineMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sightLineMesh = new THREE.Mesh(unitCyl, this.sightLineMat);
    this.sightLineMesh.visible = false;
    this.scene.add(this.sightLineMesh);

    const dotGeo = new THREE.SphereGeometry(0.18, 12, 12);
    this.sightDotMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
    this.sightDotMesh = new THREE.Mesh(dotGeo, this.sightDotMat);
    this.sightDotMesh.visible = false;
    this.scene.add(this.sightDotMesh);

    const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.beamMidMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.beamOuterMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.beamCoreMesh = new THREE.Mesh(unitCyl, beamCoreMat);
    this.beamMidMesh = new THREE.Mesh(unitCyl, this.beamMidMat);
    this.beamOuterMesh = new THREE.Mesh(unitCyl, this.beamOuterMat);
    this.beamCoreMesh.visible = false;
    this.beamMidMesh.visible = false;
    this.beamOuterMesh.visible = false;
    this.scene.add(this.beamOuterMesh, this.beamMidMesh, this.beamCoreMesh);

    const flareGeo = new THREE.SphereGeometry(0.45, 16, 16);
    this.beamImpactMesh = new THREE.Mesh(flareGeo, beamCoreMat);
    this.beamImpactMesh.visible = false;
    this.scene.add(this.beamImpactMesh);

    this.disposables.push(
      this.sightLineMat,
      dotGeo,
      this.sightDotMat,
      beamCoreMat,
      this.beamMidMat,
      this.beamOuterMat,
      flareGeo
    );

    // 11. 3D Auspex Aim Reticle on ground plane
    this.reticleGroup = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.46, 0.56, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.reticleRingMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, this.reticleRingMat);
    this.reticleGroup.add(ringMesh);

    const tickGeo = new THREE.BoxGeometry(0.28, 0.04, 0.07);
    this.reticleTickMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    for (let i = 0; i < 4; i++) {
      const tick = new THREE.Mesh(tickGeo, this.reticleTickMat);
      const a = (i * Math.PI) / 2;
      tick.position.set(Math.cos(a) * 0.72, 0.01, Math.sin(a) * 0.72);
      tick.rotation.y = -a;
      this.reticleGroup.add(tick);
    }
    this.reticleGroup.position.y = 0.08;
    this.reticleGroup.visible = false;
    this.scene.add(this.reticleGroup);
    this.disposables.push(ringGeo, this.reticleRingMat, tickGeo, this.reticleTickMat);

    // 12. Telegraph pool & bolt geometry
    this.boltGeo = new THREE.CapsuleGeometry(0.11, 0.55, 4, 8);
    this.boltGeo.rotateX(Math.PI / 2);
    this.disposables.push(this.boltGeo);

    this.telegraphMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(this.telegraphMat);

    // 13. Instanced 3D Particles
    const partGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const partMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particleMesh = new THREE.InstancedMesh(partGeo, partMat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    this.scene.add(this.particleMesh);
    this.disposables.push(partGeo, partMat);

    // Pre-compile shaders on real GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildEnvironment(pillars: Pillar[]) {
    // Extended Outer Ash-Waste Terrain (prevents floating void)
    const outerGeo = new THREE.PlaneGeometry(240, 240);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshStandardMaterial({
      color: 0x100c0c,
      roughness: 0.94,
      metalness: 0.08,
    });
    const outerFloor = new THREE.Mesh(outerGeo, outerMat);
    outerFloor.position.y = -0.35;
    outerFloor.receiveShadow = true;
    this.scene.add(outerFloor);
    this.disposables.push(outerGeo, outerMat);

    // Outer Instanced Jagged Basalt Crags framing the proving bastion (clear of South Courtyard)
    const rockGeo = new THREE.DodecahedronGeometry(1.85, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x221c1a,
      roughness: 0.88,
      metalness: 0.14,
      flatShading: true,
    });
    const rockCount = 44;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    const dummy = new THREE.Object3D();
    let placedRocks = 0;
    for (let i = 0; i < rockCount + 12 && placedRocks < rockCount; i++) {
      const angle = (i / (rockCount + 12)) * Math.PI * 2 + (i % 3) * 0.08;
      const distX = HALF_W + 7 + (i % 5) * 4.5;
      const distZ = HALF_H + 6 + ((i * 7) % 5) * 4.0;
      const rx = Math.cos(angle) * distX;
      const rz = Math.sin(angle) * distZ;
      // Leave South Approach Courtyard lane clear
      if (rz > HALF_H - 3 && Math.abs(rx) < 13.5) continue;

      dummy.position.set(rx, -0.35 + (i % 3) * 0.35, rz);
      dummy.rotation.set(i * 0.5, i * 1.1, i * 0.3);
      const s = 0.85 + ((i * 13) % 10) * 0.14;
      dummy.scale.set(s * 1.25, s * (0.85 + (i % 4) * 0.3), s);
      dummy.updateMatrix();
      rocks.setMatrixAt(placedRocks, dummy.matrix);
      _color.setHex(placedRocks % 2 === 0 ? 0x241d1b : 0x191413);
      rocks.setColorAt(placedRocks, _color);
      placedRocks++;
    }
    rocks.count = placedRocks;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.scene.add(rocks);
    this.disposables.push(rockGeo, rockMat);

    // Main Imperial Bastion Iron Deck (60 x 36)
    const deckGeo = new THREE.BoxGeometry(HALF_W * 2, 0.34, HALF_H * 2);
    const deckMat = new THREE.MeshStandardMaterial({
      map: this.floorTex,
      roughness: 0.65,
      metalness: 0.32,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = -0.17;
    deck.receiveShadow = true;
    this.scene.add(deck);
    this.disposables.push(deckGeo, deckMat);

    // Outer South Approach Courtyard / Staging Causeway
    const courtW = (COURTYARD_X_MAX - COURTYARD_X_MIN) * WORLD_SCALE; // 16
    const courtZStart = HALF_H; // 18
    const courtZEnd = arenaToWorldZ(COURTYARD_Y_MAX); // 31
    const courtDepth = courtZEnd - courtZStart; // 13
    const courtCenterZ = (courtZStart + courtZEnd) / 2;

    const courtDeckGeo = new THREE.BoxGeometry(courtW, 0.34, courtDepth);
    const courtDeck = new THREE.Mesh(courtDeckGeo, deckMat);
    courtDeck.position.set(0, -0.17, courtCenterZ);
    courtDeck.receiveShadow = true;
    this.scene.add(courtDeck);
    this.disposables.push(courtDeckGeo);

    // Perimeter Gunmetal Battlements, Brass Rails & Forge-Ember Conduits
    const wallInset = 12 * WORLD_SCALE; // 0.6
    const playW = HALF_W * 2 - wallInset * 2;
    const playH = HALF_H * 2 - wallInset * 2;
    const gateMinW = arenaToWorldX(GATE_X_MIN); // -5
    const gateMaxW = arenaToWorldX(GATE_X_MAX); // +5
    const gateWidthW = gateMaxW - gateMinW; // 10

    const railMat = new THREE.MeshStandardMaterial({
      color: 0x292524,
      metalness: 0.78,
      roughness: 0.36,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      metalness: 0.88,
      roughness: 0.24,
    });
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.2,
    });
    this.disposables.push(railMat, brassMat, stripMat);

    const hRailGeo = new THREE.BoxGeometry(playW + 0.8, 0.7, 0.58);
    const vRailGeo = new THREE.BoxGeometry(0.58, 0.7, playH + 0.8);
    const hStripGeo = new THREE.BoxGeometry(playW - 2, 0.08, 0.14);
    const vStripGeo = new THREE.BoxGeometry(0.14, 0.08, playH - 2);
    const hEnergyRailGeo = new THREE.BoxGeometry(playW - 1.2, 0.08, 0.08);
    const vEnergyRailGeo = new THREE.BoxGeometry(0.08, 0.08, playH - 1.2);
    const postGeo = new THREE.BoxGeometry(0.32, 0.95, 0.32);

    // Split South wall wings flanking the central archway
    const wingLen = playW / 2 + 0.4 + gateMinW; // 29.8 - 5 = 24.8
    const sWingRailGeo = new THREE.BoxGeometry(wingLen, 0.7, 0.58);
    const sWingStripGeo = new THREE.BoxGeometry(wingLen - 1.6, 0.08, 0.14);
    const sWingUpperGeo = new THREE.BoxGeometry(wingLen - 1.2, 0.08, 0.08);
    this.disposables.push(
      hRailGeo,
      vRailGeo,
      hStripGeo,
      vStripGeo,
      hEnergyRailGeo,
      vEnergyRailGeo,
      postGeo,
      sWingRailGeo,
      sWingStripGeo,
      sWingUpperGeo
    );

    // North wall (solid)
    const northZ = -(playH / 2 + 0.27);
    const nRail = new THREE.Mesh(hRailGeo, railMat);
    nRail.position.set(0, 0.35, northZ);
    nRail.castShadow = true;
    nRail.receiveShadow = true;
    const nStrip = new THREE.Mesh(hStripGeo, stripMat);
    nStrip.position.set(0, 0.72, northZ);
    const nUpper = new THREE.Mesh(hEnergyRailGeo, brassMat);
    nUpper.position.set(0, 1.38, northZ);
    this.scene.add(nRail, nStrip, nUpper);
    for (let i = -3; i <= 3; i++) {
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set((i / 3.5) * (playW / 2 - 2), 1.08, northZ);
      this.scene.add(post);
    }

    // South wall (split into Left and Right wings around the open Bastion Gate)
    const southZ = playH / 2 + 0.27;
    for (const sx of [-1, 1]) {
      const wingCenterX = sx * (gateMaxW + wingLen / 2);
      const sRail = new THREE.Mesh(sWingRailGeo, railMat);
      sRail.position.set(wingCenterX, 0.35, southZ);
      sRail.castShadow = true;
      sRail.receiveShadow = true;

      const sStrip = new THREE.Mesh(sWingStripGeo, stripMat);
      sStrip.position.set(wingCenterX, 0.72, southZ);

      const sUpper = new THREE.Mesh(sWingUpperGeo, brassMat);
      sUpper.position.set(wingCenterX, 1.38, southZ);

      this.scene.add(sRail, sStrip, sUpper);

      for (let i = 0; i < 3; i++) {
        const post = new THREE.Mesh(postGeo, railMat);
        post.position.set(sx * (gateMaxW + 4.5 + i * 8.2), 1.08, southZ);
        this.scene.add(post);
      }
    }

    // East & West walls
    for (const sign of [-1, 1]) {
      const xPos = sign * (playW / 2 + 0.27);
      const vRail = new THREE.Mesh(vRailGeo, railMat);
      vRail.position.set(xPos, 0.35, 0);
      vRail.castShadow = true;
      vRail.receiveShadow = true;
      this.scene.add(vRail);

      const vStrip = new THREE.Mesh(vStripGeo, stripMat);
      vStrip.position.set(xPos, 0.72, 0);
      this.scene.add(vStrip);

      const vUpperBeam = new THREE.Mesh(vEnergyRailGeo, brassMat);
      vUpperBeam.position.set(xPos, 1.38, 0);
      this.scene.add(vUpperBeam);

      for (let i = -2; i <= 2; i++) {
        const post = new THREE.Mesh(postGeo, railMat);
        post.position.set(xPos, 1.08, (i / 2.5) * (playH / 2 - 2));
        this.scene.add(post);
      }
    }

    // Outer Courtyard Side Retaining Walls & Rear Parapet
    const cSideWallGeo = new THREE.BoxGeometry(0.58, 0.7, courtDepth + 0.6);
    const cRearWallGeo = new THREE.BoxGeometry(courtW + 1.16, 0.7, 0.58);
    const cSideStripGeo = new THREE.BoxGeometry(0.14, 0.08, courtDepth - 1.5);
    const cRearStripGeo = new THREE.BoxGeometry(courtW - 1.5, 0.08, 0.14);
    this.disposables.push(cSideWallGeo, cRearWallGeo, cSideStripGeo, cRearStripGeo);

    for (const sx of [-1, 1]) {
      const cx = sx * (courtW / 2 + 0.29);
      const sideWall = new THREE.Mesh(cSideWallGeo, railMat);
      sideWall.position.set(cx, 0.35, courtCenterZ);
      sideWall.castShadow = true;
      sideWall.receiveShadow = true;
      const sideStrip = new THREE.Mesh(cSideStripGeo, stripMat);
      sideStrip.position.set(cx, 0.72, courtCenterZ);
      this.scene.add(sideWall, sideStrip);

      // Guiding approach bollards along the courtyard
      for (const bz of [21.5, 26.5]) {
        const bollard = new THREE.Mesh(postGeo, railMat);
        bollard.position.set(sx * (gateMaxW + 0.5), 0.48, bz);
        bollard.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.2), stripMat);
        cap.position.set(sx * (gateMaxW + 0.5), 1.0, bz);
        this.scene.add(bollard, cap);
        this.disposables.push(cap.geometry);
      }
    }
    const rearWall = new THREE.Mesh(cRearWallGeo, railMat);
    rearWall.position.set(0, 0.35, courtZEnd + 0.29);
    rearWall.castShadow = true;
    rearWall.receiveShadow = true;
    const rearStrip = new THREE.Mesh(cRearStripGeo, stripMat);
    rearStrip.position.set(0, 0.72, courtZEnd + 0.29);
    this.scene.add(rearWall, rearStrip);

    // Grand Imperial Bastion Gatehouse Archway
    const gateZ = arenaToWorldZ(GATE_Y) + 0.27;
    const gPlinthGeo = new THREE.BoxGeometry(1.4, 0.5, 1.4);
    const gColGeo = new THREE.CylinderGeometry(0.46, 0.58, 3.6, 8);
    const gCollarGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.24, 8);
    const gBeaconGeo = new THREE.TorusGeometry(0.5, 0.08, 8, 16);
    gBeaconGeo.rotateX(Math.PI / 2);
    const gLintelGeo = new THREE.BoxGeometry(gateWidthW + 2.4, 0.72, 1.05);
    const gLintelTrimGeo = new THREE.BoxGeometry(gateWidthW + 2.5, 0.16, 1.12);
    const gCrestGeo = new THREE.OctahedronGeometry(0.42, 0);
    const gThreshGeo = new THREE.PlaneGeometry(gateWidthW, 0.34);
    gThreshGeo.rotateX(-Math.PI / 2);
    const gThreshMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.disposables.push(
      gPlinthGeo,
      gColGeo,
      gCollarGeo,
      gBeaconGeo,
      gLintelGeo,
      gLintelTrimGeo,
      gCrestGeo,
      gThreshGeo,
      gThreshMat
    );

    for (const sx of [-1, 1]) {
      const gx = sx * (gateMaxW + 0.48);
      const plinth = new THREE.Mesh(gPlinthGeo, railMat);
      plinth.position.set(gx, 0.25, gateZ);
      plinth.castShadow = true;
      const col = new THREE.Mesh(gColGeo, railMat);
      col.position.set(gx, 2.3, gateZ);
      col.castShadow = true;
      const collar = new THREE.Mesh(gCollarGeo, brassMat);
      collar.position.set(gx, 3.85, gateZ);
      const beacon = new THREE.Mesh(gBeaconGeo, stripMat);
      beacon.position.set(gx, 3.25, gateZ);
      this.scene.add(plinth, col, collar, beacon);
    }

    const lintel = new THREE.Mesh(gLintelGeo, railMat);
    lintel.position.set(0, 4.32, gateZ);
    lintel.castShadow = true;
    const lintelTrim = new THREE.Mesh(gLintelTrimGeo, brassMat);
    lintelTrim.position.set(0, 4.02, gateZ);
    const crest = new THREE.Mesh(gCrestGeo, stripMat);
    crest.position.set(0, 4.36, gateZ + 0.56);
    const thresh = new THREE.Mesh(gThreshGeo, gThreshMat);
    thresh.position.set(0, 0.02, gateZ - 0.12);
    this.scene.add(lintel, lintelTrim, crest, thresh);

    // Gate Energy Barrier (active only when wave seals the arena)
    const barrierGeo = new THREE.PlaneGeometry(gateWidthW, 3.7);
    this.gateBarrierMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.gateBarrierMesh = new THREE.Mesh(barrierGeo, this.gateBarrierMat);
    this.gateBarrierMesh.position.set(0, 1.88, gateZ);
    this.gateBarrierMesh.visible = false;
    this.scene.add(this.gateBarrierMesh);
    this.disposables.push(barrierGeo, this.gateBarrierMat);

    // Corner Gothic Bastion Obelisks (5-part composite structures)
    const pylonBaseGeo = new THREE.CylinderGeometry(0.92, 1.15, 0.55, 8);
    const pylonColGeo = new THREE.CylinderGeometry(0.58, 0.74, 2.3, 8);
    const pylonCollarGeo = new THREE.CylinderGeometry(0.7, 0.7, 0.22, 8);
    const pylonRingGeo = new THREE.TorusGeometry(0.64, 0.08, 8, 16);
    pylonRingGeo.rotateX(Math.PI / 2);
    const pylonCapGeo = new THREE.ConeGeometry(0.64, 0.85, 8);
    this.disposables.push(
      pylonBaseGeo,
      pylonColGeo,
      pylonCollarGeo,
      pylonRingGeo,
      pylonCapGeo
    );

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pylon = new THREE.Group();
        pylon.position.set(sx * (playW / 2 + 0.4), 0, sz * (playH / 2 + 0.4));

        const base = new THREE.Mesh(pylonBaseGeo, railMat);
        base.position.y = 0.275;
        base.castShadow = true;
        base.receiveShadow = true;

        const col = new THREE.Mesh(pylonColGeo, railMat);
        col.position.y = 1.68;
        col.castShadow = true;

        const collar = new THREE.Mesh(pylonCollarGeo, brassMat);
        collar.position.y = 2.65;

        const ring = new THREE.Mesh(pylonRingGeo, stripMat);
        ring.position.y = 2.15;

        const cap = new THREE.Mesh(pylonCapGeo, brassMat);
        cap.position.y = 3.22;

        pylon.add(base, col, collar, ring, cap);
        this.scene.add(pylon);
      }
    }

    // Imperial Gothic Bastion Pillars (Composite 6-part tactical cover)
    const pillarBaseMat = new THREE.MeshStandardMaterial({
      color: 0x292524,
      metalness: 0.78,
      roughness: 0.34,
    });
    const pillarCoreMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      metalness: 0.35,
      roughness: 0.65,
    });
    const pillarBrassMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      metalness: 0.88,
      roughness: 0.24,
    });
    const pillarCapMat = new THREE.MeshStandardMaterial({
      color: 0x44403c,
      metalness: 0.82,
      roughness: 0.28,
    });
    const pillarTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.7,
      roughness: 0.25,
    });
    this.disposables.push(
      pillarBaseMat,
      pillarCoreMat,
      pillarBrassMat,
      pillarCapMat,
      pillarTrimMat
    );

    for (const p of pillars) {
      const w = p.w * WORLD_SCALE;
      const d = p.h * WORLD_SCALE;
      const cx = arenaToWorldX(p.x + p.w / 2);
      const cz = arenaToWorldZ(p.y + p.h / 2);

      const group = new THREE.Group();
      group.position.set(cx, 0, cz);

      // 1. Stepped iron plinth base (flush on y = 0)
      const plinthGeo = new THREE.BoxGeometry(w, 0.34, d);
      const plinth = new THREE.Mesh(plinthGeo, pillarBaseMat);
      plinth.position.y = 0.17;
      plinth.castShadow = true;
      plinth.receiveShadow = true;

      // 2. Main dark basalt/ceramite bastion core
      const coreH = 2.05;
      const coreGeo = new THREE.BoxGeometry(w * 0.88, coreH, d * 0.88);
      const core = new THREE.Mesh(coreGeo, pillarCoreMat);
      core.position.y = 0.34 + coreH / 2;
      core.castShadow = true;
      core.receiveShadow = true;

      // 3. Burnished brass Aquila-band collar
      const brassBandGeo = new THREE.BoxGeometry(w * 0.94, 0.2, d * 0.94);
      const brassBand = new THREE.Mesh(brassBandGeo, pillarBrassMat);
      brassBand.position.y = 1.85;

      // 4. Recessed forge-ember light seam
      const seamGeo = new THREE.BoxGeometry(w * 0.91, 0.08, d * 0.91);
      const seam = new THREE.Mesh(seamGeo, pillarTrimMat);
      seam.position.y = 2.02;

      // 5. Corner Gothic buttress ribs
      const ribGeo = new THREE.BoxGeometry(0.24, coreH * 0.92, 0.24);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const rib = new THREE.Mesh(ribGeo, pillarBaseMat);
          rib.position.set(sx * (w * 0.43), 0.34 + (coreH * 0.92) / 2, sz * (d * 0.43));
          rib.castShadow = true;
          group.add(rib);
        }
      }

      // 6. Crenellated armored top cap
      const capGeo = new THREE.BoxGeometry(w * 0.8, 0.24, d * 0.8);
      const cap = new THREE.Mesh(capGeo, pillarCapMat);
      cap.position.y = 0.34 + coreH + 0.12;
      cap.castShadow = true;

      group.add(plinth, core, brassBand, seam, cap);
      this.scene.add(group);
      this.disposables.push(plinthGeo, coreGeo, brassBandGeo, seamGeo, ribGeo, capGeo);
    }
  }

  private buildPlayerRig(): PlayerRig {
    const root = new THREE.Group();

    // Grounded contact shadow disc
    const shadowGeo = new THREE.PlaneGeometry(2.1, 2.1);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.position.y = 0.02;
    root.add(shadowDisc);

    // Overdrive aura ring on ground
    const odGeo = new THREE.RingGeometry(0.95, 1.15, 32);
    odGeo.rotateX(-Math.PI / 2);
    const odMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const overdriveRing = new THREE.Mesh(odGeo, odMat);
    overdriveRing.position.y = 0.04;
    overdriveRing.visible = false;
    root.add(overdriveRing);

    // Lower armored iron skirt
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x292524,
      metalness: 0.78,
      roughness: 0.36,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      metalness: 0.88,
      roughness: 0.24,
    });
    const skirtGeo = new THREE.CylinderGeometry(0.68, 0.84, 0.34, 8);
    const skirt = new THREE.Mesh(skirtGeo, chassisMat);
    skirt.position.y = 0.25;
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    root.add(skirt);

    const trimRingGeo = new THREE.CylinderGeometry(0.7, 0.7, 0.08, 8);
    const trimRing = new THREE.Mesh(trimRingGeo, brassMat);
    trimRing.position.y = 0.42;
    root.add(trimRing);

    // Turret rotating group (+X forward in local space matches Math.atan2 angle)
    const turret = new THREE.Group();
    turret.position.y = 0.42;
    root.add(turret);

    // Upper crimson-oxide & gunmetal carapace hull
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      metalness: 0.55,
      roughness: 0.32,
    });
    const hullGeo = new THREE.CylinderGeometry(0.56, 0.66, 0.48, 8);
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.position.y = 0.26;
    hull.castShadow = true;
    turret.add(hull);

    // Pauldron shoulder armor plates with brass trim
    const pauldronGeo = new THREE.BoxGeometry(0.46, 0.3, 0.24);
    for (const zSign of [-1, 1]) {
      const pauldron = new THREE.Mesh(pauldronGeo, chassisMat);
      pauldron.position.set(-0.05, 0.36, zSign * 0.58);
      pauldron.castShadow = true;
      turret.add(pauldron);
    }

    // Auspex visor slit (emerald-green / amber optic, faces +X)
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0xd9f99d,
      emissive: 0x22c55e,
      emissiveIntensity: 0.95,
      roughness: 0.15,
      metalness: 0.2,
    });
    const visorGeo = new THREE.BoxGeometry(0.32, 0.15, 0.46);
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0.42, 0.36, 0);
    turret.add(visor);

    // Dorsal thermal radiator fins (color shifts with weapon heat)
    const radiatorMat = new THREE.MeshStandardMaterial({
      color: 0x44403c,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.72,
    });
    const finGeo = new THREE.BoxGeometry(0.46, 0.16, 0.08);
    for (const zOff of [-0.2, 0, 0.2]) {
      const fin = new THREE.Mesh(finGeo, radiatorMat);
      fin.position.set(-0.18, 0.56, zOff);
      turret.add(fin);
    }

    // Rear jump-thruster plume
    const thrusterGeo = new THREE.ConeGeometry(0.24, 0.7, 10);
    thrusterGeo.rotateZ(Math.PI / 2);
    const thrusterMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const dashThruster = new THREE.Mesh(thrusterGeo, thrusterMat);
    dashThruster.position.set(-0.95, 0.12, 0);
    dashThruster.visible = false;
    turret.add(dashThruster);

    // Heavy Kantrael Lasgun Barrel Slide Assembly (recoil animated along +X)
    const barrelSlide = new THREE.Group();
    barrelSlide.position.set(0, 0.43, 0);
    turret.add(barrelSlide);

    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0xa8a29e,
      metalness: 0.9,
      roughness: 0.22,
    });
    const shroudGeo = new THREE.BoxGeometry(0.95, 0.22, 0.28);
    const shroud = new THREE.Mesh(shroudGeo, chassisMat);
    shroud.position.set(0.68, 0, 0);
    shroud.castShadow = true;
    barrelSlide.add(shroud);

    const railGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.15, 10);
    railGeo.rotateZ(Math.PI / 2);
    const railTop = new THREE.Mesh(railGeo, barrelMat);
    railTop.position.set(0.86, 0.06, 0);
    const railBot = new THREE.Mesh(railGeo, brassMat);
    railBot.position.set(0.86, -0.06, 0);
    barrelSlide.add(railTop, railBot);

    const muzzleRingMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });
    const muzzleRingGeo = new THREE.TorusGeometry(0.11, 0.035, 8, 16);
    muzzleRingGeo.rotateY(Math.PI / 2);
    const muzzleRing = new THREE.Mesh(muzzleRingGeo, muzzleRingMat);
    muzzleRing.position.set(1.42, 0, 0);
    barrelSlide.add(muzzleRing);

    this.disposables.push(
      shadowGeo,
      shadowMat,
      odGeo,
      odMat,
      chassisMat,
      brassMat,
      skirtGeo,
      trimRingGeo,
      hullMat,
      hullGeo,
      pauldronGeo,
      visorMat,
      visorGeo,
      radiatorMat,
      finGeo,
      thrusterGeo,
      thrusterMat,
      barrelMat,
      shroudGeo,
      railGeo,
      muzzleRingMat,
      muzzleRingGeo
    );

    return {
      root,
      turret,
      barrelSlide,
      visorMat,
      radiatorMat,
      muzzleRingMat,
      overdriveRing,
      dashThruster,
    };
  }

  private buildFirstPersonGunRig(): FirstPersonGunRig {
    const root = new THREE.Group();
    // Held at standing chest/shoulder height on the right side, angled slightly toward crosshair
    root.position.set(0.28, -0.24, -0.52);
    root.rotation.set(0.02, 0.055, 0);

    const barrelSlide = new THREE.Group();
    root.add(barrelSlide);

    const receiverMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      metalness: 0.72,
      roughness: 0.34,
    });
    const casingMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      metalness: 0.42,
      roughness: 0.42,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      metalness: 0.88,
      roughness: 0.24,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xa8a29e,
      metalness: 0.9,
      roughness: 0.2,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x292524,
      metalness: 0.35,
      roughness: 0.65,
    });
    const radiatorMat = new THREE.MeshStandardMaterial({
      color: 0x44403c,
      emissive: 0xb45309,
      emissiveIntensity: 0.4,
      metalness: 0.72,
      roughness: 0.28,
    });
    const muzzleRingMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    });
    const opticDotMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.95,
    });

    // 1. Heavy boxy Kantrael receiver body + Imperial crimson side casing
    const bodyGeo = new THREE.BoxGeometry(0.115, 0.145, 0.44);
    const body = new THREE.Mesh(bodyGeo, receiverMat);
    body.position.set(0, -0.02, 0.06);
    barrelSlide.add(body);

    const sidePlateGeo = new THREE.BoxGeometry(0.124, 0.085, 0.32);
    const sidePlate = new THREE.Mesh(sidePlateGeo, casingMat);
    sidePlate.position.set(0, -0.015, 0.03);
    barrelSlide.add(sidePlate);

    // 2. Burnished brass Aquila side emblem & collar band
    const brassCollarGeo = new THREE.BoxGeometry(0.122, 0.11, 0.045);
    const brassCollar = new THREE.Mesh(brassCollarGeo, brassMat);
    brassCollar.position.set(0, -0.005, -0.17);
    barrelSlide.add(brassCollar);

    // 3. Ribbed handguard & power-cell magazine housing
    const gripGeo = new THREE.BoxGeometry(0.095, 0.09, 0.24);
    const grip = new THREE.Mesh(gripGeo, gripMat);
    grip.position.set(0, -0.085, -0.14);
    const magGeo = new THREE.BoxGeometry(0.06, 0.12, 0.08);
    const mag = new THREE.Mesh(magGeo, gripMat);
    mag.position.set(0, -0.135, -0.04);
    mag.rotation.x = 0.18;
    barrelSlide.add(grip, mag);

    // 4. Upper brushed steel shroud & twin las-accelerator rails
    const shroudGeo = new THREE.BoxGeometry(0.088, 0.052, 0.48);
    const shroud = new THREE.Mesh(shroudGeo, steelMat);
    shroud.position.set(0, 0.056, -0.12);
    barrelSlide.add(shroud);

    const railGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.54, 10);
    railGeo.rotateX(Math.PI / 2);
    const railTop = new THREE.Mesh(railGeo, steelMat);
    railTop.position.set(0, 0.032, -0.26);
    const railBot = new THREE.Mesh(railGeo, brassMat);
    railBot.position.set(0, -0.016, -0.26);
    barrelSlide.add(railTop, railBot);

    // 5. Dorsal thermal radiator fins
    const finGeo = new THREE.BoxGeometry(0.025, 0.045, 0.15);
    for (const xOff of [-0.046, 0, 0.046]) {
      const fin = new THREE.Mesh(finGeo, radiatorMat);
      fin.position.set(xOff, 0.092, 0.04);
      barrelSlide.add(fin);
    }

    // 6. Armored iron Auspex Reflex Sight + glowing reticle dot
    const opticBaseGeo = new THREE.BoxGeometry(0.062, 0.024, 0.095);
    const opticBase = new THREE.Mesh(opticBaseGeo, gripMat);
    opticBase.position.set(0, 0.094, -0.08);
    const opticArchGeo = new THREE.BoxGeometry(0.058, 0.044, 0.016);
    const opticArch = new THREE.Mesh(opticArchGeo, brassMat);
    opticArch.position.set(0, 0.122, -0.11);
    const opticDotGeo = new THREE.SphereGeometry(0.0055, 8, 8);
    const opticDot = new THREE.Mesh(opticDotGeo, opticDotMat);
    opticDot.position.set(0, 0.122, -0.09);
    barrelSlide.add(opticBase, opticArch, opticDot);

    // 7. Signature angled 40k Lasgun Muzzle Collar + Focusing Ring
    const nozzleGeo = new THREE.CylinderGeometry(0.03, 0.038, 0.08, 8);
    nozzleGeo.rotateX(Math.PI / 2);
    const nozzle = new THREE.Mesh(nozzleGeo, brassMat);
    nozzle.position.set(0, 0.008, -0.52);
    barrelSlide.add(nozzle);

    const muzzleRingGeo = new THREE.TorusGeometry(0.036, 0.01, 8, 18);
    const muzzleRing = new THREE.Mesh(muzzleRingGeo, muzzleRingMat);
    muzzleRing.position.set(0, 0.008, -0.56);
    barrelSlide.add(muzzleRing);

    const muzzleAnchor = new THREE.Object3D();
    muzzleAnchor.position.set(0, 0.008, -0.58);
    barrelSlide.add(muzzleAnchor);

    this.disposables.push(
      receiverMat,
      casingMat,
      brassMat,
      steelMat,
      gripMat,
      radiatorMat,
      muzzleRingMat,
      opticDotMat,
      bodyGeo,
      sidePlateGeo,
      brassCollarGeo,
      gripGeo,
      magGeo,
      shroudGeo,
      railGeo,
      finGeo,
      opticBaseGeo,
      opticArchGeo,
      opticDotGeo,
      nozzleGeo,
      muzzleRingGeo
    );

    return {
      root,
      barrelSlide,
      muzzleAnchor,
      radiatorMat,
      muzzleRingMat,
      opticDotMat,
    };
  }

  private createEnemyRig(enemy: Enemy): EnemyRig {
    const root = new THREE.Group();
    const r = enemy.radius * WORLD_SCALE;

    // Ground contact shadow
    const shadowGeo = new THREE.PlaneGeometry(r * 2.8, r * 2.8);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.8,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.02;
    root.add(shadow);

    const bodyMat = new THREE.MeshStandardMaterial({
      color:
        enemy.kind === 'SKIRMISHER'
          ? 0x991b1b
          : enemy.kind === 'SENTINEL'
            ? 0x292524
            : 0x581c87,
      roughness: 0.36,
      metalness: 0.62,
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.42,
      metalness: 0.84,
    });
    const brassTrimMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.28,
      metalness: 0.86,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color:
        enemy.kind === 'SKIRMISHER'
          ? 0xfca5a5
          : enemy.kind === 'SENTINEL'
            ? 0x34d399
            : 0xfbbf24,
      emissive:
        enemy.kind === 'SKIRMISHER'
          ? 0xef4444
          : enemy.kind === 'SENTINEL'
            ? 0x10b981
            : 0xd97706,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    });

    let spinner: THREE.Object3D | undefined;

    if (enemy.kind === 'SKIRMISHER') {
      // Chaos / Heretic Spiked Blade-Skimmer
      const hullGeo = createExtrudedDeltaGeometry(r, 0.36);
      const hull = new THREE.Mesh(hullGeo, bodyMat);
      hull.position.y = 0.68;
      hull.castShadow = true;

      const podGeo = new THREE.BoxGeometry(r * 0.85, 0.24, r * 0.58);
      const pod = new THREE.Mesh(podGeo, armorMat);
      pod.position.set(-r * 0.1, 1.04, 0);

      const eyeGeo = new THREE.SphereGeometry(r * 0.28, 10, 10);
      const eye = new THREE.Mesh(eyeGeo, accentMat);
      eye.position.set(r * 0.44, 0.9, 0);

      const thrusterGeo = new THREE.CylinderGeometry(r * 0.16, r * 0.22, 0.3, 8);
      thrusterGeo.rotateZ(Math.PI / 2);
      const thruster = new THREE.Mesh(thrusterGeo, brassTrimMat);
      thruster.position.set(-r * 0.68, 0.82, 0);

      root.add(hull, pod, eye, thruster);
      root.userData.geos = [shadowGeo, hullGeo, podGeo, eyeGeo, thrusterGeo];
    } else if (enemy.kind === 'SENTINEL') {
      // Dark-Iron & Oxidized Brass Necro-Artillery Obelisk
      const baseGeo = new THREE.CylinderGeometry(r * 0.84, r * 1.04, 0.68, 6);
      const base = new THREE.Mesh(baseGeo, armorMat);
      base.position.y = 0.36;
      base.castShadow = true;

      const hexGeo = new THREE.CylinderGeometry(r * 0.78, r * 0.86, 0.64, 6);
      const hex = new THREE.Mesh(hexGeo, bodyMat);
      hex.position.y = 1.02;
      hex.castShadow = true;

      // Brass collar & twin Gauss/Laser emitter prongs pointing along +X
      const prongGeo = new THREE.BoxGeometry(r * 1.05, 0.2, 0.16);
      const prongL = new THREE.Mesh(prongGeo, brassTrimMat);
      prongL.position.set(r * 0.68, 1.08, -r * 0.34);
      const prongR = new THREE.Mesh(prongGeo, brassTrimMat);
      prongR.position.set(r * 0.68, 1.08, r * 0.34);

      const coreGeo = new THREE.OctahedronGeometry(r * 0.38, 0);
      const core = new THREE.Mesh(coreGeo, accentMat);
      core.position.set(r * 0.2, 1.5, 0);
      spinner = core;

      root.add(base, hex, prongL, prongR, core);
      root.userData.geos = [shadowGeo, baseGeo, hexGeo, prongGeo, coreGeo];
    } else {
      // CHARGER: Heavy Warp-Brass Siege-Rammer
      const hullGeo = createExtrudedDiamondGeometry(r * 1.15, r * 0.98, 0.64, 0.08);
      const hull = new THREE.Mesh(hullGeo, bodyMat);
      hull.position.y = 0.42;
      hull.castShadow = true;

      const tuskGeo = new THREE.ConeGeometry(0.22, r * 1.05, 6);
      tuskGeo.rotateZ(-Math.PI / 2);
      const tuskL = new THREE.Mesh(tuskGeo, brassTrimMat);
      tuskL.position.set(r * 0.92, 0.72, -r * 0.42);
      const tuskR = new THREE.Mesh(tuskGeo, brassTrimMat);
      tuskR.position.set(r * 0.92, 0.72, r * 0.42);

      const spineGeo = new THREE.BoxGeometry(r * 0.92, 0.3, r * 0.62);
      const spine = new THREE.Mesh(spineGeo, armorMat);
      spine.position.set(-r * 0.15, 1.16, 0);

      const coreGeo = new THREE.TorusGeometry(r * 0.34, 0.09, 8, 16);
      coreGeo.rotateX(Math.PI / 2);
      const core = new THREE.Mesh(coreGeo, accentMat);
      core.position.set(0, 1.4, 0);
      spinner = core;

      root.add(hull, tuskL, tuskR, spine, core);
      root.userData.geos = [shadowGeo, hullGeo, tuskGeo, spineGeo, coreGeo];
    }

    // Floating compact 3D HP bar (shown only when damaged)
    const hpBarGroup = new THREE.Group();
    const barW = r * 2.1;
    const bgGeo = new THREE.PlaneGeometry(barW, 0.16);
    const bgMat = new THREE.MeshBasicMaterial({
      color: 0x1c1917,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const bgMesh = new THREE.Mesh(bgGeo, bgMat);

    const fillGeo = new THREE.PlaneGeometry(barW - 0.04, 0.11);
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      side: THREE.DoubleSide,
    });
    const hpFill = new THREE.Mesh(fillGeo, fillMat);
    hpFill.position.z = 0.01;
    hpBarGroup.add(bgMesh, hpFill);
    hpBarGroup.position.y = enemy.kind === 'SENTINEL' ? 2.02 : 1.78;
    hpBarGroup.visible = false;
    root.add(hpBarGroup);

    root.userData.mats = [
      shadowMat,
      bodyMat,
      armorMat,
      brassTrimMat,
      accentMat,
      bgMat,
      fillMat,
    ];
    (root.userData.geos as THREE.BufferGeometry[]).push(bgGeo, fillGeo);

    this.scene.add(root);
    return {
      root,
      shadow,
      bodyMat,
      accentMat,
      spinner,
      hpBarGroup,
      hpFill,
      kind: enemy.kind,
    };
  }

  private disposeEnemyRig(rig: EnemyRig) {
    this.scene.remove(rig.root);
    const geos = rig.root.userData.geos as THREE.BufferGeometry[] | undefined;
    const mats = rig.root.userData.mats as THREE.Material[] | undefined;
    geos?.forEach((g) => g.dispose());
    mats?.forEach((m) => m.dispose());
  }

  private createPickupRig(pk: Pickup): PickupRig {
    const root = new THREE.Group();
    const isCoolant = pk.kind === 'COOLANT';
    const color = isCoolant ? 0x38bdf8 : 0x22c55e;

    const ringGeo = new THREE.RingGeometry(0.42, 0.56, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: isCoolant ? 0x38bdf8 : 0xd97706,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.04;
    root.add(ring);

    const core = new THREE.Group();
    core.position.y = 0.65;
    const coreMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.45,
    });

    if (isCoolant) {
      const hexGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.52, 6);
      const hex = new THREE.Mesh(hexGeo, coreMat);
      core.add(hex);
      root.userData.geos = [ringGeo, hexGeo];
    } else {
      const hGeo = new THREE.BoxGeometry(0.62, 0.22, 0.22);
      const vGeo = new THREE.BoxGeometry(0.22, 0.62, 0.22);
      core.add(new THREE.Mesh(hGeo, coreMat), new THREE.Mesh(vGeo, coreMat));
      root.userData.geos = [ringGeo, hGeo, vGeo];
    }

    root.add(core);
    root.userData.mats = [ringMat, coreMat];
    this.scene.add(root);
    return { root, core };
  }

  private disposePickupRig(rig: PickupRig) {
    this.scene.remove(rig.root);
    const geos = rig.root.userData.geos as THREE.BufferGeometry[] | undefined;
    const mats = rig.root.userData.mats as THREE.Material[] | undefined;
    geos?.forEach((g) => g.dispose());
    mats?.forEach((m) => m.dispose());
  }

  private orientCylinderBetween(
    mesh: THREE.Mesh,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    radius: number
  ) {
    _vec3A.set(x1, y1, z1);
    _vec3B.set(x2, y2, z2);
    _vec3C.subVectors(_vec3B, _vec3A);
    const len = _vec3C.length();
    if (len < 0.001) {
      mesh.visible = false;
      return;
    }
    mesh.position.addVectors(_vec3A, _vec3B).multiplyScalar(0.5);
    _vec3C.divideScalar(len);
    _quat.setFromUnitVectors(_up, _vec3C);
    mesh.quaternion.copy(_quat);
    mesh.scale.set(radius, len, radius);
  }

  /** Converts client pointer coordinates to exact Arena (x, y) via 3D ray-plane intersection */
  public screenToArena(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    this.ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.ndcPointer, this.camera);
    const hit = this.raycaster.ray.intersectPlane(_aimPlane, _vec3A);
    if (!hit) return null;

    return {
      x: Math.max(0, Math.min(ARENA_WIDTH, worldToArenaX(hit.x))),
      y: Math.max(0, Math.min(COURTYARD_Y_MAX, worldToArenaY(hit.z))),
    };
  }

  public resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public syncAndRender(state: RenderSyncState, dt: number, nowMs: number) {
    if (this.contextLost) return;

    const p = state.player;
    const px = arenaToWorldX(p.x);
    const pz = arenaToWorldZ(p.y);

    const isFirstPerson =
      state.cameraView === 'FIRST_PERSON' && state.gameState !== 'TITLE_MENU';

    // Target FOV & Camera setup
    const targetFov = isFirstPerson
      ? FPS_FOV + (p.dashTimer > 0 ? 7 : p.overdriveTimer > 0 ? 3 : 0)
      : TACTICAL_FOV;
    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 10, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const moveSpeed = Math.hypot(p.vx, p.vy);
    let walkBobY = 0;
    let walkBobX = 0;

    // 1. Update 3D Camera (Title orbit vs 1st Person Stand-Up vs Tactical Tilt vs Overhead)
    if (state.gameState === 'TITLE_MENU') {
      const orbitT = nowMs * 0.00018;
      _vec3A.set(Math.sin(orbitT) * 14, 34, 24 + Math.cos(orbitT) * 5);
      _vec3B.set(0, 0, 0);
      this.camPos.lerp(_vec3A, 1 - Math.exp(-3 * dt));
      this.camLook.lerp(_vec3B, 1 - Math.exp(-3 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else if (isFirstPerson) {
      if (moveSpeed > 25 && p.dashTimer <= 0 && state.gameState === 'PLAYING') {
        this.walkPhase += dt * 11.5;
      } else {
        this.walkPhase += dt * 1.5;
      }
      const strideAmp =
        moveSpeed > 25 && p.dashTimer <= 0 && state.gameState === 'PLAYING' ? 1 : 0.08;
      walkBobY = Math.sin(this.walkPhase * 2) * 0.042 * strideAmp;
      walkBobX = Math.cos(this.walkPhase) * 0.024 * strideAmp;

      let shakeX = 0;
      let shakeY = 0;
      let shakeZ = 0;
      if (state.screenShake > 0 && state.gameState === 'PLAYING') {
        shakeX = (Math.random() - 0.5) * state.screenShake * 0.035;
        shakeY = (Math.random() - 0.5) * state.screenShake * 0.035;
        shakeZ = (Math.random() - 0.5) * state.screenShake * 0.035;
      }

      const eyeY = EYE_HEIGHT + walkBobY;
      this.camHeight = EYE_HEIGHT;
      this.camOrbitDist = 0;
      this.camPos.set(px, eyeY, pz);
      const cosPitch = Math.cos(p.pitch);
      const lookDirX = Math.cos(p.angle) * cosPitch;
      const lookDirY = Math.sin(p.pitch);
      const lookDirZ = Math.sin(p.angle) * cosPitch;
      this.camLook.set(px + lookDirX * 12, eyeY + lookDirY * 12, pz + lookDirZ * 12);

      this.camera.position.set(px + shakeX, eyeY + shakeY, pz + shakeZ);
      this.camera.lookAt(
        this.camLook.x + shakeX,
        this.camLook.y + shakeY,
        this.camLook.z + shakeZ
      );
    } else if (state.cameraView === 'OVERHEAD') {
      this.renderedCamYaw = THREE.MathUtils.damp(this.renderedCamYaw, state.cameraYaw, 10, dt);
      const targetX = px * 0.08;
      const targetZ = pz * 0.2;

      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, targetX, 10, dt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, 0, 10, dt);
      this.camLook.z = THREE.MathUtils.damp(this.camLook.z, targetZ, 10, dt);
      this.camHeight = THREE.MathUtils.damp(this.camHeight, 49, 10, dt);
      this.camOrbitDist = THREE.MathUtils.damp(this.camOrbitDist, 2.2, 10, dt);

      const sinY = Math.sin(this.renderedCamYaw);
      const cosY = Math.cos(this.renderedCamYaw);
      this.camPos.set(
        this.camLook.x - sinY * this.camOrbitDist,
        this.camHeight,
        this.camLook.z + cosY * this.camOrbitDist
      );

      let shakeX = 0;
      let shakeZ = 0;
      if (state.screenShake > 0 && state.gameState === 'PLAYING') {
        shakeX = (Math.random() - 0.5) * state.screenShake * 0.08;
        shakeZ = (Math.random() - 0.5) * state.screenShake * 0.08;
      }
      this.camera.position.set(this.camPos.x + shakeX, this.camPos.y, this.camPos.z + shakeZ);
      this.camera.lookAt(this.camLook.x, this.camLook.y, this.camLook.z);
    } else {
      // Tactical 2.5D Tilt with full 360-degree orbital yaw & smooth arena tracking
      this.renderedCamYaw = THREE.MathUtils.damp(this.renderedCamYaw, state.cameraYaw, 10, dt);
      const targetX = px * 0.24;
      const targetZ = pz * 0.38 + 1.2;

      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, targetX, 10, dt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, 0, 10, dt);
      this.camLook.z = THREE.MathUtils.damp(this.camLook.z, targetZ, 10, dt);
      this.camHeight = THREE.MathUtils.damp(this.camHeight, 36.5, 10, dt);
      this.camOrbitDist = THREE.MathUtils.damp(this.camOrbitDist, 22.8, 10, dt);

      const sinY = Math.sin(this.renderedCamYaw);
      const cosY = Math.cos(this.renderedCamYaw);
      this.camPos.set(
        this.camLook.x - sinY * this.camOrbitDist,
        this.camHeight,
        this.camLook.z + cosY * this.camOrbitDist
      );

      let shakeX = 0;
      let shakeZ = 0;
      if (state.screenShake > 0 && state.gameState === 'PLAYING') {
        shakeX = (Math.random() - 0.5) * state.screenShake * 0.08;
        shakeZ = (Math.random() - 0.5) * state.screenShake * 0.08;
      }
      this.camera.position.set(this.camPos.x + shakeX, this.camPos.y, this.camPos.z + shakeZ);
      this.camera.lookAt(this.camLook.x, this.camLook.y, this.camLook.z);
    }

    // Update South Gate energy barrier visibility & subtle shimmer
    this.gateBarrierMesh.visible = !state.gateOpen;
    if (!state.gateOpen) {
      this.gateBarrierMat.opacity = 0.2 + Math.sin(nowMs * 0.008) * 0.06;
    }

    // 2. Sync Player 3D Rig & First-Person Lasgun Viewmodel
    const playerBoltsNow = state.bolts.filter((b) => !b.isEnemy).length;
    if (playerBoltsNow > this.prevBoltsCount) {
      this.recoilOffset = -0.2;
      this.fpsRecoilZ = 0.085;
    }
    this.prevBoltsCount = playerBoltsNow;
    this.recoilOffset = THREE.MathUtils.damp(this.recoilOffset, 0, 16, dt);
    this.fpsRecoilZ = THREE.MathUtils.damp(this.fpsRecoilZ, 0, 18, dt);

    const heatNorm = p.heat / 100;
    const modeHex = state.fireMode === 'BEAM' ? 0xfbbf24 : 0xef4444;

    if (isFirstPerson) {
      this.playerRig.root.visible = false;
      this.fpsGunRig.root.visible = true;

      // Viewmodel sway & recoil
      let dYaw = p.angle - this.prevYaw;
      if (dYaw > Math.PI) dYaw -= Math.PI * 2;
      if (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.prevYaw = p.angle;
      this.swayX = THREE.MathUtils.damp(this.swayX, THREE.MathUtils.clamp(-dYaw * 0.35, -0.045, 0.045), 10, dt);
      this.swayY = THREE.MathUtils.damp(this.swayY, walkBobY * 0.4, 12, dt);

      const beamJitter = state.isBeamFiring ? Math.sin(nowMs * 0.08) * 0.004 : 0;
      this.fpsGunRig.root.position.set(
        0.28 + walkBobX * 0.5 + this.swayX + beamJitter,
        -0.24 + this.swayY - this.fpsRecoilZ * 0.14,
        -0.52 + this.fpsRecoilZ
      );
      this.fpsGunRig.barrelSlide.position.z = this.fpsRecoilZ * 0.55;
      this.fpsGunRig.barrelSlide.rotation.x = this.fpsRecoilZ * 0.55;

      if (p.overheated) {
        this.fpsGunRig.radiatorMat.emissive.setHex(0xef4444);
        this.fpsGunRig.radiatorMat.emissiveIntensity = 1.6;
        this.fpsGunRig.muzzleRingMat.color.setHex(0xef4444);
        this.fpsGunRig.muzzleRingMat.emissive.setHex(0xef4444);
        this.fpsGunRig.opticDotMat.color.setHex(0xef4444);
      } else {
        this.fpsGunRig.muzzleRingMat.color.setHex(modeHex);
        this.fpsGunRig.muzzleRingMat.emissive.setHex(modeHex);
        this.fpsGunRig.opticDotMat.color.setHex(
          state.sightRay.hitEnemyId !== null ? 0xef4444 : 0x22c55e
        );
        _color.setHex(0xb45309).lerp(new THREE.Color(0xef4444), heatNorm);
        this.fpsGunRig.radiatorMat.emissive.copy(_color);
        this.fpsGunRig.radiatorMat.emissiveIntensity = 0.35 + heatNorm * 1.3;
      }

      this.camera.updateMatrixWorld(true);
    } else {
      this.fpsGunRig.root.visible = false;
      this.playerRig.root.position.set(px, 0, pz);
      this.playerRig.turret.rotation.y = -p.angle;
      this.playerRig.turret.position.y = 0.42 + Math.sin(nowMs * 0.006) * 0.03;

      // Invulnerability blink
      this.playerRig.root.visible =
        !(p.invulnTimer > 0 && Math.floor(nowMs / 60) % 2 === 0);

      // Overdrive aura & dash thruster
      this.playerRig.overdriveRing.visible = p.overdriveTimer > 0;
      if (p.overdriveTimer > 0) {
        const s = 1 + Math.sin(nowMs * 0.012) * 0.08;
        this.playerRig.overdriveRing.scale.set(s, s, s);
      }
      this.playerRig.dashThruster.visible = p.dashTimer > 0;

      // Thermal radiator glow & barrel mode accent
      if (p.overheated) {
        this.playerRig.radiatorMat.emissive.setHex(0xef4444);
        this.playerRig.radiatorMat.emissiveIntensity = 1.6;
        this.playerRig.visorMat.emissive.setHex(0xef4444);
        this.playerRig.muzzleRingMat.color.setHex(0xef4444);
        this.playerRig.muzzleRingMat.emissive.setHex(0xef4444);
      } else {
        this.playerRig.visorMat.emissive.setHex(0x22c55e);
        this.playerRig.muzzleRingMat.color.setHex(modeHex);
        this.playerRig.muzzleRingMat.emissive.setHex(modeHex);
        _color.setHex(0xb45309).lerp(new THREE.Color(0xef4444), heatNorm);
        this.playerRig.radiatorMat.emissive.copy(_color);
        this.playerRig.radiatorMat.emissiveIntensity = 0.3 + heatNorm * 1.2;
      }

      this.playerRig.barrelSlide.position.x = this.recoilOffset;
    }

    // 3. Laser Sightline & Coherent Beam
    let mx: number;
    let my: number;
    let mz: number;
    const ex = arenaToWorldX(state.sightRay.endX);
    const ez = arenaToWorldZ(state.sightRay.endY);
    let ey = MUZZLE_Y;

    if (isFirstPerson) {
      this.fpsGunRig.muzzleAnchor.getWorldPosition(_vec3A);
      mx = _vec3A.x;
      my = _vec3A.y;
      mz = _vec3A.z;

      const distWorld = state.sightRay.distance * WORLD_SCALE;
      const aimSlope = Math.sin(p.pitch) / (Math.cos(p.pitch) || 0.001);
      ey = THREE.MathUtils.clamp(this.camPos.y + aimSlope * distWorld, 0.22, 2.8);
      if (state.sightRay.hitEnemyId !== null && Math.abs(p.pitch) < 0.14) {
        ey = THREE.MathUtils.lerp(ey, 1.15, 0.65);
      }
    } else {
      const muzzleDist = p.radius + 11;
      const muzzleAx = p.x + Math.cos(p.angle) * muzzleDist;
      const muzzleAy = p.y + Math.sin(p.angle) * muzzleDist;
      mx = arenaToWorldX(muzzleAx);
      my = MUZZLE_Y;
      mz = arenaToWorldZ(muzzleAy);
    }

    if (state.isBeamFiring) {
      this.sightLineMesh.visible = false;
      this.sightDotMesh.visible = false;

      const beamHex = p.overdriveTimer > 0 ? 0x38bdf8 : 0xfbbf24;
      const beamOuterHex = p.overdriveTimer > 0 ? 0x0ea5e9 : 0xef4444;
      this.beamMidMat.color.setHex(beamHex);
      this.beamOuterMat.color.setHex(beamOuterHex);

      const pulseW = 1 + Math.sin(nowMs * 0.045) * 0.16;
      const beamScale = isFirstPerson ? 0.6 : 1.0;
      this.beamCoreMesh.visible = true;
      this.beamMidMesh.visible = true;
      this.beamOuterMesh.visible = true;
      this.orientCylinderBetween(this.beamCoreMesh, mx, my, mz, ex, ey, ez, 0.065 * beamScale);
      this.orientCylinderBetween(this.beamMidMesh, mx, my, mz, ex, ey, ez, 0.16 * pulseW * beamScale);
      this.orientCylinderBetween(this.beamOuterMesh, mx, my, mz, ex, ey, ez, 0.36 * pulseW * beamScale);

      this.beamImpactMesh.visible = true;
      this.beamImpactMesh.position.set(ex, ey, ez);
      const flareScale = (0.75 + Math.sin(nowMs * 0.05) * 0.25) * (isFirstPerson ? 0.85 : 1);
      this.beamImpactMesh.scale.setScalar(flareScale);

      this.muzzleLight.color.setHex(beamHex);
      this.muzzleLight.intensity = 4.5;
      this.muzzleLight.position.set(mx, my + 0.15, mz);
      this.impactLight.color.setHex(beamHex);
      this.impactLight.intensity = 5.5;
      this.impactLight.position.set(ex, ey + 0.25, ez);
    } else if (state.gameState === 'PLAYING') {
      this.beamCoreMesh.visible = false;
      this.beamMidMesh.visible = false;
      this.beamOuterMesh.visible = false;
      this.beamImpactMesh.visible = false;
      this.impactLight.intensity = 0;

      this.sightLineMesh.visible = true;
      const sightHex = p.overheated ? 0xef4444 : state.fireMode === 'BEAM' ? 0xf59e0b : 0xef4444;
      this.sightLineMat.color.setHex(sightHex);
      this.orientCylinderBetween(
        this.sightLineMesh,
        mx,
        my,
        mz,
        ex,
        ey,
        ez,
        isFirstPerson ? 0.012 : 0.028
      );

      this.sightDotMesh.visible = true;
      this.sightDotMesh.position.set(ex, ey, ez);
      this.sightDotMesh.scale.setScalar(isFirstPerson ? 0.72 : 1.0);
      this.sightDotMat.color.setHex(
        state.sightRay.hitEnemyId !== null ? 0xfbbf24 : sightHex
      );

      this.muzzleLight.intensity = playerBoltsNow > 0 ? 1.8 : 0;
      this.muzzleLight.color.setHex(p.overdriveTimer > 0 ? 0x38bdf8 : 0xef4444);
      this.muzzleLight.position.set(mx, my + 0.1, mz);
    } else {
      this.sightLineMesh.visible = false;
      this.sightDotMesh.visible = false;
      this.beamCoreMesh.visible = false;
      this.beamMidMesh.visible = false;
      this.beamOuterMesh.visible = false;
      this.beamImpactMesh.visible = false;
      this.muzzleLight.intensity = 0;
      this.impactLight.intensity = 0;
    }

    // 4. 3D Ground Reticle (tactical views only)
    if (state.gameState === 'PLAYING' && !isFirstPerson) {
      this.reticleGroup.visible = true;
      this.reticleGroup.position.set(
        arenaToWorldX(state.pointerArenaX),
        0.08,
        arenaToWorldZ(state.pointerArenaY)
      );
      const rScale = state.pointerDown ? 0.78 : 1.0;
      this.reticleGroup.scale.setScalar(rScale);
      this.reticleGroup.rotation.y = nowMs * 0.0012;
      this.reticleRingMat.color.setHex(
        p.overheated ? 0xef4444 : state.fireMode === 'BEAM' ? 0xfbbf24 : 0xef4444
      );
    } else {
      this.reticleGroup.visible = false;
    }

    // 5. Sync Enemies & Sentinel Telegraphs
    const activeEnemyIds = new Set<number>();
    let teleIdx = 0;

    for (const enemy of state.enemies) {
      activeEnemyIds.add(enemy.id);
      let rig = this.enemyRigs.get(enemy.id);
      if (!rig) {
        rig = this.createEnemyRig(enemy);
        this.enemyRigs.set(enemy.id, rig);
      }

      const exW = arenaToWorldX(enemy.x);
      const ezW = arenaToWorldZ(enemy.y);
      const hoverY =
        enemy.kind === 'SKIRMISHER' ? 0.24 + Math.sin(nowMs * 0.007 + enemy.id) * 0.1 : 0;

      // Rotate chassis, keep contact shadow grounded at y=0.02 and HP bar upright toward camera
      rig.root.position.set(exW, hoverY, ezW);
      rig.shadow.position.y = 0.02 - hoverY;
      // Apply orientation to children except hpBarGroup & shadow
      for (const child of rig.root.children) {
        if (child !== rig.hpBarGroup && child !== rig.shadow) {
          child.rotation.y = -enemy.angle;
        }
      }

      if (rig.spinner) {
        rig.spinner.rotation.y = nowMs * 0.004 + enemy.id;
      }

      // Hit flash & Sentinel charge glow
      if (enemy.hitFlash > 0) {
        rig.bodyMat.emissive.setHex(0xffffff);
        rig.bodyMat.emissiveIntensity = 1.4;
      } else if (enemy.kind === 'SENTINEL' && enemy.telegraphTimer > 0) {
        rig.bodyMat.emissive.setHex(0xf59e0b);
        rig.bodyMat.emissiveIntensity = 0.6;
        rig.accentMat.emissiveIntensity = 2.2;
      } else {
        rig.bodyMat.emissive.setHex(0x000000);
        rig.bodyMat.emissiveIntensity = 0;
        rig.accentMat.emissiveIntensity = 0.9;
      }

      // Compact HP Bar above damaged enemies
      if (enemy.hp < enemy.maxHp) {
        rig.hpBarGroup.visible = true;
        rig.hpBarGroup.quaternion.copy(this.camera.quaternion);
        const pct = Math.max(0.01, Math.min(1, enemy.hp / enemy.maxHp));
        rig.hpFill.scale.x = pct;
        const barW = enemy.radius * WORLD_SCALE * 2.1 - 0.04;
        rig.hpFill.position.x = -((1 - pct) * barW) / 2;
      } else {
        rig.hpBarGroup.visible = false;
      }

      // Sentinel Telegraph Ray
      if (enemy.kind === 'SENTINEL' && enemy.telegraphTimer > 0) {
        let teleMesh = this.telegraphPool[teleIdx];
        if (!teleMesh) {
          teleMesh = new THREE.Mesh(
            this.sightLineMesh.geometry,
            this.telegraphMat
          );
          this.scene.add(teleMesh);
          this.telegraphPool.push(teleMesh);
        }
        teleMesh.visible = true;
        const endAx = enemy.x + Math.cos(enemy.angle) * 420;
        const endAy = enemy.y + Math.sin(enemy.angle) * 420;
        this.orientCylinderBetween(
          teleMesh,
          exW,
          1.08,
          ezW,
          arenaToWorldX(endAx),
          1.08,
          arenaToWorldZ(endAy),
          0.032
        );
        teleIdx++;
      }
    }

    for (let i = teleIdx; i < this.telegraphPool.length; i++) {
      this.telegraphPool[i].visible = false;
    }

    for (const [id, rig] of this.enemyRigs.entries()) {
      if (!activeEnemyIds.has(id)) {
        this.disposeEnemyRig(rig);
        this.enemyRigs.delete(id);
      }
    }

    // 6. Sync Pickups
    const activePickupIds = new Set<number>();
    for (const pk of state.pickups) {
      activePickupIds.add(pk.id);
      let rig = this.pickupRigs.get(pk.id);
      if (!rig) {
        rig = this.createPickupRig(pk);
        this.pickupRigs.set(pk.id, rig);
      }
      rig.root.position.set(arenaToWorldX(pk.x), 0, arenaToWorldZ(pk.y));
      rig.core.rotation.y = nowMs * 0.0028 + pk.id;
      rig.core.position.y = 0.85 + Math.sin(nowMs * 0.006 + pk.id) * 0.14;
    }
    for (const [id, rig] of this.pickupRigs.entries()) {
      if (!activePickupIds.has(id)) {
        this.disposePickupRig(rig);
        this.pickupRigs.delete(id);
      }
    }

    // 7. Sync Laser Bolts
    const boltY = isFirstPerson ? FPS_BOLT_Y : MUZZLE_Y;
    for (let i = 0; i < state.bolts.length; i++) {
      const b = state.bolts[i];
      let mesh = this.boltPool[i];
      if (!mesh) {
        const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        mesh = new THREE.Mesh(this.boltGeo, mat);
        this.scene.add(mesh);
        this.boltPool.push(mesh);
        this.disposables.push(mat);
      }
      mesh.visible = true;
      (mesh.material as THREE.MeshBasicMaterial).color.set(b.color);
      mesh.position.set(arenaToWorldX(b.x), boltY, arenaToWorldZ(b.y));
      const angle = Math.atan2(b.vy, b.vx);
      mesh.rotation.y = -angle + Math.PI / 2;
      mesh.scale.setScalar(b.isEnemy ? 1.35 : 1.0);
    }
    for (let i = state.bolts.length; i < this.boltPool.length; i++) {
      this.boltPool[i].visible = false;
    }

    // 8. Sync 3D Instanced Particles
    const pCount = Math.min(this.maxParticles, state.particles.length);
    this.particleMesh.count = pCount;
    for (let i = 0; i < pCount; i++) {
      const pt = state.particles[i];
      const lifeRatio = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      // Parabolic 3D arc height based on remaining life
      const arcY = 0.45 + Math.sin((1 - lifeRatio) * Math.PI) * 1.15;
      _vec3A.set(arenaToWorldX(pt.x), arcY, arenaToWorldZ(pt.y));
      const s = Math.max(0.15, (pt.size / 3) * lifeRatio);
      _vec3B.set(s, s, s);
      _quat.setFromAxisAngle(_up, (1 - lifeRatio) * 4 + i);
      _mat4.compose(_vec3A, _quat, _vec3B);
      this.particleMesh.setMatrixAt(i, _mat4);
      _color.set(pt.color);
      this.particleMesh.setColorAt(i, _color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }

    // 9. Render Frame
    this.renderer.render(this.scene, this.camera);
  }

  public dispose() {
    for (const rig of this.enemyRigs.values()) {
      this.disposeEnemyRig(rig);
    }
    this.enemyRigs.clear();

    for (const rig of this.pickupRigs.values()) {
      this.disposePickupRig(rig);
    }
    this.pickupRigs.clear();

    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
