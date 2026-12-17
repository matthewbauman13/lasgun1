import { Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { lasgunAudio } from '../game/audio';
import {
  ARENA_WIDTH,
  castLaserRay,
  clamp,
  COURTYARD_Y_MAX,
  createArenaPillars,
  getStaticObstacleRects,
  isInsideArena,
  PLAYER_SPAWN_X,
  PLAYER_SPAWN_Y,
  resolveCircleArenaAndPillars,
  spawnWaveEnemies,
} from '../game/engine';
import { SunlanceRenderer3D } from '../game/scene3d';
import {
  CameraView,
  Difficulty,
  Enemy,
  FireMode,
  GameState,
  HudSnapshot,
  LaserBolt,
  Particle,
  Pickup,
  Pillar,
  Player,
} from '../game/types';

interface LasgunArenaProps {
  gameState: GameState;
  difficulty: Difficulty;
  fireMode: FireMode;
  cameraView: CameraView;
  spinDir: -1 | 0 | 1;
  runNonce: number;
  ventSignal: number;
  startWaveSignal: number;
  highScore: number;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onSwitchMode: (mode: FireMode) => void;
  onSwitchCameraView: (view: CameraView) => void;
  onTogglePause: () => void;
  onStartWave: () => void;
  onGameOver: (finalSnapshot: HudSnapshot) => void;
}

interface SimState {
  player: Player;
  pillars: Pillar[];
  enemies: Enemy[];
  bolts: LaserBolt[];
  particles: Particle[];
  pickups: Pickup[];
  score: number;
  wave: number;
  combo: number;
  comboTimer: number;
  shotsFired: number;
  shotsHit: number;
  kills: number;
  waveBannerTimer: number;
  waveClearDelay: number;
  wavePending: boolean;
  beamTickAccum: number;
  screenShake: number;
}

function createInitialSim(): SimState {
  const pillars = createArenaPillars();
  const player: Player = {
    x: PLAYER_SPAWN_X,
    y: PLAYER_SPAWN_Y,
    vx: 0,
    vy: 0,
    radius: 15,
    angle: -Math.PI / 2,
    pitch: 0,
    hp: 100,
    maxHp: 100,
    heat: 0,
    overheated: false,
    overdriveTimer: 0,
    dashCooldown: 0,
    dashTimer: 0,
    dashDir: { x: 1, y: 0 },
    invulnTimer: 0,
    fireCooldown: 0,
  };

  return {
    player,
    pillars,
    enemies: [],
    bolts: [],
    particles: [],
    pickups: [],
    score: 0,
    wave: 1,
    combo: 1,
    comboTimer: 0,
    shotsFired: 0,
    shotsHit: 0,
    kills: 0,
    waveBannerTimer: 0,
    waveClearDelay: 0,
    wavePending: true,
    beamTickAccum: 0,
    screenShake: 0,
  };
}

export function LasgunArena({
  gameState,
  difficulty: _difficulty,
  fireMode,
  cameraView,
  spinDir,
  runNonce,
  ventSignal,
  startWaveSignal,
  highScore,
  onHudUpdate,
  onSwitchMode,
  onSwitchCameraView,
  onTogglePause,
  onStartWave,
  onGameOver,
}: LasgunArenaProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const renderer3dRef = useRef<SunlanceRenderer3D | null>(null);
  const simRef = useRef<SimState>(createInitialSim());
  const nextEntityIdRef = useRef<number>(500);
  const [waveBanner, setWaveBanner] = useState<{ wave: number; visible: boolean }>({
    wave: 1,
    visible: false,
  });
  const [wavePrep, setWavePrep] = useState<{
    wave: number;
    pending: boolean;
    insideArena: boolean;
  }>({
    wave: 1,
    pending: true,
    insideArena: false,
  });
  const [pointerLocked, setPointerLocked] = useState(false);
  const [hitMarkerActive, setHitMarkerActive] = useState(false);
  const [damageFlash, setDamageFlash] = useState(false);
  const [targetLocked, setTargetLocked] = useState(false);

  const keysRef = useRef<Set<string>>(new Set());
  const pointerRef = useRef<{ x: number; y: number; down: boolean }>({
    x: PLAYER_SPAWN_X,
    y: PLAYER_SPAWN_Y - 220,
    down: false,
  });
  const lastClientRef = useRef<{ x: number; y: number } | null>(null);
  const middleDragXRef = useRef<number | null>(null);
  const cameraYawRef = useRef(0);
  const hitMarkerTimerRef = useRef(0);
  const damageFlashTimerRef = useRef(0);

  // Latest props in refs for the animation loop
  const gameStateRef = useRef(gameState);
  const difficultyRef = useRef(_difficulty);
  const fireModeRef = useRef(fireMode);
  const cameraViewRef = useRef(cameraView);
  const spinDirRef = useRef(spinDir);
  const highScoreRef = useRef(highScore);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onGameOverRef = useRef(onGameOver);

  gameStateRef.current = gameState;
  difficultyRef.current = _difficulty;
  fireModeRef.current = fireMode;
  cameraViewRef.current = cameraView;
  spinDirRef.current = spinDir;
  highScoreRef.current = highScore;
  onHudUpdateRef.current = onHudUpdate;
  onGameOverRef.current = onGameOver;

  // Reset simulation whenever runNonce increments
  useEffect(() => {
    simRef.current = createInitialSim();
    nextEntityIdRef.current = 500;
    pointerRef.current.down = false;
    cameraYawRef.current = 0;
    middleDragXRef.current = null;
    lasgunAudio.stopBeam();

    const s = simRef.current;
    const inside = isInsideArena(s.player.x, s.player.y);
    setWaveBanner({ wave: 1, visible: false });
    setWavePrep({ wave: 1, pending: true, insideArena: inside });
    onHudUpdateRef.current({
      hp: s.player.hp,
      maxHp: s.player.maxHp,
      heat: s.player.heat,
      overheated: s.player.overheated,
      overdriveTimer: s.player.overdriveTimer,
      dashReadyPct: 100,
      score: 0,
      highScore: highScoreRef.current,
      wave: 1,
      combo: 1,
      enemiesRemaining: 0,
      fireMode: fireModeRef.current,
      shotsFired: 0,
      shotsHit: 0,
      kills: 0,
      waveBannerTimer: 0,
      wavePending: true,
      insideArena: inside,
    });
  }, [runNonce]);

  // Spawn pending wave when player triggers Start Wave
  useEffect(() => {
    if (startWaveSignal === 0) return;
    const sim = simRef.current;
    if (gameStateRef.current !== 'PLAYING' || !sim.wavePending) return;
    sim.wavePending = false;
    sim.waveClearDelay = 0;
    sim.waveBannerTimer = 2.0;
    sim.enemies = spawnWaveEnemies(
      sim.wave,
      difficultyRef.current,
      sim.player,
      sim.pillars,
      nextEntityIdRef
    );
    setWavePrep({
      wave: sim.wave,
      pending: false,
      insideArena: isInsideArena(sim.player.x, sim.player.y),
    });
    setWaveBanner({ wave: sim.wave, visible: true });
  }, [startWaveSignal]);

  // Manual heat vent trigger
  useEffect(() => {
    if (ventSignal === 0) return;
    const sim = simRef.current;
    if (gameStateRef.current !== 'PLAYING') return;
    sim.player.heat = Math.max(0, sim.player.heat - 45);
    if (sim.player.overheated && sim.player.heat < 40) {
      sim.player.overheated = false;
    }
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 90;
      sim.particles.push({
        x: sim.player.x,
        y: sim.player.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35,
        maxLife: 0.35,
        size: 2.5,
        color: '#e2e8f0',
      });
    }
  }, [ventSignal]);

  // Stop audio beam & exit pointer lock when not playing or not in 1st person
  useEffect(() => {
    if (gameState !== 'PLAYING') {
      lasgunAudio.stopBeam();
      pointerRef.current.down = false;
      keysRef.current.clear();
      lastClientRef.current = null;
      if (document.pointerLockElement === mountRef.current) {
        try {
          document.exitPointerLock?.();
        } catch {
          // Ignore exit pointer lock errors
        }
      }
    } else if (cameraView !== 'FIRST_PERSON') {
      lastClientRef.current = null;
      if (document.pointerLockElement === mountRef.current) {
        try {
          document.exitPointerLock?.();
        } catch {
          // Ignore exit pointer lock errors
        }
      }
    }
    return () => {
      lasgunAudio.stopBeam();
    };
  }, [gameState, cameraView]);

  // Track pointer lock & locked mouse movement for 1st-person look
  useEffect(() => {
    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === mountRef.current;
      setPointerLocked(locked);
      lastClientRef.current = null;
    };
    const onDocumentMouseMove = (e: MouseEvent) => {
      if (
        gameStateRef.current !== 'PLAYING' ||
        cameraViewRef.current !== 'FIRST_PERSON' ||
        document.pointerLockElement !== mountRef.current
      ) {
        return;
      }
      const p = simRef.current.player;
      const sens = 0.0024;
      p.angle += e.movementX * sens;
      p.pitch = clamp(p.pitch - e.movementY * sens, -0.52, 0.52);
    };

    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('mousemove', onDocumentMouseMove);
    return () => {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('mousemove', onDocumentMouseMove);
    };
  }, []);

  // Keyboard & window blur listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      if (key === 'escape' || key === 'p') {
        if (gameStateRef.current === 'PLAYING' || gameStateRef.current === 'PAUSED') {
          e.preventDefault();
          onTogglePause();
        }
        return;
      }

      if (key === 'v' && gameStateRef.current !== 'TITLE_MENU') {
        const cur = cameraViewRef.current;
        const next: CameraView =
          cur === 'FIRST_PERSON' ? 'TILT' : cur === 'TILT' ? 'OVERHEAD' : 'FIRST_PERSON';
        onSwitchCameraView(next);
        return;
      }

      if (gameStateRef.current !== 'PLAYING') return;

      if (key === 'enter' && simRef.current.wavePending) {
        e.preventDefault();
        onStartWave();
        return;
      }

      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        e.preventDefault();
      }

      if (key === 'q') {
        onSwitchMode(fireModeRef.current === 'PULSE' ? 'BEAM' : 'PULSE');
        return;
      }
      if (key === '1') {
        onSwitchMode('PULSE');
        return;
      }
      if (key === '2') {
        onSwitchMode('BEAM');
        return;
      }
      if (key === 'r') {
        const sim = simRef.current;
        sim.player.heat = Math.max(0, sim.player.heat - 45);
        if (sim.player.overheated && sim.player.heat < 40) {
          sim.player.overheated = false;
        }
        return;
      }

      if (key === ' ' || key === 'shift') {
        const sim = simRef.current;
        if (sim.player.dashCooldown <= 0 && sim.player.dashTimer <= 0) {
          let dx = 0;
          let dy = 0;
          if (cameraViewRef.current === 'FIRST_PERSON') {
            const fwd =
              (keysRef.current.has('w') || keysRef.current.has('arrowup') ? 1 : 0) -
              (keysRef.current.has('s') || keysRef.current.has('arrowdown') ? 1 : 0);
            const strafe =
              (keysRef.current.has('d') ? 1 : 0) - (keysRef.current.has('a') ? 1 : 0);
            const cos = Math.cos(sim.player.angle);
            const sin = Math.sin(sim.player.angle);
            dx = cos * fwd - sin * strafe;
            dy = sin * fwd + cos * strafe;
          } else {
            const fwd =
              (keysRef.current.has('w') || keysRef.current.has('arrowup') ? 1 : 0) -
              (keysRef.current.has('s') || keysRef.current.has('arrowdown') ? 1 : 0);
            const strafe =
              (keysRef.current.has('d') ? 1 : 0) - (keysRef.current.has('a') ? 1 : 0);
            const yaw = cameraYawRef.current;
            const fwdX = Math.sin(yaw);
            const fwdY = -Math.cos(yaw);
            const rightX = Math.cos(yaw);
            const rightY = Math.sin(yaw);
            dx = fwdX * fwd + rightX * strafe;
            dy = fwdY * fwd + rightY * strafe;
          }

          if (dx === 0 && dy === 0) {
            dx = Math.cos(sim.player.angle);
            dy = Math.sin(sim.player.angle);
          } else {
            const len = Math.hypot(dx, dy);
            dx /= len;
            dy /= len;
          }
          sim.player.dashDir = { x: dx, y: dy };
          sim.player.dashTimer = 0.15;
          sim.player.dashCooldown = 1.35;
          sim.player.invulnTimer = Math.max(sim.player.invulnTimer, 0.2);
          lasgunAudio.playDash();
        }
      }

      keysRef.current.add(key);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    const handleBlur = () => {
      keysRef.current.clear();
      pointerRef.current.down = false;
      lasgunAudio.stopBeam();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [onSwitchMode, onSwitchCameraView, onTogglePause, onStartWave]);

  // Main Three.js WebGL initialization & simulation loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const r3d = new SunlanceRenderer3D(container, simRef.current.pillars);
    renderer3dRef.current = r3d;

    const ro = new ResizeObserver(() => {
      r3d.resize();
    });
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let hudAccum = 0;
    let prevBannerVisible = false;
    let prevBannerWave = 1;
    let prevPrepPending = true;
    let prevPrepWave = 1;
    let prevPrepInside = false;

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count: number,
      speedMax = 180
    ) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 30 + Math.random() * speedMax;
        const life = 0.18 + Math.random() * 0.25;
        sim.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life,
          maxLife: life,
          size: 1.8 + Math.random() * 2.2,
          color,
        });
      }
    };

    const damageEnemy = (
      enemy: Enemy,
      dmg: number,
      hitX: number,
      hitY: number,
      isPulse: boolean
    ) => {
      const sim = simRef.current;
      enemy.hp -= dmg;
      enemy.hitFlash = 0.09;
      hitMarkerTimerRef.current = 0.12;
      if (isPulse) sim.shotsHit += 1;
      spawnParticles(hitX, hitY, '#f59e0b', isPulse ? 5 : 2, 140);

      if (enemy.hp <= 0) {
        lasgunAudio.playEnemyDestroy();
        sim.kills += 1;
        sim.combo = Math.min(12, sim.combo + 1);
        sim.comboTimer = 3.2;
        const pts =
          enemy.kind === 'CHARGER' ? 180 : enemy.kind === 'SENTINEL' ? 140 : 100;
        sim.score += pts * sim.combo;
        sim.screenShake = Math.min(8, sim.screenShake + 3.5);
        spawnParticles(
          enemy.x,
          enemy.y,
          enemy.kind === 'CHARGER'
            ? '#c084fc'
            : enemy.kind === 'SENTINEL'
              ? '#fbbf24'
              : '#fb7185',
          16,
          230
        );

        const roll = Math.random();
        if (roll < 0.14) {
          sim.pickups.push({
            id: nextEntityIdRef.current++,
            kind: 'COOLANT',
            x: enemy.x,
            y: enemy.y,
            life: 12,
          });
        } else if (roll < 0.24) {
          sim.pickups.push({
            id: nextEntityIdRef.current++,
            kind: 'SHIELD',
            x: enemy.x,
            y: enemy.y,
            life: 12,
          });
        }
      } else if (isPulse) {
        lasgunAudio.playHit();
      }
    };

    const stepSimulation = (dt: number) => {
      const sim = simRef.current;
      const p = sim.player;
      const keys = keysRef.current;

      if (sim.waveBannerTimer > 0) sim.waveBannerTimer = Math.max(0, sim.waveBannerTimer - dt);
      if (sim.screenShake > 0) sim.screenShake = Math.max(0, sim.screenShake - dt * 24);
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (p.overdriveTimer > 0) p.overdriveTimer = Math.max(0, p.overdriveTimer - dt);
      if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);

      if (sim.comboTimer > 0) {
        sim.comboTimer -= dt;
        if (sim.comboTimer <= 0) sim.combo = 1;
      }

      if (hitMarkerTimerRef.current > 0) {
        hitMarkerTimerRef.current = Math.max(0, hitMarkerTimerRef.current - dt);
      }
      if (damageFlashTimerRef.current > 0) {
        damageFlashTimerRef.current = Math.max(0, damageFlashTimerRef.current - dt);
      }

      // WASD Movement (camera-relative in 1st person, world-aligned in tactical views)
      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.vx = p.dashDir.x * 820;
        p.vy = p.dashDir.y * 820;
        if (Math.random() < 0.75) {
          sim.particles.push({
            x: p.x,
            y: p.y,
            vx: -p.dashDir.x * 60,
            vy: -p.dashDir.y * 60,
            life: 0.16,
            maxLife: 0.16,
            size: 5,
            color: '#38bdf8',
          });
        }
      } else {
        // Continuous 360-degree camera spin (Arrows, Z/C, or HUD spin buttons)
        const keySpin =
          (keys.has('arrowright') || keys.has('c') ? 1 : 0) -
          (keys.has('arrowleft') || keys.has('z') ? 1 : 0);
        const totalSpin = keySpin !== 0 ? keySpin : spinDirRef.current;

        let mx = 0;
        let my = 0;
        if (cameraViewRef.current === 'FIRST_PERSON') {
          const fwd =
            (keys.has('w') || keys.has('arrowup') ? 1 : 0) -
            (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
          const strafe = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
          const cos = Math.cos(p.angle);
          const sin = Math.sin(p.angle);
          mx = cos * fwd - sin * strafe;
          my = sin * fwd + cos * strafe;

          if (totalSpin !== 0) {
            p.angle += totalSpin * 2.5 * dt;
          }
        } else {
          if (totalSpin !== 0) {
            cameraYawRef.current += totalSpin * 2.3 * dt;
          }
          const fwd =
            (keys.has('w') || keys.has('arrowup') ? 1 : 0) -
            (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
          const strafe = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
          const yaw = cameraYawRef.current;
          const fwdX = Math.sin(yaw);
          const fwdY = -Math.cos(yaw);
          const rightX = Math.cos(yaw);
          const rightY = Math.sin(yaw);
          mx = fwdX * fwd + rightX * strafe;
          my = fwdY * fwd + rightY * strafe;
        }

        if (mx !== 0 || my !== 0) {
          const len = Math.hypot(mx, my);
          mx /= len;
          my /= len;
        }
        const moveSpeed = p.overdriveTimer > 0 ? 335 : 295;
        p.vx = mx * moveSpeed;
        p.vy = my * moveSpeed;
      }

      const gateOpenForPlayer = sim.wavePending || !isInsideArena(p.x, p.y);
      const nextPos = resolveCircleArenaAndPillars(
        { x: p.x + p.vx * dt, y: p.y + p.vy * dt },
        p.radius,
        sim.pillars,
        gateOpenForPlayer
      );
      p.x = nextPos.x;
      p.y = nextPos.y;

      // Aim angle toward 3D-raycasted pointer in tactical views; mouse look controls yaw in 1st person
      if (cameraViewRef.current !== 'FIRST_PERSON') {
        p.angle = Math.atan2(pointerRef.current.y - p.y, pointerRef.current.x - p.x);
      }

      const muzzleDist = p.radius + 11;
      const muzzleX = p.x + Math.cos(p.angle) * muzzleDist;
      const muzzleY = p.y + Math.sin(p.angle) * muzzleDist;

      // Firing logic
      const isFiring = pointerRef.current.down && !p.overheated;
      const mode = fireModeRef.current;

      if (isFiring && mode === 'BEAM') {
        lasgunAudio.startBeam();
        const ray = castLaserRay(
          muzzleX,
          muzzleY,
          Math.cos(p.angle),
          Math.sin(p.angle),
          1400,
          sim.pillars,
          sim.enemies,
          gateOpenForPlayer
        );

        const heatRate = p.overdriveTimer > 0 ? 10 : 28;
        p.heat = Math.min(100, p.heat + heatRate * dt);
        if (p.heat >= 100) {
          p.overheated = true;
          lasgunAudio.stopBeam();
          lasgunAudio.playOverheat();
        }

        if (ray.hitEnemyId !== null) {
          const target = sim.enemies.find((e) => e.id === ray.hitEnemyId);
          if (target) {
            const dps = p.overdriveTimer > 0 ? 125 : 88;
            damageEnemy(target, dps * dt, ray.endX, ray.endY, false);
            sim.beamTickAccum += dt;
            if (sim.beamTickAccum >= 0.14) {
              sim.beamTickAccum = 0;
              sim.shotsFired += 1;
              sim.shotsHit += 1;
            }
          }
        } else if (ray.hitObstacle && Math.random() < 0.45) {
          spawnParticles(ray.endX, ray.endY, '#fbbf24', 1, 90);
        }
      } else {
        lasgunAudio.stopBeam();
        if (isFiring && mode === 'PULSE' && p.fireCooldown <= 0) {
          const cooldown = p.overdriveTimer > 0 ? 0.085 : 0.14;
          p.fireCooldown = cooldown;
          if (!sim.wavePending) sim.shotsFired += 1;

          const boltSpeed = 1150;
          const damage = p.overdriveTimer > 0 ? 22 : 17;
          sim.bolts.push({
            id: nextEntityIdRef.current++,
            x: muzzleX,
            y: muzzleY,
            prevX: muzzleX,
            prevY: muzzleY,
            vx: Math.cos(p.angle) * boltSpeed,
            vy: Math.sin(p.angle) * boltSpeed,
            damage,
            life: 1.4,
            isEnemy: false,
            color: p.overdriveTimer > 0 ? '#38bdf8' : '#ef4444',
          });

          const heatGain = p.overdriveTimer > 0 ? 2.2 : 5.5;
          p.heat = Math.min(100, p.heat + heatGain);
          if (p.heat >= 100) {
            p.overheated = true;
            lasgunAudio.playOverheat();
          }
          lasgunAudio.playPulseShot(p.overdriveTimer > 0);
        } else {
          const coolRate = p.overheated ? 26 : 34;
          p.heat = Math.max(0, p.heat - coolRate * dt);
          if (p.overheated && p.heat <= 30) {
            p.overheated = false;
          }
        }
      }

      // Update bolts
      const boltObstacles = getStaticObstacleRects(sim.pillars, gateOpenForPlayer);
      for (let i = sim.bolts.length - 1; i >= 0; i--) {
        const b = sim.bolts[i];
        b.prevX = b.x;
        b.prevY = b.y;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;

        let remove =
          b.life <= 0 ||
          b.x < 12 ||
          b.x > ARENA_WIDTH - 12 ||
          b.y < 12 ||
          b.y > COURTYARD_Y_MAX - 12;

        if (!remove) {
          for (const obs of boltObstacles) {
            if (b.x >= obs.x && b.x <= obs.x + obs.w && b.y >= obs.y && b.y <= obs.y + obs.h) {
              remove = true;
              spawnParticles(b.x, b.y, b.color, 4, 110);
              break;
            }
          }
        }

        if (!remove && !b.isEnemy) {
          for (const enemy of sim.enemies) {
            if (enemy.hp <= 0) continue;
            const dist = Math.hypot(b.x - enemy.x, b.y - enemy.y);
            if (dist <= enemy.radius + 5) {
              damageEnemy(enemy, b.damage, b.x, b.y, true);
              remove = true;
              break;
            }
          }
        } else if (!remove && b.isEnemy) {
          const dist = Math.hypot(b.x - p.x, b.y - p.y);
          if (dist <= p.radius + 5 && p.invulnTimer <= 0) {
            p.hp = Math.max(0, p.hp - b.damage);
            p.invulnTimer = 0.45;
            damageFlashTimerRef.current = 0.25;
            sim.combo = 1;
            sim.screenShake = 7;
            lasgunAudio.playPlayerDamage();
            spawnParticles(p.x, p.y, '#ef4444', 10, 180);
            remove = true;
          }
        }

        if (remove) {
          sim.bolts.splice(i, 1);
        }
      }

      sim.enemies = sim.enemies.filter((e) => e.hp > 0);

      const diffSpeed =
        difficultyRef.current === 'OVERDRIVE'
          ? 1.2
          : difficultyRef.current === 'VETERAN'
            ? 1.1
            : 1.0;

      for (const enemy of sim.enemies) {
        if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);

        const toPx = p.x - enemy.x;
        const toPy = p.y - enemy.y;
        const dist = Math.hypot(toPx, toPy) || 1;
        const dirX = toPx / dist;
        const dirY = toPy / dist;
        enemy.angle = Math.atan2(dirY, dirX);

        if (enemy.kind === 'SKIRMISHER') {
          const spd = (135 + Math.min(45, sim.wave * 4)) * diffSpeed;
          enemy.vx = dirX * spd;
          enemy.vy = dirY * spd;
        } else if (enemy.kind === 'SENTINEL') {
          const desiredDist = 290;
          if (dist > desiredDist + 40) {
            enemy.vx = dirX * 92 * diffSpeed;
            enemy.vy = dirY * 92 * diffSpeed;
          } else if (dist < desiredDist - 50) {
            enemy.vx = -dirX * 70 * diffSpeed;
            enemy.vy = -dirY * 70 * diffSpeed;
          } else {
            enemy.vx *= 0.85;
            enemy.vy *= 0.85;
          }

          enemy.fireTimer -= dt;
          if (enemy.fireTimer <= 0 && enemy.telegraphTimer <= 0) {
            enemy.telegraphTimer = 0.65;
          }
          if (enemy.telegraphTimer > 0) {
            enemy.telegraphTimer -= dt;
            enemy.vx *= 0.5;
            enemy.vy *= 0.5;
            if (enemy.telegraphTimer <= 0) {
              const boltSpd = 430 * diffSpeed;
              sim.bolts.push({
                id: nextEntityIdRef.current++,
                x: enemy.x + dirX * (enemy.radius + 6),
                y: enemy.y + dirY * (enemy.radius + 6),
                prevX: enemy.x,
                prevY: enemy.y,
                vx: dirX * boltSpd,
                vy: dirY * boltSpd,
                damage: 14,
                life: 2.5,
                isEnemy: true,
                color: '#f59e0b',
              });
              enemy.fireTimer = Math.max(1.2, 2.3 - sim.wave * 0.08);
            }
          }
        } else {
          const spd = (115 + Math.min(40, sim.wave * 3)) * diffSpeed;
          if (dist < 250 && enemy.fireTimer <= 0) {
            enemy.telegraphTimer = 0.45;
            enemy.fireTimer = 2.6;
          }
          if (enemy.telegraphTimer > 0) {
            enemy.telegraphTimer -= dt;
            enemy.vx = dirX * 340 * diffSpeed;
            enemy.vy = dirY * 340 * diffSpeed;
          } else {
            enemy.fireTimer -= dt;
            enemy.vx = dirX * spd;
            enemy.vy = dirY * spd;
          }
        }

        const resolved = resolveCircleArenaAndPillars(
          { x: enemy.x + enemy.vx * dt, y: enemy.y + enemy.vy * dt },
          enemy.radius,
          sim.pillars
        );
        enemy.x = resolved.x;
        enemy.y = resolved.y;

        const contactDist = Math.hypot(enemy.x - p.x, enemy.y - p.y);
        if (contactDist < enemy.radius + p.radius - 2 && p.invulnTimer <= 0) {
          p.hp = Math.max(0, p.hp - 16);
          p.invulnTimer = 0.6;
          damageFlashTimerRef.current = 0.28;
          sim.combo = 1;
          sim.screenShake = 8;
          lasgunAudio.playPlayerDamage();
          spawnParticles(p.x, p.y, '#ef4444', 12, 200);
        }
      }

      // Soft separation
      for (let i = 0; i < sim.enemies.length; i++) {
        for (let j = i + 1; j < sim.enemies.length; j++) {
          const a = sim.enemies[i];
          const b = sim.enemies[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const minSep = a.radius + b.radius + 4;
          if (dist < minSep) {
            const push = (minSep - dist) * 0.5;
            a.x -= (dx / dist) * push;
            a.y -= (dy / dist) * push;
            b.x += (dx / dist) * push;
            b.y += (dy / dist) * push;
          }
        }
      }

      // Pickups
      for (let i = sim.pickups.length - 1; i >= 0; i--) {
        const pk = sim.pickups[i];
        pk.life -= dt;
        if (Math.hypot(pk.x - p.x, pk.y - p.y) <= p.radius + 16) {
          lasgunAudio.playPickup();
          if (pk.kind === 'COOLANT') {
            p.heat = 0;
            p.overheated = false;
            p.overdriveTimer = 4.5;
            spawnParticles(pk.x, pk.y, '#38bdf8', 12, 160);
          } else {
            p.hp = Math.min(p.maxHp, p.hp + 22);
            spawnParticles(pk.x, pk.y, '#10b981', 12, 160);
          }
          sim.pickups.splice(i, 1);
          continue;
        }
        if (pk.life <= 0) sim.pickups.splice(i, 1);
      }

      // Particles
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const pt = sim.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.92;
        pt.vy *= 0.92;
        pt.life -= dt;
        if (pt.life <= 0) sim.particles.splice(i, 1);
      }

      // Wave progression (transition to free-roam prep phase before next wave)
      if (!sim.wavePending && sim.enemies.length === 0) {
        sim.waveClearDelay += dt;
        if (sim.waveClearDelay >= 0.9) {
          sim.waveClearDelay = 0;
          sim.wave += 1;
          sim.wavePending = true;
          sim.bolts = sim.bolts.filter((b) => !b.isEnemy);
          lasgunAudio.playWaveClear();
        }
      }

      // Game over
      if (p.hp <= 0) {
        lasgunAudio.stopBeam();
        onGameOverRef.current({
          hp: 0,
          maxHp: p.maxHp,
          heat: p.heat,
          overheated: p.overheated,
          overdriveTimer: p.overdriveTimer,
          dashReadyPct: Math.round(clamp(1 - p.dashCooldown / 1.35, 0, 1) * 100),
          score: sim.score,
          highScore: Math.max(highScoreRef.current, sim.score),
          wave: sim.wave,
          combo: sim.combo,
          enemiesRemaining: sim.enemies.length,
          fireMode: fireModeRef.current,
          shotsFired: sim.shotsFired,
          shotsHit: sim.shotsHit,
          kills: sim.kills,
          waveBannerTimer: 0,
          wavePending: sim.wavePending,
          insideArena: isInsideArena(p.x, p.y),
        });
      }
    };

    const afterDraw = (cb: () => void) => {
      const gl = r3d.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (gameStateRef.current === 'PLAYING') {
        stepSimulation(dt);
        hudAccum += dt;
        if (hudAccum >= 0.05) {
          hudAccum = 0;
          const s = simRef.current;
          onHudUpdateRef.current({
            hp: s.player.hp,
            maxHp: s.player.maxHp,
            heat: s.player.heat,
            overheated: s.player.overheated,
            overdriveTimer: s.player.overdriveTimer,
            dashReadyPct: Math.round(
              clamp(1 - s.player.dashCooldown / 1.35, 0, 1) * 100
            ),
            score: s.score,
            highScore: Math.max(highScoreRef.current, s.score),
            wave: s.wave,
            combo: s.combo,
            enemiesRemaining: s.enemies.length,
            fireMode: fireModeRef.current,
            shotsFired: s.shotsFired,
            shotsHit: s.shotsHit,
            kills: s.kills,
            waveBannerTimer: s.waveBannerTimer,
            wavePending: s.wavePending,
            insideArena: isInsideArena(s.player.x, s.player.y),
          });
        }
      }

      const sim = simRef.current;
      const insideNow = isInsideArena(sim.player.x, sim.player.y);
      const gateOpenNow = sim.wavePending || !insideNow;
      const bannerVisible = sim.waveBannerTimer > 0 && gameStateRef.current === 'PLAYING';
      if (bannerVisible !== prevBannerVisible || (bannerVisible && sim.wave !== prevBannerWave)) {
        prevBannerVisible = bannerVisible;
        prevBannerWave = sim.wave;
        setWaveBanner({ wave: sim.wave, visible: bannerVisible });
      }
      if (
        sim.wavePending !== prevPrepPending ||
        sim.wave !== prevPrepWave ||
        insideNow !== prevPrepInside
      ) {
        prevPrepPending = sim.wavePending;
        prevPrepWave = sim.wave;
        prevPrepInside = insideNow;
        setWavePrep({ wave: sim.wave, pending: sim.wavePending, insideArena: insideNow });
      }

      const p = sim.player;
      const muzzleDist = p.radius + 11;
      const muzzleX = p.x + Math.cos(p.angle) * muzzleDist;
      const muzzleY = p.y + Math.sin(p.angle) * muzzleDist;
      const sightRay = castLaserRay(
        muzzleX,
        muzzleY,
        Math.cos(p.angle),
        Math.sin(p.angle),
        1400,
        sim.pillars,
        sim.enemies,
        gateOpenNow
      );
      const isBeamFiring =
        gameStateRef.current === 'PLAYING' &&
        pointerRef.current.down &&
        !p.overheated &&
        fireModeRef.current === 'BEAM';

      const nextHitActive = hitMarkerTimerRef.current > 0;
      const nextDmgActive = damageFlashTimerRef.current > 0;
      const nextTargetLocked = sightRay.hitEnemyId !== null;
      setHitMarkerActive((prev) => (prev !== nextHitActive ? nextHitActive : prev));
      setDamageFlash((prev) => (prev !== nextDmgActive ? nextDmgActive : prev));
      setTargetLocked((prev) => (prev !== nextTargetLocked ? nextTargetLocked : prev));

      r3d.syncAndRender(
        {
          player: p,
          pillars: sim.pillars,
          enemies: sim.enemies,
          bolts: sim.bolts,
          particles: sim.particles,
          pickups: sim.pickups,
          sightRay,
          isBeamFiring,
          fireMode: fireModeRef.current,
          gameState: gameStateRef.current,
          pointerArenaX: pointerRef.current.x,
          pointerArenaY: pointerRef.current.y,
          pointerDown: pointerRef.current.down,
          screenShake: sim.screenShake,
          cameraView: cameraViewRef.current,
          cameraYaw: cameraYawRef.current,
          gateOpen: gateOpenNow,
        },
        dt,
        now
      );

      if (r3d.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (r3d.isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      lasgunAudio.stopBeam();
      r3d.dispose();
      renderer3dRef.current = null;
    };
  }, []);

  const handlePointerMove = (clientX: number, clientY: number) => {
    if (gameStateRef.current !== 'PLAYING') return;

    if (cameraViewRef.current === 'FIRST_PERSON') {
      // Locked pointer is handled by document mousemove; this handles unlocked fallback
      if (document.pointerLockElement === mountRef.current) return;
      if (lastClientRef.current) {
        const dx = clientX - lastClientRef.current.x;
        const dy = clientY - lastClientRef.current.y;
        const p = simRef.current.player;
        const sens = 0.0042;
        p.angle += dx * sens;
        p.pitch = clamp(p.pitch - dy * sens, -0.52, 0.52);
      }
      lastClientRef.current = { x: clientX, y: clientY };
      return;
    }

    if (middleDragXRef.current !== null) {
      const dx = clientX - middleDragXRef.current;
      cameraYawRef.current += dx * 0.0075;
      middleDragXRef.current = clientX;
    }

    const r3d = renderer3dRef.current;
    if (!r3d) return;
    const hit = r3d.screenToArena(clientX, clientY);
    if (hit) {
      pointerRef.current.x = hit.x;
      pointerRef.current.y = hit.y;
    }
  };

  const requestFpsPointerLock = () => {
    if (
      cameraViewRef.current !== 'FIRST_PERSON' ||
      gameStateRef.current !== 'PLAYING' ||
      document.pointerLockElement === mountRef.current
    ) {
      return;
    }
    try {
      const maybePromise = mountRef.current?.requestPointerLock?.() as unknown as
        | Promise<void>
        | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      // Fallback mouse-delta aiming still works if pointer lock is blocked
    }
  };

  const showFpsCrosshair = gameState === 'PLAYING' && cameraView === 'FIRST_PERSON';
  const crosshairBg = targetLocked
    ? 'bg-red-500'
    : fireMode === 'BEAM'
      ? 'bg-amber-400'
      : 'bg-amber-200';

  return (
    <div className="relative flex-1 w-full h-full bg-stone-950 overflow-hidden">
      <div
        ref={mountRef}
        onPointerMove={(e) => handlePointerMove(e.clientX, e.clientY)}
        onPointerDown={(e) => {
          handlePointerMove(e.clientX, e.clientY);
          requestFpsPointerLock();
          if (e.button === 1) {
            e.preventDefault();
            middleDragXRef.current = e.clientX;
            return;
          }
          if (e.button === 2) {
            onSwitchMode(fireMode === 'PULSE' ? 'BEAM' : 'PULSE');
            return;
          }
          if (e.button === 0) {
            pointerRef.current.down = true;
          }
        }}
        onPointerUp={(e) => {
          if (e.button === 1) {
            middleDragXRef.current = null;
          }
          if (e.button === 0) {
            pointerRef.current.down = false;
            lasgunAudio.stopBeam();
          }
        }}
        onPointerLeave={() => {
          lastClientRef.current = null;
          middleDragXRef.current = null;
          pointerRef.current.down = false;
          lasgunAudio.stopBeam();
        }}
        onContextMenu={(e) => e.preventDefault()}
        className={`w-full h-full touch-none ${
          gameState === 'PLAYING' ? 'cursor-none' : 'cursor-default'
        }`}
      />

      {/* First-Person Auspex Crosshair & Hitmarker */}
      {showFpsCrosshair && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="relative w-7 h-7 flex items-center justify-center">
            <div
              className={`w-1.5 h-1.5 rounded-full ${
                targetLocked
                  ? 'bg-red-500'
                  : fireMode === 'BEAM'
                    ? 'bg-amber-400'
                    : 'bg-red-400'
              }`}
            />
            <span className={`absolute top-0 left-1/2 -translate-x-1/2 w-0.5 h-1.5 ${crosshairBg}`} />
            <span className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-0.5 h-1.5 ${crosshairBg}`} />
            <span className={`absolute left-0 top-1/2 -translate-y-1/2 h-0.5 w-1.5 ${crosshairBg}`} />
            <span className={`absolute right-0 top-1/2 -translate-y-1/2 h-0.5 w-1.5 ${crosshairBg}`} />

            {hitMarkerActive && (
              <svg
                viewBox="0 0 24 24"
                className="absolute inset-0 w-7 h-7 text-amber-200"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <line x1="4" y1="4" x2="8.5" y2="8.5" />
                <line x1="20" y1="4" x2="15.5" y2="8.5" />
                <line x1="4" y1="20" x2="8.5" y2="15.5" />
                <line x1="20" y1="20" x2="15.5" y2="15.5" />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Subtle damage vignette */}
      {damageFlash && (
        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            boxShadow: 'inset 0 0 90px rgba(220, 38, 38, 0.58)',
          }}
        />
      )}

      {/* Non-intrusive pointer lock prompt when in 1st person */}
      {showFpsCrosshair && !pointerLocked && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-10 px-3.5 py-1.5 rounded bg-stone-900/95 border border-amber-800/50 text-stone-300 font-mono text-[11px]">
          Click arena to lock mouse look · Arrows or mouse to turn · V switch view
        </div>
      )}

      {gameState === 'PLAYING' && wavePrep.pending && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-3 px-4 py-2 rounded bg-stone-900/95 border border-amber-700/55 text-stone-100 shadow-xl"
        >
          <span className="font-mono text-xs text-amber-100/90 whitespace-nowrap">
            {wavePrep.insideArena
              ? `ARENA · WAVE ${String(wavePrep.wave).padStart(2, '0')} READY`
              : 'APPROACH COURTYARD · Walk through the gate ahead to enter'}
          </span>
          {wavePrep.insideArena && (
            <button
              type="button"
              onClick={onStartWave}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-stone-950 font-display font-bold text-xs tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Start Wave {String(wavePrep.wave).padStart(2, '0')}</span>
              <span className="font-mono text-[10px] opacity-75 ml-0.5">[Enter]</span>
            </button>
          )}
        </div>
      )}

      {gameState === 'PLAYING' && !wavePrep.insideArena && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-10 px-3.5 py-1.5 rounded bg-stone-900/90 border border-amber-800/45 text-stone-300 font-mono text-[11px] whitespace-nowrap">
          WASD move · ← → / Z C spin camera 360° · Mouse aim · Click fire · V switch view
        </div>
      )}

      {waveBanner.visible && !wavePrep.pending && (
        <div className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 z-10 px-5 py-2 rounded bg-stone-900/95 border border-amber-700/55 text-amber-100 font-display text-xs font-bold tracking-widest shadow-lg">
          WAVE {String(waveBanner.wave).padStart(2, '0')} ACTIVE
        </div>
      )}
    </div>
  );
}
