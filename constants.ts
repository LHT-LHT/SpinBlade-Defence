import { Point } from './types';

// Grid Configuration
export const TILE_SIZE = 60;
export const GRID_COLS = 9; // Odd number helps with centering path
export const GRID_ROWS = 12;

// Colors - Anime/Cartoon Style
export const COLORS = {
  GRASS_LIGHT: '#86efac', // Light Mint
  GRASS_DARK: '#4ade80',  // Vibrant Green
  PATH: '#fde047',        // Bright Yellow/Sand
  PATH_BORDER: '#b45309', // Brown outline
  UI_BG: '#1e1b4b',       // Dark Blue/Purple
  ACCENT: '#f472b6',      // Pink accent
};

// Game Balance
export const INITIAL_GOLD = 150;
export const BASE_MACHINE_COST = 50;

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

// Helper to check if a tile is on the path
export const isPathTile = (x: number, y: number): boolean => {
  return PATH_COORDINATES.some(p => p.x === x && p.y === y);
};

export const MACHINE_STATS = {
  1: { blades: 2, speed: 0.1, range: 70, damage: 10, color: '#94a3b8' }, // Slate
  2: { blades: 2, speed: 0.15, range: 80, damage: 25, color: '#3b82f6' }, // Blue
  3: { blades: 3, speed: 0.2, range: 90, damage: 50, color: '#10b981' }, // Emerald
  4: { blades: 3, speed: 0.25, range: 100, damage: 100, color: '#8b5cf6' }, // Violet
  5: { blades: 4, speed: 0.3, range: 110, damage: 200, color: '#ec4899' }, // Pink
  6: { blades: 4, speed: 0.35, range: 125, damage: 400, color: '#f59e0b' }, // Amber
  7: { blades: 5, speed: 0.4, range: 140, damage: 800, color: '#ef4444' }, // Red
  8: { blades: 6, speed: 0.5, range: 160, damage: 1500, color: '#ffffff' }, // White
};