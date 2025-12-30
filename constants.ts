import { Point, MachineType } from './types';

// Grid Configuration
export const TILE_SIZE = 60;
export const GRID_COLS = 9; // Odd number helps with centering path
export const GRID_ROWS = 12;

// Colors - Anime/Cartoon Style
export const COLORS = {
  GRASS_LIGHT: '#374151', // Darker tactical ground (Grey-ish)
  GRASS_DARK: '#1f2937',  // Darker checkboard
  PATH: '#4b5563',        // Concrete road
  PATH_BORDER: '#000000', // Black outline
  UI_BG: '#111827',       // Almost black
  ACCENT: '#fbbf24',      // Gold accent
};

// Game Balance
export const INITIAL_GOLD = 150;
export const BASE_MACHINE_COST = 60;

// Path Definition (Grid Coordinates)
export const PATH_COORDINATES: Point[] = [
  { x: 4, y: 0 }, { x: 4, y: 1 }, { x: 4, y: 2 },
  { x: 3, y: 2 }, { x: 2, y: 2 }, { x: 1, y: 2 }, { x: 1, y: 3 }, { x: 1, y: 4 },
  { x: 2, y: 4 }, { x: 3, y: 4 }, { x: 4, y: 4 }, { x: 5, y: 4 }, { x: 6, y: 4 }, { x: 7, y: 4 },
  { x: 7, y: 5 }, { x: 7, y: 6 },
  { x: 6, y: 6 }, { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 },
  { x: 2, y: 7 }, { x: 2, y: 8 },
  { x: 3, y: 8 }, { x: 4, y: 8 }, { x: 5, y: 8 },
  { x: 5, y: 9 }, { x: 5, y: 10 }, { x: 5, y: 11 }, { x: 5, y: 12 } // Exit
];

export const isPathTile = (x: number, y: number): boolean => {
  return PATH_COORDINATES.some(p => p.x === x && p.y === y);
};

interface MachineStat {
  type: MachineType;
  damage: number;
  range: number;
  color: string;
  // Blade
  blades?: number;
  speed?: number; // Rotation speed
  // Gun
  fireRate?: number; // Frames
  projectileSpeed?: number;
}

export const MACHINE_STATS: Record<number, MachineStat> = {
  // BLADES (Close Range, AOE)
  1: { type: 'BLADE', blades: 2, speed: 0.05, range: 70, damage: 12, color: '#94a3b8' }, // Rusty
  2: { type: 'BLADE', blades: 3, speed: 0.07, range: 75, damage: 25, color: '#60a5fa' }, // Steel
  3: { type: 'BLADE', blades: 4, speed: 0.09, range: 80, damage: 45, color: '#818cf8' }, // Titanium
  
  // GUNS (Medium Range, Single Target, Fast)
  4: { type: 'GUN', fireRate: 30, projectileSpeed: 10, range: 180, damage: 35, color: '#34d399' }, // Sentry
  5: { type: 'GUN', fireRate: 15, projectileSpeed: 12, range: 200, damage: 40, color: '#10b981' }, // Gatling
  6: { type: 'GUN', fireRate: 8, projectileSpeed: 15, range: 220, damage: 45, color: '#059669' }, // Minigun
  
  // CANNONS (Long Range, Splash, Slow)
  7: { type: 'CANNON', fireRate: 90, projectileSpeed: 8, range: 300, damage: 300, color: '#fbbf24' }, // Howitzer
  8: { type: 'CANNON', fireRate: 75, projectileSpeed: 9, range: 350, damage: 500, color: '#f59e0b' }, // Tank
  
  // LASER (Endgame)
  9: { type: 'LASER', blades: 2, speed: 0.3, range: 150, damage: 2000, color: '#ef4444' }, // Death Ray
};