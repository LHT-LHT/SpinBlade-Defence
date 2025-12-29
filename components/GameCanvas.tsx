import React, { useRef, useEffect, useState } from 'react';
import { 
  TILE_SIZE, GRID_COLS, GRID_ROWS, COLORS, PATH_COORDINATES, 
  isPathTile, MACHINE_STATS, INITIAL_GOLD, BASE_MACHINE_COST 
} from '../constants';
import { 
  Zombie, Machine, Toolbox, Point, GameState, Particle, FloatingText 
} from '../types';
import { Hammer, Coins, Play, RotateCcw, X, Swords, FastForward, Pause } from 'lucide-react';

export const GameCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Game State
  const gameStateRef = useRef<GameState>(GameState.MENU);
  const zombiesRef = useRef<Zombie[]>([]);
  const machinesRef = useRef<Machine[]>([]);
  const toolboxesRef = useRef<Toolbox[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  
  const frameRef = useRef<number>(0);
  const goldRef = useRef<number>(INITIAL_GOLD);
  const waveRef = useRef<number>(1);
  const spawnTimerRef = useRef<number>(0);
  
  // Interaction State
  const dragRef = useRef<{ machineId: string, currentX: number, currentY: number } | null>(null);
  const cursorRef = useRef<Point>({ x: 0, y: 0 });

  // UI State
  const [uiGold, setUiGold] = useState(INITIAL_GOLD);
  const [uiState, setUiState] = useState<GameState>(GameState.MENU);
  const [uiWave, setUiWave] = useState(1);
  const [cost, setCost] = useState(BASE_MACHINE_COST);
  const [isPlacing, setIsPlacing] = useState(false);
  const [speed, setSpeed] = useState(1);

  // Ref for speed to access inside animation loop closure
  const speedRef = useRef(1);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  // --- Helpers ---
  const spawnFloatingText = (x: number, y: number, text: string, color: string, size = 16) => {
    floatingTextsRef.current.push({
      id: Math.random().toString(36),
      x, y, text, life: 60, color, 
      // @ts-ignore
      size 
    });
  };

  const spawnParticles = (x: number, y: number, color: string, count: number, speed = 4) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = Math.random() * speed;
      particlesRef.current.push({
        id: Math.random().toString(36),
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: 20 + Math.random() * 20,
        maxLife: 40,
        color,
        size: 2 + Math.random() * 4
      });
    }
  };

  const addGold = (amount: number) => {
    goldRef.current += amount;
    setUiGold(goldRef.current);
  };

  const createMachine = (gx: number, gy: number, level: number = 1): Machine => {
    const stats = MACHINE_STATS[level as keyof typeof MACHINE_STATS] || MACHINE_STATS[1];
    return {
      id: Math.random().toString(36),
      x: gx, y: gy,
      pixelX: gx * TILE_SIZE + TILE_SIZE / 2,
      pixelY: gy * TILE_SIZE + TILE_SIZE / 2,
      level,
      bladeCount: stats.blades,
      rotationSpeed: stats.speed,
      range: stats.range,
      damage: stats.damage,
      angle: 0
    };
  };

  const isValidPlacement = (gx: number, gy: number): boolean => {
    if (gx < 0 || gx >= GRID_COLS || gy < 0 || gy >= GRID_ROWS) return false;
    if (isPathTile(gx, gy)) return false;
    if (machinesRef.current.some(m => m.x === gx && m.y === gy)) return false;
    if (toolboxesRef.current.some(t => t.x === gx && t.y === gy)) return false;
    return true;
  };

  const togglePause = () => {
    if (gameStateRef.current === GameState.PLAYING) {
      gameStateRef.current = GameState.PAUSED;
      setUiState(GameState.PAUSED);
    } else if (gameStateRef.current === GameState.PAUSED) {
      gameStateRef.current = GameState.PLAYING;
      setUiState(GameState.PLAYING);
    }
  };

  // --- Game Loop Logic ---

  const startGame = () => {
    gameStateRef.current = GameState.PLAYING;
    setUiState(GameState.PLAYING);
    zombiesRef.current = [];
    machinesRef.current = [];
    toolboxesRef.current = [];
    particlesRef.current = [];
    floatingTextsRef.current = [];
    goldRef.current = INITIAL_GOLD;
    setUiGold(INITIAL_GOLD);
    waveRef.current = 1;
    setUiWave(1);
    setCost(BASE_MACHINE_COST);
    spawnTimerRef.current = 0;
    setIsPlacing(false);
    setSpeed(1);
  };

  const spawnZombie = (isBoss = false) => {
    const startNode = PATH_COORDINATES[0];
    const wave = waveRef.current;
    
    // Scale HP
    let hp = 40 * Math.pow(1.15, wave) + (wave * 10);
    let speed = 1.0 + Math.min(2, wave * 0.05);

    if (isBoss) {
        hp *= 5; // Boss has 5x HP
        speed *= 0.6; // Boss is slower/heavier
    }
    
    zombiesRef.current.push({
      id: Math.random().toString(36),
      x: startNode.x,
      y: startNode.y,
      pixelX: startNode.x * TILE_SIZE + TILE_SIZE / 2,
      pixelY: startNode.y * TILE_SIZE + TILE_SIZE / 2,
      hp,
      maxHp: hp,
      level: wave,
      speed: speed,
      pathIndex: 0,
      frozen: 0,
      isBoss
    });
  };

  const spawnToolbox = () => {
    let attempts = 0;
    while (attempts < 50) {
      const tx = Math.floor(Math.random() * GRID_COLS);
      const ty = Math.floor(Math.random() * GRID_ROWS);

      if (!isPathTile(tx, ty)) { 
        const occupied = machinesRef.current.some(m => m.x === tx && m.y === ty) ||
                         toolboxesRef.current.some(t => t.x === tx && t.y === ty);
        if (!occupied) {
          const hp = 200 + (waveRef.current * 100);
          toolboxesRef.current.push({
            id: Math.random().toString(36),
            x: tx, y: ty,
            pixelX: tx * TILE_SIZE + TILE_SIZE / 2,
            pixelY: ty * TILE_SIZE + TILE_SIZE / 2,
            hp, maxHp: hp,
            level: Math.min(8, Math.floor(waveRef.current / 4) + 1)
          });
          break;
        }
      }
      attempts++;
    }
  };

  const update = () => {
    if (gameStateRef.current !== GameState.PLAYING) return;

    frameRef.current++;

    // Spawning: Waves are continuous but get faster
    const spawnRate = Math.max(20, 120 - waveRef.current * 3);
    
    if (frameRef.current % spawnRate === 0) {
      // 10 regulars then 1 boss = 11 units per wave
      if (spawnTimerRef.current < 10) {
          spawnZombie(false);
          spawnTimerRef.current++;
      } else if (spawnTimerRef.current === 10) {
          // Boss Spawn
          spawnZombie(true);
          spawnFloatingText(GRID_COLS * TILE_SIZE / 2, GRID_ROWS * TILE_SIZE / 2, `BOSS!`, '#ef4444', 50);
          spawnTimerRef.current++;
      } else {
         // Wait for all zombies to clear before starting next wave?
         // Or just auto next wave. Let's do auto next wave for endless feel but reset counter
         waveRef.current++;
         setUiWave(waveRef.current);
         spawnTimerRef.current = 0;
         spawnFloatingText(GRID_COLS * TILE_SIZE / 2, GRID_ROWS * TILE_SIZE / 2, `WAVE ${waveRef.current}`, '#fbbf24', 40);
      }
    }

    // Toolbox Spawning
    if (frameRef.current % 400 === 0 && toolboxesRef.current.length < 4) {
      spawnToolbox();
    }

    // Update Zombies
    for (let i = zombiesRef.current.length - 1; i >= 0; i--) {
      const z = zombiesRef.current[i];
      const targetIndex = z.pathIndex + 1;
      if (targetIndex >= PATH_COORDINATES.length) {
        gameStateRef.current = GameState.GAMEOVER;
        setUiState(GameState.GAMEOVER);
        return; 
      }

      const target = PATH_COORDINATES[targetIndex];
      const targetPixelX = target.x * TILE_SIZE + TILE_SIZE / 2;
      const targetPixelY = target.y * TILE_SIZE + TILE_SIZE / 2;

      const dx = targetPixelX - z.pixelX;
      const dy = targetPixelY - z.pixelY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < z.speed) {
        z.pathIndex++;
        z.pixelX = targetPixelX;
        z.pixelY = targetPixelY;
      } else {
        z.pixelX += (dx / dist) * z.speed;
        z.pixelY += (dy / dist) * z.speed;
      }
      
      z.x = Math.floor(z.pixelX / TILE_SIZE);
      z.y = Math.floor(z.pixelY / TILE_SIZE);
    }

    // Update Machines & Collision
    machinesRef.current.forEach(m => {
      
      m.angle += m.rotationSpeed;
      const angleStep = (Math.PI * 2) / m.bladeCount;
      
      for (let b = 0; b < m.bladeCount; b++) {
        const bladeAngle = m.angle + (b * angleStep);
        // Check collision along the blade
        const pointsToCheck = 4; // More precision
        
        for (let p = 1; p <= pointsToCheck; p++) {
           const r = (m.range / pointsToCheck) * p;
           const bx = m.pixelX + Math.cos(bladeAngle) * r;
           const by = m.pixelY + Math.sin(bladeAngle) * r;

           // Hit Zombies
           zombiesRef.current.forEach(z => {
             const zDist = Math.sqrt((z.pixelX - bx) ** 2 + (z.pixelY - by) ** 2);
             // Hitbox size depending on boss
             const hitBox = z.isBoss ? 45 : 25;

             if (zDist < hitBox && frameRef.current % 6 === 0) { // Tick damage
               z.hp -= m.damage;
               spawnParticles(bx, by, '#ef4444', 1, 2);
             }
           });

           // Hit Toolboxes
           toolboxesRef.current.forEach(tb => {
             const tDist = Math.sqrt((tb.pixelX - bx) ** 2 + (tb.pixelY - by) ** 2);
             if (tDist < 30 && frameRef.current % 8 === 0) {
               tb.hp -= m.damage;
               spawnParticles(bx, by, '#fcd34d', 1, 3);
             }
           });
        }
      }
    });

    // Cleanup Dead Zombies
    for (let i = zombiesRef.current.length - 1; i >= 0; i--) {
      const z = zombiesRef.current[i];
      if (z.hp <= 0) {
        // Gold reward
        let reward = Math.floor(10 + (z.level * 2));
        if (z.isBoss) reward *= 5;

        addGold(reward);
        
        const txtColor = z.isBoss ? '#ef4444' : '#fbbf24';
        const txtSize = z.isBoss ? 24 : 16;
        
        spawnFloatingText(z.pixelX, z.pixelY - 20, `+${reward}G`, txtColor, txtSize);
        spawnParticles(z.pixelX, z.pixelY, '#881337', z.isBoss ? 25 : 10);
        
        zombiesRef.current.splice(i, 1);
      }
    }

    // Cleanup/Open Toolboxes
    for (let i = toolboxesRef.current.length - 1; i >= 0; i--) {
      if (toolboxesRef.current[i].hp <= 0) {
        const tb = toolboxesRef.current[i];
        // Ensure valid level
        const level = Math.max(1, Math.min(8, tb.level)); 
        const newMachine = createMachine(tb.x, tb.y, level);
        machinesRef.current.push(newMachine);
        
        spawnFloatingText(tb.pixelX, tb.pixelY - 20, `Lv.${level} GET!`, '#34d399', 24);
        spawnParticles(tb.pixelX, tb.pixelY, '#ffffff', 20);
        toolboxesRef.current.splice(i, 1);
      }
    }

    // Update Particles
    for (let i = particlesRef.current.length - 1; i >= 0; i--) {
      const p = particlesRef.current[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.9; // Friction
      p.vy *= 0.9;
      p.life--;
      p.size *= 0.95;
      if (p.life <= 0) particlesRef.current.splice(i, 1);
    }

    // Update Text
    for (let i = floatingTextsRef.current.length - 1; i >= 0; i--) {
      const t = floatingTextsRef.current[i];
      t.y -= 0.8;
      t.life--;
      if (t.life <= 0) floatingTextsRef.current.splice(i, 1);
    }
  };

  // --- Drawing ---

  const draw = (ctx: CanvasRenderingContext2D) => {
    // 1. Background
    ctx.fillStyle = COLORS.UI_BG;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    // 2. Checkerboard Grass
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.GRASS_LIGHT : COLORS.GRASS_DARK;
        ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }

    // 3. Path
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 4;
    PATH_COORDINATES.forEach((p, idx) => {
      const px = p.x * TILE_SIZE;
      const py = p.y * TILE_SIZE;
      
      // Draw path base
      ctx.fillStyle = COLORS.PATH_BORDER;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      
      // Draw inner path
      ctx.fillStyle = COLORS.PATH;
      ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      
      // Decorative stones
      ctx.fillStyle = '#f59e0b';
      ctx.globalAlpha = 0.3;
      if (idx % 2 === 0) ctx.fillRect(px + 10, py + 10, 15, 10);
      else ctx.fillRect(px + 30, py + 35, 10, 15);
      ctx.globalAlpha = 1.0;
    });
    ctx.shadowBlur = 0;

    // Start/End Zones
    if (PATH_COORDINATES.length > 0) {
      const start = PATH_COORDINATES[0];
      const end = PATH_COORDINATES[PATH_COORDINATES.length - 1];
      
      // Start Gate
      ctx.fillStyle = 'rgba(239, 68, 68, 0.4)';
      ctx.fillRect(start.x * TILE_SIZE, start.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(start.x * TILE_SIZE + 4, start.y * TILE_SIZE + 4, TILE_SIZE - 8, TILE_SIZE - 8);

      // End Gate
      ctx.fillStyle = 'rgba(34, 197, 94, 0.4)';
      ctx.fillRect(end.x * TILE_SIZE, end.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = '#22c55e';
      ctx.strokeRect(end.x * TILE_SIZE + 4, end.y * TILE_SIZE + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    }

    // 4. Valid Placement Highlights
    if (isPlacing) {
      for (let y = 0; y < GRID_ROWS; y++) {
        for (let x = 0; x < GRID_COLS; x++) {
          if (isValidPlacement(x, y)) {
            ctx.fillStyle = 'rgba(34, 197, 94, 0.4)';
            ctx.fillRect(x * TILE_SIZE + 2, y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.strokeRect(x * TILE_SIZE + 4, y * TILE_SIZE + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          } else if (!isPathTile(x, y) && !toolboxesRef.current.some(t => t.x === x && t.y === y)) {
             // Show invalid spots lightly
             ctx.fillStyle = 'rgba(0, 0, 0, 0.2)'; 
             ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          }
        }
      }
    }

    // 5. Toolboxes
    toolboxesRef.current.forEach(tb => drawToolbox(ctx, tb));

    // 6. Zombies
    zombiesRef.current.forEach(z => drawZombie(ctx, z));
    
    // 7. Machines (Not dragging)
    machinesRef.current.forEach(m => {
      if (dragRef.current?.machineId === m.id) return;
      drawMachine(ctx, m, m.pixelX, m.pixelY);
    });

    // 8. Particles
    particlesRef.current.forEach(p => {
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      
      ctx.save();
      ctx.translate(p.x, p.y);
      // Draw star shape for anime feel
      ctx.beginPath();
      const spikes = 4;
      const outerRadius = p.size;
      const innerRadius = p.size / 2;
      for (let i = 0; i < spikes * 2; i++) {
         const r = i % 2 === 0 ? outerRadius : innerRadius;
         const a = (Math.PI * i) / spikes;
         ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.globalAlpha = 1;
    });

    // 9. Dragging Logic & Ghost
    if (dragRef.current) {
      const { machineId, currentX, currentY } = dragRef.current;
      const m = machinesRef.current.find(mach => mach.id === machineId);
      
      if (m) {
        // Draw the dragged machine at cursor
        drawMachine(ctx, m, currentX, currentY, true);

        // Calculate potential drop grid
        const tx = Math.floor(currentX / TILE_SIZE);
        const ty = Math.floor(currentY / TILE_SIZE);

        // Highlight drop target
        if (tx >= 0 && tx < GRID_COLS && ty >= 0 && ty < GRID_ROWS) {
          const targetMachine = machinesRef.current.find(tm => tm.x === tx && tm.y === ty && tm.id !== machineId);
          
          if (targetMachine) {
             // Is it a merge?
             if (targetMachine.level === m.level && targetMachine.level < 8) {
               ctx.strokeStyle = '#fbbf24'; // Gold for upgrade
               ctx.lineWidth = 4;
               ctx.strokeRect(tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
               ctx.fillStyle = 'rgba(251, 191, 36, 0.3)';
               ctx.fillRect(tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
               
               // Merge Text
               ctx.font = 'bold 14px sans-serif';
               ctx.fillStyle = 'white';
               ctx.textAlign = 'center';
               ctx.fillText("MERGE!", tx * TILE_SIZE + TILE_SIZE/2, ty * TILE_SIZE - 5);
             } else {
               // Swap
               ctx.strokeStyle = '#3b82f6'; // Blue for swap
               ctx.lineWidth = 3;
               ctx.strokeRect(tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
             }
          } else if (isPathTile(tx, ty) || toolboxesRef.current.some(t => t.x === tx && t.y === ty)) {
             // Invalid
             ctx.strokeStyle = '#ef4444';
             ctx.lineWidth = 3;
             ctx.strokeRect(tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          } else {
             // Valid move
             ctx.strokeStyle = '#ffffff';
             ctx.lineWidth = 2;
             ctx.strokeRect(tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          }
        }
      }
    }

    // 10. Placement Ghost
    if (isPlacing) {
      const cx = cursorRef.current.x;
      const cy = cursorRef.current.y;
      const gx = Math.floor(cx / TILE_SIZE);
      const gy = Math.floor(cy / TILE_SIZE);
      
      const ghostX = gx * TILE_SIZE + TILE_SIZE / 2;
      const ghostY = gy * TILE_SIZE + TILE_SIZE / 2;

      if (gx >= 0 && gx < GRID_COLS && gy >= 0 && gy < GRID_ROWS) {
        const valid = isValidPlacement(gx, gy);
        if (valid) {
             const dummyMachine = createMachine(0, 0, 1);
             dummyMachine.angle = frameRef.current * 0.1;
             drawMachine(ctx, dummyMachine, ghostX, ghostY, true);
        }
      }
    }

    // 11. Floating Text
    floatingTextsRef.current.forEach(t => {
      ctx.globalAlpha = Math.min(1, t.life / 20);
      
      // Outline
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'black';
      ctx.font = `bold ${// @ts-ignore
        t.size || 16}px sans-serif`;
      ctx.strokeText(t.text, t.x, t.y);

      // Fill
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.globalAlpha = 1;
    });
  };

  // --- Rendering Helpers ---

  const drawMachine = (ctx: CanvasRenderingContext2D, m: Machine, x: number, y: number, isDragging = false) => {
    ctx.save();
    ctx.translate(x, y);
    if (isDragging) {
      ctx.scale(1.1, 1.1); // Slightly bigger when dragging
      ctx.shadowColor = 'black';
      ctx.shadowBlur = 10;
    }

    const stats = MACHINE_STATS[m.level as keyof typeof MACHINE_STATS] || MACHINE_STATS[1];
    
    // Tech Base (Hexagon)
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i;
      ctx.lineTo(Math.cos(angle) * 15, Math.sin(angle) * 15);
    }
    ctx.closePath();
    ctx.fill();

    // Inner Glow
    ctx.fillStyle = stats.color;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI*2);
    ctx.fill();
    ctx.globalAlpha = 1.0;

    // Level Badge
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.level.toString(), 0, 0);

    // Blades
    ctx.rotate(m.angle);
    const angleStep = (Math.PI * 2) / m.bladeCount;
    
    for (let i = 0; i < m.bladeCount; i++) {
      ctx.save();
      ctx.rotate(i * angleStep);
      
      // Arm
      ctx.strokeStyle = '#4b5563';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(m.range * 0.7, 0);
      ctx.stroke();

      // Blade (Realistic Metallic Curved)
      ctx.translate(m.range * 0.8, 0);
      ctx.rotate(Math.PI / 2); // Perpendicular to arm
      
      // Gradient for realistic metal look
      const grad = ctx.createLinearGradient(-5, -15, 5, 15);
      grad.addColorStop(0, '#e2e8f0');
      grad.addColorStop(0.5, '#94a3b8');
      grad.addColorStop(1, '#64748b');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.bezierCurveTo(20, -5, 20, 10, 0, 15); // Sharp curve
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
      
      // Shiny Edge
      ctx.strokeStyle = stats.color;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Gleam line
      ctx.strokeStyle = 'white';
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(10, 0);
      ctx.stroke();
      ctx.globalAlpha = 1.0;

      ctx.restore();
    }
    
    // Range Circle (Faint)
    if (isDragging) {
      ctx.strokeStyle = stats.color;
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      ctx.arc(0, 0, m.range, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  };

  const drawZombie = (ctx: CanvasRenderingContext2D, z: Zombie) => {
    ctx.save();
    ctx.translate(z.pixelX, z.pixelY);
    
    // Scale for Boss
    if (z.isBoss) {
        ctx.scale(1.8, 1.8);
    }

    // Anime Chibi Style
    
    // Color variants based on level range
    let skinColor = '#86efac'; // Default Green
    let shirtColor = '#1e3a8a'; // Blue
    let eyeColor = 'white';

    if (z.isBoss) {
        skinColor = '#dc2626'; // Red skin
        shirtColor = '#1f2937'; // Black Armor
        eyeColor = '#fbbf24'; // Glowing eyes
    }
    else if (z.level >= 10) { skinColor = '#c084fc'; shirtColor = '#000'; eyeColor = 'red'; } // Boss
    else if (z.level >= 6) { skinColor = '#fca5a5'; shirtColor = '#7f1d1d'; } // Red Tank
    else if (z.level >= 3) { skinColor = '#93c5fd'; shirtColor = '#1e40af'; } // Blue Speed

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body (Small)
    ctx.fillStyle = shirtColor;
    ctx.fillRect(-8, 5, 16, 12);

    // Head (Big)
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(0, -5, 14, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(-5, -5, 4, 0, Math.PI * 2);
    ctx.arc(5, -5, 4, 0, Math.PI * 2);
    ctx.fill();
    
    // Pupils
    ctx.fillStyle = 'black';
    ctx.beginPath();
    ctx.arc(-5, -5, 1.5, 0, Math.PI * 2);
    ctx.arc(5, -5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Boss Crown?
    if (z.isBoss) {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(-10, -18);
        ctx.lineTo(-5, -25);
        ctx.lineTo(0, -18);
        ctx.lineTo(5, -25);
        ctx.lineTo(10, -18);
        ctx.lineTo(10, -14);
        ctx.lineTo(-10, -14);
        ctx.closePath();
        ctx.fill();
    }

    // Level indicator above head
    if (z.level > 1 && !z.isBoss) {
       ctx.fillStyle = 'white';
       ctx.strokeStyle = 'black';
       ctx.lineWidth = 2;
       ctx.font = 'bold 10px sans-serif';
       ctx.strokeText(`Lv.${z.level}`, -10, -22);
       ctx.fillText(`Lv.${z.level}`, -10, -22);
    }

    // HP Bar
    const hpPct = Math.max(0, z.hp / z.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-12, -20, 24, 4);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-12, -20, 24 * hpPct, 4);
    
    ctx.restore();
  };

  const drawToolbox = (ctx: CanvasRenderingContext2D, tb: Toolbox) => {
    ctx.save();
    ctx.translate(tb.pixelX, tb.pixelY);
    
    // Bounce animation
    const bounce = Math.sin(frameRef.current * 0.1) * 2;
    ctx.translate(0, bounce);

    const size = TILE_SIZE * 0.7;
    
    // Box
    ctx.fillStyle = '#d97706'; // Wood dark
    ctx.fillRect(-size/2, -size/2, size, size);
    
    // Metal Corners
    ctx.fillStyle = '#fcd34d'; // Gold
    const corner = 6;
    ctx.fillRect(-size/2, -size/2, corner, corner);
    ctx.fillRect(size/2 - corner, -size/2, corner, corner);
    ctx.fillRect(-size/2, size/2 - corner, corner, corner);
    ctx.fillRect(size/2 - corner, size/2 - corner, corner, corner);

    // Lock
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(0, -2, 2, 0, Math.PI * 2);
    ctx.fill();

    // HP Bar
    const hpPct = tb.hp / tb.maxHp;
    ctx.fillStyle = 'black';
    ctx.fillRect(-size/2, -size/2 - 8, size, 4);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-size/2, -size/2 - 8, size * hpPct, 4);

    ctx.restore();
  };

  // --- Interactions ---

  const handleMouseDown = (e: React.MouseEvent | React.TouchEvent) => {
    if (gameStateRef.current !== GameState.PLAYING) return;
    
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    
    const mouseX = clientX - rect.left;
    const mouseY = clientY - rect.top;

    const gx = Math.floor(mouseX / TILE_SIZE);
    const gy = Math.floor(mouseY / TILE_SIZE);

    if (isPlacing) {
      if (isValidPlacement(gx, gy)) {
        if (goldRef.current >= cost) {
          const m = createMachine(gx, gy, 1);
          machinesRef.current.push(m);
          addGold(-cost);
          setCost(prev => Math.floor(prev * 1.15));
          setIsPlacing(false);
          spawnFloatingText(m.pixelX, m.pixelY, "BUILT!", "#22c55e", 20);
          spawnParticles(m.pixelX, m.pixelY, '#22c55e', 10);
        } else {
           setIsPlacing(false);
        }
      }
      return;
    }

    // Drag Logic
    const machine = machinesRef.current.find(m => m.x === gx && m.y === gy);
    if (machine) {
      dragRef.current = {
        machineId: machine.id,
        currentX: mouseX,
        currentY: mouseY
      };
    }
  };

  const handleMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    
    const mouseX = clientX - rect.left;
    const mouseY = clientY - rect.top;

    cursorRef.current = { x: mouseX, y: mouseY };

    if (dragRef.current) {
      dragRef.current.currentX = mouseX;
      dragRef.current.currentY = mouseY;
    }
  };

  const handleMouseUp = () => {
    if (!dragRef.current) return;

    // Capture state before clearing
    const { machineId, currentX, currentY } = dragRef.current;
    dragRef.current = null;

    const tx = Math.floor(currentX / TILE_SIZE);
    const ty = Math.floor(currentY / TILE_SIZE);
    
    // Bounds check
    if (tx < 0 || tx >= GRID_COLS || ty < 0 || ty >= GRID_ROWS) return;

    const draggingMachineIndex = machinesRef.current.findIndex(m => m.id === machineId);
    if (draggingMachineIndex === -1) return;
    const draggingMachine = machinesRef.current[draggingMachineIndex];

    // Invalid drop locations (path or toolbox)
    if (isPathTile(tx, ty)) return;
    if (toolboxesRef.current.some(t => t.x === tx && t.y === ty)) return;

    // Check target tile
    const targetMachineIndex = machinesRef.current.findIndex(m => m.x === tx && m.y === ty && m.id !== machineId);

    if (targetMachineIndex !== -1) {
      const targetMachine = machinesRef.current[targetMachineIndex];
      
      // Merge Logic
      if (targetMachine.level === draggingMachine.level && targetMachine.level < 8) {
        // Remove dragging machine
        machinesRef.current.splice(draggingMachineIndex, 1);
        
        // Upgrade target
        targetMachine.level++;
        const newStats = MACHINE_STATS[targetMachine.level as keyof typeof MACHINE_STATS];
        targetMachine.bladeCount = newStats.blades;
        targetMachine.rotationSpeed = newStats.speed;
        targetMachine.range = newStats.range;
        targetMachine.damage = newStats.damage;
        
        spawnFloatingText(targetMachine.pixelX, targetMachine.pixelY, "LEVEL UP!", "#fbbf24", 24);
        spawnParticles(targetMachine.pixelX, targetMachine.pixelY, "#fbbf24", 20);
      } 
      // Swap Logic
      else {
        // Swap coordinates
        const oldX = draggingMachine.x;
        const oldY = draggingMachine.y;

        draggingMachine.x = targetMachine.x;
        draggingMachine.y = targetMachine.y;
        draggingMachine.pixelX = draggingMachine.x * TILE_SIZE + TILE_SIZE / 2;
        draggingMachine.pixelY = draggingMachine.y * TILE_SIZE + TILE_SIZE / 2;

        targetMachine.x = oldX;
        targetMachine.y = oldY;
        targetMachine.pixelX = targetMachine.x * TILE_SIZE + TILE_SIZE / 2;
        targetMachine.pixelY = targetMachine.y * TILE_SIZE + TILE_SIZE / 2;
      }
    } else {
      // Move to empty spot
      draggingMachine.x = tx;
      draggingMachine.y = ty;
      draggingMachine.pixelX = tx * TILE_SIZE + TILE_SIZE / 2;
      draggingMachine.pixelY = ty * TILE_SIZE + TILE_SIZE / 2;
    }
  };

  const togglePlacement = () => {
    if (isPlacing) {
      setIsPlacing(false);
    } else {
      if (goldRef.current >= cost) {
        setIsPlacing(true);
      }
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    const render = () => {
      // Speed multiplier loop
      const iterations = speedRef.current;
      for (let i = 0; i < iterations; i++) {
        update();
      }
      
      draw(ctx);
      animationFrameId = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(animationFrameId);
  }, [isPlacing]);

  return (
    <div className="relative flex flex-col items-center justify-center h-screen bg-gray-900 overflow-hidden font-mono select-none">
      {/* HUD */}
      <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start pointer-events-none z-10">
        <div className="flex flex-col gap-2">
           <div className="bg-gray-800/90 text-yellow-400 px-4 py-2 rounded-lg shadow-lg border border-yellow-500/30 flex items-center gap-2">
             <Coins size={20} />
             <span className="text-xl font-bold">{Math.floor(uiGold)}</span>
           </div>
           <div className="bg-gray-800/90 text-white px-4 py-2 rounded-lg shadow-lg border border-white/10">
             Wave: {uiWave}
           </div>
        </div>
      </div>

      {/* Game Canvas */}
      <div 
        ref={containerRef}
        className="relative rounded-xl overflow-hidden shadow-2xl border-4 border-gray-700 bg-gray-900"
        style={{ width: GRID_COLS * TILE_SIZE, height: GRID_ROWS * TILE_SIZE }}
      >
        <canvas
          ref={canvasRef}
          width={GRID_COLS * TILE_SIZE}
          height={GRID_ROWS * TILE_SIZE}
          className={`block ${isPlacing ? 'cursor-none' : 'cursor-crosshair'}`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={handleMouseDown}
          onTouchMove={handleMouseMove}
          onTouchEnd={handleMouseUp}
        />

        {uiState === GameState.MENU && (
          <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-white z-20 backdrop-blur-sm">
            <h1 className="text-5xl font-bold mb-4 text-yellow-500 tracking-tighter shadow-orange-500 drop-shadow-lg">SPINBLADE</h1>
            <h2 className="text-2xl mb-8 text-gray-300">Defense Protocol</h2>
            <button 
              onClick={startGame}
              className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold py-4 px-12 rounded-full flex items-center gap-2 transition-all transform hover:scale-105 pointer-events-auto shadow-xl"
            >
              <Play fill="currentColor" /> START MISSION
            </button>
          </div>
        )}

        {uiState === GameState.PAUSED && (
          <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center text-white z-20 backdrop-blur-sm">
            <h1 className="text-4xl font-bold mb-4 text-white drop-shadow-lg tracking-widest">PAUSED</h1>
            <button 
              onClick={togglePause}
              className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold py-3 px-8 rounded-full flex items-center gap-2 pointer-events-auto shadow-xl transition-transform transform hover:scale-105"
            >
              <Play fill="currentColor" size={20} /> RESUME
            </button>
          </div>
        )}

        {uiState === GameState.GAMEOVER && (
          <div className="absolute inset-0 bg-red-900/80 flex flex-col items-center justify-center text-white z-20 backdrop-blur-md">
            <h1 className="text-6xl font-black mb-4 text-white drop-shadow-xl">DEFEAT</h1>
            <p className="text-xl mb-8">You survived {uiWave} waves</p>
            <button 
              onClick={startGame}
              className="bg-white text-red-600 hover:bg-gray-200 font-bold py-3 px-8 rounded-full flex items-center gap-2 pointer-events-auto transform hover:scale-110 transition-transform"
            >
              <RotateCcw size={20} /> RETRY
            </button>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="mt-6 flex items-center gap-4 z-10 pointer-events-auto">
        <button
          onClick={togglePlacement}
          disabled={uiGold < cost && !isPlacing || uiState !== GameState.PLAYING}
          className={`
            relative px-8 py-4 rounded-xl font-bold text-lg flex flex-col items-center shadow-lg transition-all min-w-[200px] border-b-4 active:border-b-0 active:translate-y-1
            ${isPlacing 
              ? 'bg-red-600 hover:bg-red-500 border-red-800 text-white' 
              : (uiGold >= cost && uiState === GameState.PLAYING 
                  ? 'bg-blue-600 hover:bg-blue-500 border-blue-800 text-white' 
                  : 'bg-gray-700 border-gray-800 text-gray-500 cursor-not-allowed')
            }
          `}
        > 
          <div className="flex items-center gap-2">
            {isPlacing ? <X size={24} /> : <Hammer size={24} />}
            <span>{isPlacing ? "CANCEL" : "BUY BLADE"}</span>
          </div>
          {!isPlacing && <span className="text-sm opacity-80 mt-1">{cost} Gold</span>}
        </button>

        <button
          onClick={() => setSpeed(prev => prev === 1 ? 2 : 1)}
          disabled={uiState !== GameState.PLAYING}
          className={`
            px-6 py-4 rounded-xl font-bold text-lg flex flex-col items-center shadow-lg transition-all border-b-4 active:border-b-0 active:translate-y-1 min-w-[100px]
            ${speed === 2 
              ? 'bg-yellow-500 border-yellow-700 text-black hover:bg-yellow-400' 
              : 'bg-gray-700 border-gray-800 text-gray-300 hover:bg-gray-600'
            }
          `}
        >
           <div className="flex items-center gap-2">
             <FastForward size={24} />
             <span>{speed}x</span>
           </div>
           <span className="text-xs mt-1">SPEED</span>
        </button>

        <button
          onClick={togglePause}
          disabled={uiState === GameState.MENU || uiState === GameState.GAMEOVER}
          className={`
            px-6 py-4 rounded-xl font-bold text-lg flex flex-col items-center shadow-lg transition-all border-b-4 active:border-b-0 active:translate-y-1 min-w-[100px]
            ${uiState === GameState.PAUSED
              ? 'bg-yellow-500 border-yellow-700 text-black hover:bg-yellow-400' 
              : 'bg-gray-700 border-gray-800 text-gray-300 hover:bg-gray-600'
            }
          `}
        >
           <div className="flex items-center gap-2">
             {uiState === GameState.PAUSED ? <Play size={24} /> : <Pause size={24} />}
             <span>{uiState === GameState.PAUSED ? "RESUME" : "PAUSE"}</span>
           </div>
           <span className="text-xs mt-1">TIME</span>
        </button>

        <div className="text-gray-400 text-xs max-w-xs ml-4 hidden md:block">
          <p className="flex items-center gap-1"><Swords size={12}/> Drag onto same level to MERGE</p>
          <p className="flex items-center gap-1 mt-1"><Coins size={12}/> Kill zombies & break boxes for GOLD</p>
        </div>
      </div>
    </div>
  );
};