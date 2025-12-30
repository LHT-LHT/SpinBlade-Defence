import React, { useRef, useEffect, useState } from 'react';
import { 
  TILE_SIZE, GRID_COLS, GRID_ROWS, COLORS, PATH_COORDINATES, 
  isPathTile, MACHINE_STATS, INITIAL_GOLD, BASE_MACHINE_COST 
} from '../constants';
import { 
  Zombie, Machine, Toolbox, Point, GameState, Particle, FloatingText, EnemyType, Projectile 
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
  const projectilesRef = useRef<Projectile[]>([]);
  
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
      type: stats.type,
      bladeCount: stats.blades,
      rotationSpeed: stats.speed,
      range: stats.range,
      damage: stats.damage,
      angle: 0,
      fireRate: stats.fireRate,
      cooldown: 0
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
    projectilesRef.current = [];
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
    
    // Spawn Logic
    let type: EnemyType = 'NORMAL';
    if (isBoss) type = 'BOSS';
    else if (wave > 2 && Math.random() > 0.75) type = 'DOG';

    // Base Stats
    let hp = 40 * Math.pow(1.15, wave) + (wave * 10);
    let speed = 1.0 + Math.min(2, wave * 0.05);

    // Modifiers
    if (type === 'DOG') {
      hp *= 0.6; // Weaker
      speed *= 1.6; // Much faster
    } else if (type === 'BOSS') {
      hp *= 6;
      speed *= 0.55;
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
      enemyType: type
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
            level: Math.min(9, Math.floor(waveRef.current / 4) + 1)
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

    // Spawning
    const spawnRate = Math.max(20, 100 - waveRef.current * 2);
    
    if (frameRef.current % spawnRate === 0) {
      // 12 units per wave (11 normal/dog + 1 boss)
      if (spawnTimerRef.current < 12) {
          spawnZombie(false);
          spawnTimerRef.current++;
      } else if (spawnTimerRef.current === 12) {
          spawnZombie(true);
          spawnFloatingText(GRID_COLS * TILE_SIZE / 2, GRID_ROWS * TILE_SIZE / 2, `BOSS ALERT!`, '#ef4444', 50);
          spawnTimerRef.current++;
      } else if (zombiesRef.current.length === 0) {
         // Next Wave only when clear
         waveRef.current++;
         setUiWave(waveRef.current);
         spawnTimerRef.current = 0;
         spawnFloatingText(GRID_COLS * TILE_SIZE / 2, GRID_ROWS * TILE_SIZE / 2, `WAVE ${waveRef.current}`, '#fbbf24', 40);
      }
    }

    // Toolbox Spawning (Slower now - every 1200 frames approx 20s)
    if (frameRef.current % 1200 === 0 && toolboxesRef.current.length < 3) {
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

    // Update Machines
    machinesRef.current.forEach(m => {
      // 1. BLADE LOGIC
      if (m.type === 'BLADE' || m.type === 'LASER') {
        m.angle += m.rotationSpeed || 0.1;
        const angleStep = (Math.PI * 2) / (m.bladeCount || 2);
        
        for (let b = 0; b < (m.bladeCount || 2); b++) {
          const bladeAngle = m.angle + (b * angleStep);
          const pointsToCheck = 4;
          for (let p = 1; p <= pointsToCheck; p++) {
            const r = (m.range / pointsToCheck) * p;
            const bx = m.pixelX + Math.cos(bladeAngle) * r;
            const by = m.pixelY + Math.sin(bladeAngle) * r;

            zombiesRef.current.forEach(z => {
              const zDist = Math.sqrt((z.pixelX - bx) ** 2 + (z.pixelY - by) ** 2);
              const hitBox = z.enemyType === 'BOSS' ? 45 : 25;
              if (zDist < hitBox && frameRef.current % 6 === 0) {
                z.hp -= m.damage;
                spawnParticles(bx, by, '#ef4444', 1, 2);
              }
            });

            toolboxesRef.current.forEach(tb => {
              const tDist = Math.sqrt((tb.pixelX - bx) ** 2 + (tb.pixelY - by) ** 2);
              if (tDist < 30 && frameRef.current % 8 === 0) {
                tb.hp -= m.damage;
                spawnParticles(bx, by, '#fcd34d', 1, 3);
              }
            });
          }
        }
      } 
      // 2. GUN / CANNON LOGIC
      else if (m.type === 'GUN' || m.type === 'CANNON') {
        if (m.cooldown > 0) m.cooldown--;
        
        if (m.cooldown <= 0) {
          // Find target
          let closestDist = m.range;
          let target = null;
          
          for (const z of zombiesRef.current) {
            const d = Math.sqrt((z.pixelX - m.pixelX)**2 + (z.pixelY - m.pixelY)**2);
            if (d < closestDist) {
              closestDist = d;
              target = z;
            }
          }

          // Also check toolboxes if no zombie
          if (!target) {
            for (const tb of toolboxesRef.current) {
              const d = Math.sqrt((tb.pixelX - m.pixelX)**2 + (tb.pixelY - m.pixelY)**2);
              if (d < closestDist) {
                closestDist = d;
                target = tb;
              }
            }
          }

          if (target) {
            // Fire!
            const dx = target.pixelX - m.pixelX;
            const dy = target.pixelY - m.pixelY;
            const angle = Math.atan2(dy, dx);
            m.angle = angle; // Point turret

            const stats = MACHINE_STATS[m.level];
            const isCannon = m.type === 'CANNON';
            
            projectilesRef.current.push({
              id: Math.random().toString(),
              x: m.pixelX + Math.cos(angle) * 20,
              y: m.pixelY + Math.sin(angle) * 20,
              targetId: target.id,
              vx: Math.cos(angle) * (stats.projectileSpeed || 10),
              vy: Math.sin(angle) * (stats.projectileSpeed || 10),
              damage: m.damage,
              speed: stats.projectileSpeed || 10,
              type: isCannon ? 'SHELL' : 'BULLET',
              life: 60,
              isSplash: isCannon
            });

            m.cooldown = m.fireRate || 30;
          }
        }
      }
    });

    // Update Projectiles
    for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
      const p = projectilesRef.current[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life--;

      if (p.life <= 0) {
        projectilesRef.current.splice(i, 1);
        continue;
      }

      // Check Collision
      let hit = false;
      
      // Check Zombies
      for (const z of zombiesRef.current) {
        const dist = Math.sqrt((z.pixelX - p.x)**2 + (z.pixelY - p.y)**2);
        if (dist < 30) {
          hit = true;
          if (p.isSplash) {
            // AOE Damage
            spawnParticles(p.x, p.y, '#f59e0b', 15, 5); // Explosion
            zombiesRef.current.forEach(nearbyZ => {
               if (Math.sqrt((nearbyZ.pixelX - p.x)**2 + (nearbyZ.pixelY - p.y)**2) < 80) {
                 nearbyZ.hp -= p.damage;
               }
            });
          } else {
            // Single Target
            z.hp -= p.damage;
            spawnParticles(p.x, p.y, '#ef4444', 3, 2);
          }
          break;
        }
      }

      // Check Toolboxes
      if (!hit) {
         for (const tb of toolboxesRef.current) {
            const dist = Math.sqrt((tb.pixelX - p.x)**2 + (tb.pixelY - p.y)**2);
            if (dist < 30) {
              hit = true;
              tb.hp -= p.damage;
              spawnParticles(p.x, p.y, '#fcd34d', 3, 2);
              break;
            }
         }
      }

      if (hit) {
        projectilesRef.current.splice(i, 1);
      }
    }

    // Cleanup Dead Zombies
    for (let i = zombiesRef.current.length - 1; i >= 0; i--) {
      const z = zombiesRef.current[i];
      if (z.hp <= 0) {
        let reward = Math.floor(10 + (z.level * 2));
        if (z.enemyType === 'BOSS') reward *= 5;
        if (z.enemyType === 'DOG') reward = Math.floor(reward * 0.8);

        addGold(reward);
        
        const txtColor = z.enemyType === 'BOSS' ? '#ef4444' : '#fbbf24';
        spawnFloatingText(z.pixelX, z.pixelY - 20, `+${reward}G`, txtColor, 16);
        spawnParticles(z.pixelX, z.pixelY, '#881337', 15);
        
        zombiesRef.current.splice(i, 1);
      }
    }

    // Cleanup/Open Toolboxes
    for (let i = toolboxesRef.current.length - 1; i >= 0; i--) {
      if (toolboxesRef.current[i].hp <= 0) {
        const tb = toolboxesRef.current[i];
        const level = Math.max(1, Math.min(9, tb.level)); 
        const newMachine = createMachine(tb.x, tb.y, level);
        machinesRef.current.push(newMachine);
        
        spawnFloatingText(tb.pixelX, tb.pixelY - 20, `Lv.${level}!`, '#34d399', 24);
        spawnParticles(tb.pixelX, tb.pixelY, '#ffffff', 20);
        toolboxesRef.current.splice(i, 1);
      }
    }

    // Update Particles
    for (let i = particlesRef.current.length - 1; i >= 0; i--) {
      const p = particlesRef.current[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.9;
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

    // 2. Checkerboard Grass (Dark Tactical)
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.GRASS_LIGHT : COLORS.GRASS_DARK;
        ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }

    // 3. Path
    ctx.shadowColor = 'black';
    ctx.shadowBlur = 10;
    PATH_COORDINATES.forEach((p, idx) => {
      const px = p.x * TILE_SIZE;
      const py = p.y * TILE_SIZE;
      ctx.fillStyle = COLORS.PATH;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      // Road markings
      if (idx % 2 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.5;
        ctx.fillRect(px + TILE_SIZE/2 - 2, py + TILE_SIZE/2 - 10, 4, 20);
        ctx.globalAlpha = 1.0;
      }
    });
    ctx.shadowBlur = 0;

    // Start/End Zones
    if (PATH_COORDINATES.length > 0) {
      const start = PATH_COORDINATES[0];
      const end = PATH_COORDINATES[PATH_COORDINATES.length - 1];
      
      // Danger Stripes for Start
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(start.x * TILE_SIZE, start.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      
      // Checkers for End
      ctx.fillStyle = '#10b981';
      ctx.fillRect(end.x * TILE_SIZE, end.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }

    // 4. Highlights
    if (isPlacing) {
      for (let y = 0; y < GRID_ROWS; y++) {
        for (let x = 0; x < GRID_COLS; x++) {
          if (isValidPlacement(x, y)) {
            ctx.fillStyle = 'rgba(16, 185, 129, 0.3)';
            ctx.fillRect(x * TILE_SIZE + 2, y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          }
        }
      }
    }

    // 5. Toolboxes
    toolboxesRef.current.forEach(tb => drawToolbox(ctx, tb));

    // 6. Zombies
    zombiesRef.current.forEach(z => drawZombie(ctx, z));
    
    // 7. Machines
    machinesRef.current.forEach(m => {
      if (dragRef.current?.machineId === m.id) return;
      drawMachine(ctx, m, m.pixelX, m.pixelY);
    });

    // 8. Projectiles
    projectilesRef.current.forEach(p => {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.type === 'SHELL') {
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(-1, -1, 2, 0, Math.PI*2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-3, -3, 6, 6);
      }
      ctx.restore();
    });

    // 9. Particles
    particlesRef.current.forEach(p => {
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI*2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    // 10. Dragging
    if (dragRef.current) {
      const { machineId, currentX, currentY } = dragRef.current;
      const m = machinesRef.current.find(mach => mach.id === machineId);
      if (m) {
        drawMachine(ctx, m, currentX, currentY, true);
        // Grid Highlight Logic (Same as before)
        const tx = Math.floor(currentX / TILE_SIZE);
        const ty = Math.floor(currentY / TILE_SIZE);
        if (tx >= 0 && tx < GRID_COLS && ty >= 0 && ty < GRID_ROWS) {
             ctx.strokeStyle = '#ffffff';
             ctx.strokeRect(tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // 11. Placement Ghost (New Code)
    if (isPlacing) {
      const cx = cursorRef.current.x;
      const cy = cursorRef.current.y;
      
      // Draw Ghost Machine at cursor
      const ghostMachine: Machine = {
        id: 'ghost',
        x: -1, y: -1,
        pixelX: 0, pixelY: 0,
        level: 1,
        type: 'BLADE',
        bladeCount: 2,
        rotationSpeed: 0.1,
        angle: frameRef.current * 0.1,
        range: MACHINE_STATS[1].range,
        damage: 0,
        fireRate: 0,
        cooldown: 0
      };
      
      ctx.globalAlpha = 0.7;
      drawMachine(ctx, ghostMachine, cx, cy, true);
      ctx.globalAlpha = 1.0;

      // Draw Snap Highlight
      const gx = Math.floor(cx / TILE_SIZE);
      const gy = Math.floor(cy / TILE_SIZE);
      
      if (isValidPlacement(gx, gy)) {
         ctx.strokeStyle = '#22c55e';
         ctx.lineWidth = 3;
         ctx.strokeRect(gx * TILE_SIZE, gy * TILE_SIZE, TILE_SIZE, TILE_SIZE);
         ctx.fillStyle = 'rgba(34, 197, 94, 0.2)';
         ctx.fillRect(gx * TILE_SIZE, gy * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }

    // 12. Floating Text
    floatingTextsRef.current.forEach(t => {
      ctx.globalAlpha = Math.min(1, t.life / 20);
      ctx.fillStyle = 'black';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(t.text, t.x + 1, t.y + 1);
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
      ctx.scale(1.1, 1.1);
      ctx.shadowBlur = 15;
      ctx.shadowColor = 'black';
    }

    const stats = MACHINE_STATS[m.level as keyof typeof MACHINE_STATS] || MACHINE_STATS[1];
    
    // BASE (Standard across all)
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI*2);
    ctx.fill();
    
    // RIM COLOR (Level Indicator)
    ctx.strokeStyle = stats.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI*2);
    ctx.stroke();

    // TYPE SPECIFIC DRAWING
    if (m.type === 'BLADE' || m.type === 'LASER') {
        // Center Hub
        ctx.fillStyle = stats.color;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI*2);
        ctx.fill();

        // Blades
        ctx.rotate(m.angle);
        const angleStep = (Math.PI * 2) / (m.bladeCount || 2);
        
        for (let i = 0; i < (m.bladeCount || 2); i++) {
            ctx.save();
            ctx.rotate(i * angleStep);
            
            // Metallic Scythe Blade
            const grad = ctx.createLinearGradient(0, 0, m.range, 0);
            grad.addColorStop(0, '#4b5563');
            grad.addColorStop(0.5, '#e5e7eb');
            grad.addColorStop(1, stats.color);

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(10, -2);
            ctx.lineTo(m.range, -5);
            ctx.bezierCurveTo(m.range + 10, 10, m.range - 20, 15, 10, 5);
            ctx.fill();
            
            // Shine
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(15, 0);
            ctx.lineTo(m.range - 5, 0);
            ctx.stroke();

            ctx.restore();
        }
    } 
    else if (m.type === 'GUN') {
        // Turret Rotation
        ctx.rotate(m.angle);
        
        // Turret Head
        ctx.fillStyle = '#374151';
        ctx.fillRect(-10, -10, 20, 20);

        // Dual Barrels
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(10, -6, 20, 4);
        ctx.fillRect(10, 2, 20, 4);

        // Recoil effect
        if (m.cooldown > (m.fireRate || 30) - 5) {
             ctx.fillStyle = '#f59e0b';
             ctx.beginPath();
             ctx.arc(32, -4, 4, 0, Math.PI*2);
             ctx.arc(32, 4, 4, 0, Math.PI*2);
             ctx.fill();
        }

        // Top Plate
        ctx.fillStyle = stats.color;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI*2);
        ctx.fill();
    }
    else if (m.type === 'CANNON') {
        ctx.rotate(m.angle);
        
        // Heavy Barrel
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(0, -12, 35, 24);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, -12, 35, 24);

        // Body
        ctx.fillStyle = stats.color;
        ctx.fillRect(-15, -15, 30, 30);

        // Flash
        if (m.cooldown > (m.fireRate || 90) - 5) {
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(40, 0, 15, 0, Math.PI*2);
            ctx.fill();
        }
    }

    // Level Text
    if (!isDragging) {
        ctx.resetTransform(); // Reset to avoid rotating text
        ctx.translate(x, y);
        ctx.fillStyle = 'white';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${m.level}`, 0, 0);
    }
    
    // Range Ring (Drag only)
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
    
    // Flash white if damaged recently (simple effect)
    // Not implemented in state, but logic would go here.

    if (z.enemyType === 'DOG') {
        // --- DOG DRAWING ---
        const color = '#78350f'; // Dark Brown
        
        // Legs (moving)
        const legOffset = Math.sin(frameRef.current * 0.5) * 5;
        ctx.fillStyle = color;
        ctx.fillRect(-10 + legOffset, 5, 4, 8);
        ctx.fillRect(6 - legOffset, 5, 4, 8);
        
        // Body (Oval)
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 8, 0, 0, Math.PI*2);
        ctx.fill();

        // Head
        ctx.beginPath();
        ctx.arc(10, -4, 6, 0, Math.PI*2);
        ctx.fill();

        // Ear
        ctx.beginPath();
        ctx.moveTo(10, -10);
        ctx.lineTo(14, -14);
        ctx.lineTo(8, -8);
        ctx.fill();

        // Eye (Red)
        ctx.fillStyle = 'red';
        ctx.beginPath();
        ctx.arc(12, -5, 1.5, 0, Math.PI*2);
        ctx.fill();

    } else {
        // --- HUMANOID DRAWING (Normal & Boss) ---
        const isBoss = z.enemyType === 'BOSS';
        if (isBoss) ctx.scale(1.8, 1.8);

        const skinColor = isBoss ? '#dc2626' : '#86efac';
        const clothesColor = isBoss ? '#111827' : '#374151';

        // Arms (Reaching out)
        ctx.strokeStyle = skinColor;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(12, -5); // Right arm
        ctx.moveTo(-5, 0);
        ctx.lineTo(12, 5); // Left arm (perspective)
        ctx.stroke();

        // Body
        ctx.fillStyle = clothesColor;
        ctx.fillRect(-8, -10, 16, 20);

        // Head
        ctx.fillStyle = skinColor;
        ctx.beginPath();
        ctx.arc(0, -12, 9, 0, Math.PI*2);
        ctx.fill();

        // Eyes (Hollow)
        ctx.fillStyle = 'black';
        ctx.beginPath();
        ctx.arc(-3, -12, 2, 0, Math.PI*2);
        ctx.arc(3, -12, 2, 0, Math.PI*2);
        ctx.fill();

        // Mouth (Gaping)
        ctx.beginPath();
        ctx.ellipse(0, -8, 2, 3, 0, 0, Math.PI*2);
        ctx.fill();
        
        if (isBoss) {
            // Horns/Crown
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.moveTo(-5, -20);
            ctx.lineTo(-8, -28);
            ctx.lineTo(-2, -22);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(5, -20);
            ctx.lineTo(8, -28);
            ctx.lineTo(2, -22);
            ctx.fill();
        }
    }

    // Health Bar
    const hpPct = Math.max(0, z.hp / z.maxHp);
    const barWidth = z.enemyType === 'BOSS' ? 40 : 24;
    const yOffset = z.enemyType === 'DOG' ? -15 : -28;
    
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(-barWidth/2, yOffset, barWidth, 4);
    ctx.fillStyle = hpPct < 0.3 ? '#ef4444' : '#22c55e';
    ctx.fillRect(-barWidth/2, yOffset, barWidth * hpPct, 4);

    ctx.restore();
  };

  const drawToolbox = (ctx: CanvasRenderingContext2D, tb: Toolbox) => {
    ctx.save();
    ctx.translate(tb.pixelX, tb.pixelY);
    
    const bounce = Math.sin(frameRef.current * 0.05) * 4;
    ctx.translate(0, bounce);
    
    // Parachute (Visual flair)
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(0, -30);
    ctx.lineTo(10, -10);
    ctx.stroke();
    
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, -30, 15, Math.PI, 0);
    ctx.fill();

    // Box
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-12, -12, 24, 24);
    
    // Detail
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-12, -4, 24, 8); // Band
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI*2);
    ctx.fill();

    // HP
    const hpPct = tb.hp / tb.maxHp;
    ctx.fillStyle = 'black';
    ctx.fillRect(-12, -20, 24, 3);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-12, -20, 24 * hpPct, 3);

    ctx.restore();
  };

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

    const { machineId, currentX, currentY } = dragRef.current;
    dragRef.current = null;

    const tx = Math.floor(currentX / TILE_SIZE);
    const ty = Math.floor(currentY / TILE_SIZE);
    
    if (tx < 0 || tx >= GRID_COLS || ty < 0 || ty >= GRID_ROWS) return;

    const draggingMachineIndex = machinesRef.current.findIndex(m => m.id === machineId);
    if (draggingMachineIndex === -1) return;
    const draggingMachine = machinesRef.current[draggingMachineIndex];

    if (isPathTile(tx, ty)) return;
    if (toolboxesRef.current.some(t => t.x === tx && t.y === ty)) return;

    const targetMachineIndex = machinesRef.current.findIndex(m => m.x === tx && m.y === ty && m.id !== machineId);

    if (targetMachineIndex !== -1) {
      const targetMachine = machinesRef.current[targetMachineIndex];
      
      if (targetMachine.level === draggingMachine.level && targetMachine.level < 9) {
        machinesRef.current.splice(draggingMachineIndex, 1);
        
        targetMachine.level++;
        const newStats = MACHINE_STATS[targetMachine.level];
        // Apply stats
        targetMachine.type = newStats.type;
        targetMachine.bladeCount = newStats.blades;
        targetMachine.rotationSpeed = newStats.speed;
        targetMachine.range = newStats.range;
        targetMachine.damage = newStats.damage;
        targetMachine.fireRate = newStats.fireRate;
        targetMachine.cooldown = 0;
        
        spawnFloatingText(targetMachine.pixelX, targetMachine.pixelY, "UPGRADE!", "#fbbf24", 24);
        spawnParticles(targetMachine.pixelX, targetMachine.pixelY, "#fbbf24", 20);
      } 
      else {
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
            <span>{isPlacing ? "CANCEL" : "BUY UNIT"}</span>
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
          <p className="flex items-center gap-1"><Swords size={12}/> MERGE: Blades &rarr; Guns &rarr; Cannons</p>
          <p className="flex items-center gap-1 mt-1"><Coins size={12}/> Kill enemies & break boxes for GOLD</p>
        </div>
      </div>
    </div>
  );
};