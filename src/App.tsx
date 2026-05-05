/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback, ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, RefreshCcw, Play, Pause, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Apple, Zap } from 'lucide-react';

// --- Constants ---
const GRID_SIZE = 20;
const INITIAL_SNAKE = [
  { x: 10, y: 10 },
  { x: 10, y: 11 },
  { x: 10, y: 12 },
];
const INITIAL_DIRECTION = { x: 0, y: -1 };
const BASE_SPEED = 150;
const SPEED_INCREMENT = 2;

type Point = { x: number; y: number };
type GameStatus = 'idle' | 'playing' | 'paused' | 'gameover';

export default function App() {
  // Game State
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [food, setFood] = useState<Point>({ x: 5, y: 5 });
  const [direction, setDirection] = useState<Point>(INITIAL_DIRECTION);
  const [status, setStatus] = useState<GameStatus>('idle');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [speed, setSpeed] = useState(BASE_SPEED);

  // Refs for logic (avoiding closure issues in intervals)
  const directionRef = useRef<Point>(INITIAL_DIRECTION);
  const snakeRef = useRef<Point[]>(INITIAL_SNAKE);
  const gameLoopRef = useRef<number | null>(null);
  const lastUpdateTimeRef = useRef<number>(0);

  // Load High Score
  useEffect(() => {
    const saved = localStorage.getItem('snake-highscore');
    if (saved) setHighScore(parseInt(saved, 10));
  }, []);

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('snake-highscore', score.toString());
    }
  }, [score, highScore]);

  // Random Food Generator
  const generateFood = useCallback((currentSnake: Point[]): Point => {
    if (currentSnake.length >= GRID_SIZE * GRID_SIZE) {
      return { x: -1, y: -1 }; // Full grid
    }
    let newFood;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      // Ensure food doesn't spawn on snake
      const onSnake = currentSnake.some(seg => seg.x === newFood!.x && seg.y === newFood!.y);
      if (!onSnake) break;
    }
    return newFood;
  }, []);

  // Game Logic Step
  const moveSnake = useCallback(() => {
    const head = { ...snakeRef.current[0] };
    const currentDir = directionRef.current;

    const newHead = {
      x: head.x + currentDir.x,
      y: head.y + currentDir.y,
    };

    // Collision Detection: Walls
    if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
      handleGameOver();
      return;
    }

    // Collision Detection: Self
    if (snakeRef.current.some(seg => seg.x === newHead.x && seg.y === newHead.y)) {
      handleGameOver();
      return;
    }

    const newSnake = [newHead, ...snakeRef.current];

    // Check Food
    if (newHead.x === food.x && newHead.y === food.y) {
      const newScore = score + 10;
      setScore(newScore);
      // Increase speed slightly every 50 points
      const newSpeed = Math.max(50, BASE_SPEED - Math.floor(newScore / 50) * SPEED_INCREMENT);
      setSpeed(newSpeed);
      setFood(generateFood(newSnake));
      // Don't pop tail if eating
    } else {
      newSnake.pop();
    }

    snakeRef.current = newSnake;
    setSnake(newSnake);
  }, [food, score, generateFood]);

  const handleGameOver = () => {
    setStatus('gameover');
    if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
  };

  const resetGame = () => {
    setSnake(INITIAL_SNAKE);
    snakeRef.current = INITIAL_SNAKE;
    setDirection(INITIAL_DIRECTION);
    directionRef.current = INITIAL_DIRECTION;
    setScore(0);
    setSpeed(BASE_SPEED);
    setFood(generateFood(INITIAL_SNAKE));
    setStatus('playing');
  };

  // Input Handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key;

      if (key === ' ') {
        e.preventDefault();
        setStatus(s => s === 'playing' ? 'paused' : s === 'paused' ? 'playing' : s);
        return;
      }

      if (status !== 'playing') return;

      let newDir = directionRef.current;

      if ((key === 'ArrowUp' || key === 'w') && directionRef.current.y === 0) newDir = { x: 0, y: -1 };
      else if ((key === 'ArrowDown' || key === 's') && directionRef.current.y === 0) newDir = { x: 0, y: 1 };
      else if ((key === 'ArrowLeft' || key === 'a') && directionRef.current.x === 0) newDir = { x: -1, y: 0 };
      else if ((key === 'ArrowRight' || key === 'd') && directionRef.current.x === 0) newDir = { x: 1, y: 0 };

      setDirection(newDir);
      directionRef.current = newDir;
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [status]);

  // Main Game Loop
  useEffect(() => {
    if (status !== 'playing') {
      lastUpdateTimeRef.current = 0;
    }

    const loop = (timestamp: number) => {
      if (status === 'playing') {
        if (!lastUpdateTimeRef.current) lastUpdateTimeRef.current = timestamp;
        const progress = timestamp - lastUpdateTimeRef.current;

        if (progress > speed) {
          moveSnake();
          lastUpdateTimeRef.current = timestamp;
        }
      }
      gameLoopRef.current = requestAnimationFrame(loop);
    };

    gameLoopRef.current = requestAnimationFrame(loop);
    return () => {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [status, speed, moveSnake]);

  // Visuals: Canvas Rendering (better for performance and look)
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width / GRID_SIZE;

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Grid (Subtle)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= GRID_SIZE; i++) {
        ctx.beginPath(); ctx.moveTo(i * size, 0); ctx.lineTo(i * size, canvas.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * size); ctx.lineTo(canvas.width, i * size); ctx.stroke();
    }

    // Draw Snake
    snake.forEach((seg, index) => {
      const isHead = index === 0;
      const alpha = isHead ? 1 : 0.6 + (0.4 * (1 - index / snake.length));
      
      ctx.fillStyle = isHead ? '#00ff66' : `rgba(0, 255, 102, ${alpha})`;
      ctx.shadowBlur = isHead ? 15 : 5;
      ctx.shadowColor = '#00ff66';
      
      // Draw rounded segment
      const r = isHead ? size / 2 : size / 3;
      ctx.beginPath();
      ctx.roundRect(seg.x * size + 1, seg.y * size + 1, size - 2, size - 2, r);
      ctx.fill();

      // Add "eyes" to head
      if (isHead) {
        ctx.fillStyle = '#0a0a0f';
        ctx.shadowBlur = 0;
        const eyeSize = 3;
        const offset = size / 4;
        
        // Dynamic eyes based on direction
        if (direction.x !== 0) {
            ctx.fillRect(seg.x * size + size/2 + (direction.x * offset), seg.y * size + offset, eyeSize, eyeSize);
            ctx.fillRect(seg.x * size + size/2 + (direction.x * offset), seg.y * size + size - offset - eyeSize, eyeSize, eyeSize);
        } else {
            ctx.fillRect(seg.x * size + offset, seg.y * size + size/2 + (direction.y * offset), eyeSize, eyeSize);
            ctx.fillRect(seg.x * size + size - offset - eyeSize, seg.y * size + size/2 + (direction.y * offset), eyeSize, eyeSize);
        }
      }
    });

    // Draw Food
    ctx.fillStyle = '#ff3e3e';
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#ff3e3e';
    ctx.beginPath();
    ctx.arc(food.x * size + size / 2, food.y * size + size / 2, size / 2 - 2, 0, Math.PI * 2);
    ctx.fill();

    // Reset shadow for next render
    ctx.shadowBlur = 0;
  }, [snake, food, direction]);

  return (
    <div className="min-h-screen font-sans bg-[#0a0a0f] flex flex-col items-center justify-center p-4 overflow-hidden select-none">
      
      {/* Background Decor */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-[#00ff6610] rounded-full blur-[100px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-[#ff3e3e10] rounded-full blur-[100px]" />
      </div>

      {/* Game Wrapper */}
      <div className="relative z-10 w-full max-w-[600px] flex flex-col gap-6">
        
        {/* HUD */}
        <div className="flex items-center justify-between glass-panel p-4 rounded-2xl">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-widest text-[#00ff66] font-bold">Score</span>
            <motion.span 
              key={score}
              initial={{ scale: 1.5, color: '#00ff66' }}
              animate={{ scale: 1, color: '#fff' }}
              className="text-4xl font-black font-mono leading-none"
            >
              {score.toString().padStart(4, '0')}
            </motion.span>
          </div>

          <div className="flex gap-4">
            <div className="flex flex-col items-end">
                <div className="flex items-center gap-1">
                    <Trophy size={12} className="text-[#ffb700]" />
                    <span className="text-[10px] uppercase tracking-widest text-white/50 font-bold">High Score</span>
                </div>
                <span className="text-xl font-bold font-mono">{highScore.toString().padStart(4, '0')}</span>
            </div>
          </div>
        </div>

        {/* Board Container */}
        <div className="relative aspect-square w-full neon-border rounded-lg bg-black overflow-hidden shadow-2xl">
          <canvas
            id="game-canvas"
            ref={canvasRef}
            width={800}
            height={800}
            className="w-full h-full"
          />

          {/* Overlays */}
          <AnimatePresence>
            {status === 'idle' && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center p-8 backdrop-blur-sm"
              >
                <div className="text-center mb-8">
                  <motion.h1 
                    initial={{ y: 20 }}
                    animate={{ y: 0 }}
                    className="text-6xl font-black uppercase italic tracking-tighter neon-text-green mb-2"
                  >
                    Neon Snake
                  </motion.h1>
                  <p className="text-white/60 text-sm max-w-[300px]">
                    Avoid the walls. Consume the energy orbs. Become the largest entity.
                  </p>
                </div>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setStatus('playing')}
                  className="group relative px-8 py-4 bg-[#00ff66] text-black font-black uppercase text-xl rounded-full flex items-center gap-3 overflow-hidden transition-all hover:shadow-[0_0_20px_#00ff66]"
                >
                  <Play size={24} fill="currentColor" />
                  Initialize
                </motion.button>
                <div className="mt-8 flex gap-4 text-white/40 text-[10px] uppercase tracking-widest">
                  <span className="flex items-center gap-1"><Zap size={10} /> Fast Movement</span>
                  <span className="flex items-center gap-1"><Apple size={10} /> Data Orbs</span>
                </div>
              </motion.div>
            )}

            {status === 'gameover' && (
              <motion.div 
                initial={{ opacity: 0, scale: 1.1 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center backdrop-blur-md"
              >
                <Apple size={64} className="text-[#ff3e3e] mb-4 neon-text-red animate-pulse" />
                <h2 className="text-5xl font-black uppercase tracking-tighter text-white mb-1">System Fail</h2>
                <p className="text-white/50 text-sm mb-8 uppercase tracking-[0.2em]">Connection Severed</p>
                
                <div className="flex flex-col items-center gap-2 mb-10">
                    <span className="text-white/30 text-[10px] uppercase tracking-widest">Efficiency</span>
                    <span className="text-4xl font-black font-mono">{score}</span>
                </div>

                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={resetGame}
                  className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center hover:bg-[#00ff66] transition-colors shadow-lg"
                >
                  <RefreshCcw size={32} />
                </motion.button>
              </motion.div>
            )}

            {status === 'paused' && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center backdrop-blur-sm"
              >
                <button 
                  onClick={() => setStatus('playing')}
                  className="text-white hover:text-[#00ff66] transition-colors"
                >
                  <Play size={80} fill="currentColor" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Controls & Mini Info */}
        <div className="flex flex-col gap-4">
          <div className="md:hidden grid grid-cols-3 gap-2 max-w-[200px] mx-auto opacity-70">
            <div />
            <ControlButton icon={<ChevronUp />} onClick={() => setDirection({ x: 0, y: -1 })} active={direction.y === -1} />
            <div />
            <ControlButton icon={<ChevronLeft />} onClick={() => setDirection({ x: -1, y: 0 })} active={direction.x === -1} />
            <ControlButton icon={<ChevronDown />} onClick={() => setDirection({ x: 0, y: 1 })} active={direction.y === 1} />
            <ControlButton icon={<ChevronRight />} onClick={() => setDirection({ x: 1, y: 0 })} active={direction.x === 1} />
          </div>

          <div className="flex items-center justify-between text-white/30 text-[9px] uppercase tracking-widest font-bold px-2">
            <div className="flex gap-4">
              <span>W A S D / Arrows to Move</span>
              <span>Space to Pause</span>
            </div>
            <span>V 1.0.4</span>
          </div>
        </div>

      </div>
    </div>
  );
}

function ControlButton({ icon, onClick, active }: { icon: ReactNode, onClick: () => void, active: boolean }) {
  return (
    <button 
      onClick={onClick}
      className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${
        active ? 'bg-[#00ff66] text-black shadow-[0_0_15px_#00ff66]' : 'bg-white/5 text-white'
      }`}
    >
      {icon}
    </button>
  );
}

