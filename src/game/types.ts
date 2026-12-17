export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type FireMode = 'PULSE' | 'BEAM';

export type Difficulty = 'STANDARD' | 'VETERAN' | 'OVERDRIVE';

export type CameraView = 'FIRST_PERSON' | 'TILT' | 'OVERHEAD';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Pillar {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  pitch: number;
  hp: number;
  maxHp: number;
  heat: number; // 0 to 100
  overheated: boolean;
  overdriveTimer: number; // seconds remaining
  dashCooldown: number; // seconds remaining
  dashTimer: number; // active dash duration
  dashDir: Vec2;
  invulnTimer: number;
  fireCooldown: number;
}

export interface LaserBolt {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  isEnemy: boolean;
  color: string;
}

export type EnemyKind = 'SKIRMISHER' | 'SENTINEL' | 'CHARGER';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  angle: number;
  fireTimer: number;
  telegraphTimer: number;
  hitFlash: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface Pickup {
  id: number;
  kind: 'COOLANT' | 'SHIELD';
  x: number;
  y: number;
  life: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  heat: number;
  overheated: boolean;
  overdriveTimer: number;
  dashReadyPct: number;
  score: number;
  highScore: number;
  wave: number;
  combo: number;
  enemiesRemaining: number;
  fireMode: FireMode;
  shotsFired: number;
  shotsHit: number;
  kills: number;
  waveBannerTimer: number;
  wavePending: boolean;
  insideArena: boolean;
}
