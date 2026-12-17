import { Difficulty, Enemy, EnemyKind, Pillar, Vec2 } from './types';

export const ARENA_WIDTH = 1200;
export const ARENA_HEIGHT = 720;

// South entrance gateway & outer approach courtyard
export const GATE_X_MIN = 500;
export const GATE_X_MAX = 700;
export const GATE_Y = 708;
export const COURTYARD_X_MIN = 440;
export const COURTYARD_X_MAX = 760;
export const COURTYARD_Y_MAX = 980;
export const PLAYER_SPAWN_X = ARENA_WIDTH / 2;
export const PLAYER_SPAWN_Y = 840;

const GATE_WALL_RECTS: Pillar[] = [
  // South battlement segments flanking the central gateway
  { x: 0, y: 704, w: GATE_X_MIN, h: 28 },
  { x: GATE_X_MAX, y: 704, w: ARENA_WIDTH - GATE_X_MAX, h: 28 },
  // Outer courtyard side retaining walls
  { x: 0, y: 704, w: COURTYARD_X_MIN, h: COURTYARD_Y_MAX - 704 + 20 },
  { x: COURTYARD_X_MAX, y: 704, w: ARENA_WIDTH - COURTYARD_X_MAX, h: COURTYARD_Y_MAX - 704 + 20 },
];

const GATE_BARRIER_RECT: Pillar = {
  x: GATE_X_MIN,
  y: 704,
  w: GATE_X_MAX - GATE_X_MIN,
  h: 28,
};

export function isInsideArena(x: number, y: number): boolean {
  return x >= 12 && x <= ARENA_WIDTH - 12 && y >= 12 && y < GATE_Y - 8;
}

export function getStaticObstacleRects(pillars: Pillar[], gateOpen: boolean): Pillar[] {
  return gateOpen
    ? [...pillars, ...GATE_WALL_RECTS]
    : [...pillars, ...GATE_WALL_RECTS, GATE_BARRIER_RECT];
}

export function createArenaPillars(): Pillar[] {
  return [
    // Symmetrical tactical cover monoliths leaving center lane open
    { x: 240, y: 150, w: 96, h: 96 },
    { x: 864, y: 150, w: 96, h: 96 },
    { x: 240, y: 474, w: 96, h: 96 },
    { x: 864, y: 474, w: 96, h: 96 },
    { x: 556, y: 120, w: 88, h: 52 },
    { x: 556, y: 548, w: 88, h: 52 },
  ];
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function resolveCircleArenaAndPillars(
  pos: Vec2,
  radius: number,
  pillars: Pillar[],
  gateOpen = false
): Vec2 {
  const maxY = COURTYARD_Y_MAX - radius - 12;
  let x = clamp(pos.x, radius + 12, ARENA_WIDTH - radius - 12);
  let y = clamp(pos.y, radius + 12, maxY);

  const obstacles = getStaticObstacleRects(pillars, gateOpen);

  for (let pass = 0; pass < 2; pass++) {
    for (const p of obstacles) {
      const closestX = clamp(x, p.x, p.x + p.w);
      const closestY = clamp(y, p.y, p.y + p.h);
      const dx = x - closestX;
      const dy = y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          x += (dx / dist) * push;
          y += (dy / dist) * push;
        } else {
          // Fallback if center is inside obstacle
          const leftPen = x - p.x;
          const rightPen = p.x + p.w - x;
          const topPen = y - p.y;
          const bottomPen = p.y + p.h - y;
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) x = p.x - radius;
          else if (minPen === rightPen) x = p.x + p.w + radius;
          else if (minPen === topPen) y = p.y - radius;
          else y = p.y + p.h + radius;
        }
      }
    }
    x = clamp(x, radius + 12, ARENA_WIDTH - radius - 12);
    y = clamp(y, radius + 12, maxY);
  }

  return { x, y };
}

export function pointInsidePillar(x: number, y: number, pillars: Pillar[], pad = 0): boolean {
  for (const p of pillars) {
    if (
      x >= p.x - pad &&
      x <= p.x + p.w + pad &&
      y >= p.y - pad &&
      y <= p.y + p.h + pad
    ) {
      return true;
    }
  }
  return false;
}

/** Raycast against an axis-aligned rectangle; returns distance t >= 0 or null */
export function rayIntersectRect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  rect: Pillar
): number | null {
  const invDx = dx !== 0 ? 1 / dx : 1e9;
  const invDy = dy !== 0 ? 1 / dy : 1e9;

  const t1 = (rect.x - ox) * invDx;
  const t2 = (rect.x + rect.w - ox) * invDx;
  const t3 = (rect.y - oy) * invDy;
  const t4 = (rect.y + rect.h - oy) * invDy;

  const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
  const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));

  if (tmax < 0 || tmin > tmax) return null;
  return tmin >= 0 ? tmin : tmax;
}

/** Raycast against a circle; returns distance t >= 0 or null */
export function rayIntersectCircle(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  cx: number,
  cy: number,
  r: number
): number | null {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  let disc = b * b - 4 * c;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const t1 = (-b - disc) / 2;
  const t2 = (-b + disc) / 2;
  if (t1 >= 0) return t1;
  if (t2 >= 0) return t2;
  return null;
}

export interface RaycastResult {
  endX: number;
  endY: number;
  distance: number;
  hitEnemyId: number | null;
  hitObstacle: boolean;
}

/**
 * Casts a laser ray from (ox, oy) in unit direction (dx, dy) up to maxDist,
 * stopping at the arena/courtyard boundary, any pillar, gate walls, or any enemy.
 */
export function castLaserRay(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  maxDist: number,
  pillars: Pillar[],
  enemies: Enemy[],
  gateOpen = true
): RaycastResult {
  let closestT = maxDist;
  let hitEnemyId: number | null = null;
  let hitObstacle = false;

  // Outer perimeter bounds (covers both main arena and outer staging courtyard)
  const outerRect: Pillar = {
    x: 12,
    y: 12,
    w: ARENA_WIDTH - 24,
    h: COURTYARD_Y_MAX - 24,
  };
  if (dx > 0) {
    const t = (outerRect.x + outerRect.w - ox) / dx;
    if (t >= 0 && t < closestT) {
      closestT = t;
      hitObstacle = true;
    }
  } else if (dx < 0) {
    const t = (outerRect.x - ox) / dx;
    if (t >= 0 && t < closestT) {
      closestT = t;
      hitObstacle = true;
    }
  }
  if (dy > 0) {
    const t = (outerRect.y + outerRect.h - oy) / dy;
    if (t >= 0 && t < closestT) {
      closestT = t;
      hitObstacle = true;
    }
  } else if (dy < 0) {
    const t = (outerRect.y - oy) / dy;
    if (t >= 0 && t < closestT) {
      closestT = t;
      hitObstacle = true;
    }
  }

  // Cover pillars & bastion gate walls
  const obstacles = getStaticObstacleRects(pillars, gateOpen);
  for (const obstacle of obstacles) {
    const t = rayIntersectRect(ox, oy, dx, dy, obstacle);
    if (t !== null && t >= 0 && t < closestT) {
      closestT = t;
      hitObstacle = true;
      hitEnemyId = null;
    }
  }

  // Enemies
  for (const enemy of enemies) {
    const t = rayIntersectCircle(ox, oy, dx, dy, enemy.x, enemy.y, enemy.radius + 2);
    if (t !== null && t >= 0 && t < closestT) {
      closestT = t;
      hitEnemyId = enemy.id;
      hitObstacle = false;
    }
  }

  return {
    endX: ox + dx * closestT,
    endY: oy + dy * closestT,
    distance: closestT,
    hitEnemyId,
    hitObstacle,
  };
}

export function spawnWaveEnemies(
  wave: number,
  difficulty: Difficulty,
  playerPos: Vec2,
  pillars: Pillar[],
  nextIdRef: { current: number }
): Enemy[] {
  const diffMult =
    difficulty === 'OVERDRIVE' ? 1.35 : difficulty === 'VETERAN' ? 1.15 : 1.0;
  const count = Math.round((4 + wave * 2.2) * (difficulty === 'OVERDRIVE' ? 1.2 : 1));
  const enemies: Enemy[] = [];

  for (let i = 0; i < count; i++) {
    let kind: EnemyKind = 'SKIRMISHER';
    if (wave >= 2 && i % 3 === 1) kind = 'SENTINEL';
    if (wave >= 3 && i % 4 === 2) kind = 'CHARGER';

    // Pick a spawn position along perimeter edges far from the player
    let sx = 60;
    let sy = 60;
    for (let attempt = 0; attempt < 25; attempt++) {
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0) {
        sx = 48 + Math.random() * (ARENA_WIDTH - 96);
        sy = 44;
      } else if (edge === 1) {
        sx = ARENA_WIDTH - 44;
        sy = 48 + Math.random() * (ARENA_HEIGHT - 96);
      } else if (edge === 2) {
        sx = 48 + Math.random() * (ARENA_WIDTH - 96);
        sy = ARENA_HEIGHT - 44;
      } else {
        sx = 44;
        sy = 48 + Math.random() * (ARENA_HEIGHT - 96);
      }

      const dist = Math.hypot(sx - playerPos.x, sy - playerPos.y);
      if (dist > 260 && !pointInsidePillar(sx, sy, pillars, 24)) {
        break;
      }
    }

    const baseHp =
      kind === 'CHARGER'
        ? 75
        : kind === 'SENTINEL'
          ? 55
          : 34;
    const hp = Math.round(baseHp * (1 + (wave - 1) * 0.12) * diffMult);

    enemies.push({
      id: nextIdRef.current++,
      kind,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      radius: kind === 'CHARGER' ? 19 : kind === 'SENTINEL' ? 17 : 14,
      hp,
      maxHp: hp,
      angle: Math.atan2(playerPos.y - sy, playerPos.x - sx),
      fireTimer: 1.2 + Math.random() * 1.6,
      telegraphTimer: 0,
      hitFlash: 0,
    });
  }

  return enemies;
}
