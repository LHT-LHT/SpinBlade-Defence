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

export interface Zombie extends Entity {
  hp: number;
  maxHp: number;
  level: number;
  speed: number;
  pathIndex: number; // Current index in the path array
  frozen: number; // Frames frozen/slowed
  isBoss?: boolean; // New field for boss status
}

export interface Machine extends Entity {
  level: number;
  bladeCount: number;
  rotationSpeed: number;
  range: number; // Radius in pixels
  damage: number;
  angle: number; // Current rotation angle in radians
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