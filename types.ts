export interface Point {
  x: number;
  y: number;
}

export interface Entity {
  id: string;
  x: number; // Grid X
  y: number; // Grid Y
  pixelX: number; // Smooth animation X
  pixelY: number; // Smooth animation Y
}

export type EnemyType = 'NORMAL' | 'DOG' | 'BOSS';

export interface Zombie extends Entity {
  hp: number;
  maxHp: number;
  level: number;
  speed: number;
  pathIndex: number; // Current index in the path array
  frozen: number; // Frames frozen/slowed
  enemyType: EnemyType;
}

export type MachineType = 'BLADE' | 'GUN' | 'CANNON' | 'LASER';

export interface Machine extends Entity {
  level: number;
  type: MachineType;
  // Blade specifics
  bladeCount?: number;
  rotationSpeed?: number;
  angle: number; 
  // Gun/Cannon specifics
  fireRate?: number; // Frames between shots
  cooldown: number; // Current cooldown
  range: number;
  damage: number;
}

export interface Projectile {
  id: string;
  x: number;
  y: number;
  targetId: string; // Homing or just for initial vector
  vx: number;
  vy: number;
  damage: number;
  speed: number;
  type: 'BULLET' | 'SHELL';
  life: number;
  isSplash: boolean;
}

export interface Toolbox extends Entity {
  hp: number;
  maxHp: number;
  level: number;
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

export enum GameState {
  MENU,
  PLAYING,
  PAUSED,
  GAMEOVER
}