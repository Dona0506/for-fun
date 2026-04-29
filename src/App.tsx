import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Trophy, RefreshCw, AudioLines, Gamepad2 } from 'lucide-react';

// --- Types & Constants ---
type Point = { x: number; y: number };
const GRID_SIZE = 20;
const INITIAL_SPEED = 120;
const SPEED_INCREMENT = 2; // Milliseconds decrease per food item

const TRACKS = [
  { id: 1, title: 'SYNTH.WAVE.01', artist: 'AI_GEN_A', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { id: 2, title: 'NEON.GRID.MID', artist: 'AI_GEN_B', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-13.mp3' },
  { id: 3, title: 'CYBER.PULSE', artist: 'AI_GEN_C', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-10.mp3' },
];

export default function App() {
  // --- Game State ---
  const [snake, setSnake] = useState<Point[]>([{ x: 10, y: 10 }]);
  const [food, setFood] = useState<Point>({ x: 15, y: 15 });
  const [dir, setDir] = useState<Point>({ x: 1, y: 0 });
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('neonSnakeHighScore');
    return saved ? parseInt(saved, 10) : 0;
  });

  // Keep latest mutable state in refs to prevent useEffect dependency knots for intervals/event listeners
  const dirRef = useRef(dir);
  const lastProcessedDirRef = useRef(dir);
  const foodRef = useRef(food);

  // Sync refs whenever state updates
  useEffect(() => { dirRef.current = dir; }, [dir]);
  useEffect(() => { foodRef.current = food; }, [food]);

  // --- Audio State ---
  const [currentTrackIdx, setCurrentTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // --- Game Actions ---
  const startGame = useCallback(() => {
    setSnake([{ x: 10, y: 10 }]);
    setDir({ x: 1, y: 0 });
    lastProcessedDirRef.current = { x: 1, y: 0 };
    setScore(0);
    setGameOver(false);
    setGameStarted(true);
    
    // Randomize food start pos
    setFood({ 
      x: Math.floor(Math.random() * GRID_SIZE), 
      y: Math.floor(Math.random() * GRID_SIZE) 
    });
  }, []);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Prevent scrolling for game keys
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d", " "].includes(e.key)) {
      e.preventDefault();
    }

    if (e.key === " ") {
      if (!gameStarted || gameOver) {
        startGame();
        return;
      }
    }

    const currentD = lastProcessedDirRef.current;
    
    switch (e.key.toLowerCase()) {
      case 'arrowup':
      case 'w':
        if (currentD.y !== 1) setDir({ x: 0, y: -1 });
        break;
      case 'arrowdown':
      case 's':
        if (currentD.y !== -1) setDir({ x: 0, y: 1 });
        break;
      case 'arrowleft':
      case 'a':
        if (currentD.x !== 1) setDir({ x: -1, y: 0 });
        break;
      case 'arrowright':
      case 'd':
        if (currentD.x !== -1) setDir({ x: 1, y: 0 });
        break;
    }
  }, [gameStarted, gameOver, startGame]);

  // Handle high scores side effect
  useEffect(() => {
    if (gameOver && score > highScore) {
      setHighScore(score);
      localStorage.setItem('neonSnakeHighScore', score.toString());
    }
  }, [gameOver, score, highScore]);

  // Key event listeners
  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // Game Loop
  useEffect(() => {
    if (!gameStarted || gameOver) return;

    // Faster speed as score goes up, clamped min 50ms
    const currentSpeed = Math.max(50, INITIAL_SPEED - (score * SPEED_INCREMENT));

    const gameLoop = setInterval(() => {
      setSnake(prev => {
        const head = prev[0];
        const d = dirRef.current;
        lastProcessedDirRef.current = d; // Register that we processed this direction
        
        const newHead = { x: head.x + d.x, y: head.y + d.y };

        // 1. Check Collisions with walls
        if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
          setGameOver(true);
          return prev;
        }
        
        // 2. Check self collision
        if (prev.some(seg => seg.x === newHead.x && seg.y === newHead.y)) {
          setGameOver(true);
          return prev;
        }

        const newSnake = [newHead, ...prev];
        
        // 3. Check food collision
        if (newHead.x === foodRef.current.x && newHead.y === foodRef.current.y) {
          setScore(s => s + 1);
          
          let nextFood;
          // Ensure food doesn't spawn inside snake
          while (true) {
            nextFood = { 
              x: Math.floor(Math.random() * GRID_SIZE), 
              y: Math.floor(Math.random() * GRID_SIZE) 
            };
            if (!newSnake.some(seg => seg.x === nextFood.x && seg.y === nextFood.y)) {
              break;
            }
          }
          setFood(nextFood);
        } else {
          // Normal movement
          newSnake.pop();
        }

        return newSnake;
      });
    }, currentSpeed);

    return () => clearInterval(gameLoop);
  }, [gameStarted, gameOver, score]);


  // --- Audio Side Effects ---
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
    }
  }, [volume, muted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    
    if (isPlaying) {
      audio.play().catch(e => {
        console.warn("Autoplay was prevented by browser. Wait for user interaction.");
        setIsPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [isPlaying, currentTrackIdx]);

  const nextTrack = () => {
    setCurrentTrackIdx((prev) => (prev + 1) % TRACKS.length);
    setIsPlaying(true);
  };
  const prevTrack = () => {
    setCurrentTrackIdx((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);
    setIsPlaying(true);
  };
  const togglePlay = () => setIsPlaying(prev => !prev);


  const handleDPad = (dx: number, dy: number) => {
    const currentD = lastProcessedDirRef.current;
    if (dx !== 0 && currentD.x !== -dx) setDir({ x: dx, y: 0 });
    if (dy !== 0 && currentD.y !== -dy) setDir({ x: 0, y: dy });
  };


  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans flex flex-col items-center justify-center p-4 relative overflow-hidden selection:bg-cyan-500/30">
      {/* Background Decor */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(34,211,238,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(34,211,238,0.04)_1px,transparent_1px)] bg-[size:30px_30px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-cyan-900/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 w-full h-[50vh] bg-gradient-to-t from-fuchsia-900/10 to-transparent blur-[60px]" />
      </div>

      <div className="z-10 w-full max-w-lg mb-8 flex justify-between items-end backdrop-blur-sm bg-black/20 p-4 rounded-xl border border-white/5">
        <div>
           <h1 className="text-3xl md:text-4xl font-bold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-fuchsia-500" style={{ fontFamily: 'Audiowide, cursive' }}>
              NEON_SNAKE
           </h1>
           <p className="text-xs text-cyan-400/80 tracking-[0.2em] mt-1">v1.0.0 // PROTOCOL_ENGAGED</p>
        </div>
        
        <div className="text-right">
          <div className="flex items-center gap-1.5 justify-end text-fuchsia-400 text-sm mb-1">
            <Trophy className="w-4 h-4" />
            <span>HIGH: {highScore * 10}</span>
          </div>
          <div className="text-2xl font-bold text-cyan-400 text-shadow-neon-cyan tabular-nums leading-none">
            {score * 10} 
            <span className="text-sm text-cyan-600 ml-1">pts</span>
          </div>
        </div>
      </div>

      {/* --- Game Board Area --- */}
      <div className="z-10 relative flex-1 w-full flex items-center justify-center">
         <div className="relative w-full max-w-[400px] aspect-square bg-slate-950/80 border-2 border-cyan-500/50 shadow-neon-cyan rounded-lg overflow-hidden backdrop-blur-md">
            
            {/* Cell rendering */}
            {gameStarted && snake.map((segment, i) => {
              const isHead = i === 0;
              return (
                <div
                  key={i}
                  className={`absolute rounded-[2px] ${isHead ? 'bg-white shadow-[0_0_12px_#fff] z-10' : 'bg-cyan-400 shadow-neon-cyan'}`}
                  style={{
                      left: `${(segment.x / GRID_SIZE) * 100}%`,
                      top: `${(segment.y / GRID_SIZE) * 100}%`,
                      width: `${100 / GRID_SIZE}%`,
                      height: `${100 / GRID_SIZE}%`,
                      transform: isHead ? 'scale(1.1)' : 'scale(0.95)',
                      transition: 'transform 0.05s ease-out'
                  }}
                />
              )
            })}
            
            {/* Food rendering */}
            {gameStarted && (
              <div
                className="absolute bg-rose-500 shadow-neon-rose rounded-full animate-pulse z-10"
                style={{
                  left: `${(food.x / GRID_SIZE) * 100}%`,
                  top: `${(food.y / GRID_SIZE) * 100}%`,
                  width: `${100 / GRID_SIZE}%`,
                  height: `${100 / GRID_SIZE}%`,
                  transform: 'scale(1.2)'
                }}
              />
            )}

            {/* Inactive & Game Over States overlays */}
            {(!gameStarted || gameOver) && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center z-20">
                {gameOver && (
                  <div className="text-center mb-6 animate-in slide-in-from-bottom-2 duration-300">
                    <h2 className="text-3xl font-bold text-fuchsia-500 text-shadow-neon-fuchsia mb-1">GAME OVER</h2>
                    <p className="text-slate-300">Final Score: <span className="text-cyan-400 font-bold">{score * 10}</span></p>
                  </div>
                )}
                <button
                  onClick={startGame}
                  className="group relative px-6 py-3 bg-transparent overflow-hidden rounded-md cursor-pointer transition-all active:scale-95"
                >
                  <div className="absolute inset-0 bg-cyan-500/10 pointer-events-none group-hover:bg-cyan-500/20 transition-colors" />
                  <div className="absolute inset-0 border border-cyan-400 group-hover:border-white shadow-neon-cyan transition-colors" />
                  <span className="relative text-cyan-400 group-hover:text-white font-bold tracking-widest flex items-center gap-2">
                    {gameOver ? <RefreshCw className="w-5 h-5" /> : <Gamepad2 className="w-5 h-5" />}
                    {gameOver ? 'RESTART' : 'INITIALIZE'}
                  </span>
                </button>
                <p className="mt-4 text-xs text-slate-500 tracking-wider">PRESS [SPACE]</p>
              </div>
            )}
         </div>
      </div>

      {/* --- Mobile D-Pad Control --- */}
      <div className="z-10 grid grid-cols-3 gap-2 mt-8 md:hidden mb-24 opacity-80">
          <div /> 
          <button onPointerDown={(e) => { e.preventDefault(); handleDPad(0, -1) }} className="w-14 h-14 bg-white/5 border border-white/10 rounded-xl flex items-center justify-center active:bg-cyan-500/20 active:border-cyan-400/50">
             <div className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-b-[12px] border-b-cyan-400" />
          </button> 
          <div />
          <button onPointerDown={(e) => { e.preventDefault(); handleDPad(-1, 0) }} className="w-14 h-14 bg-white/5 border border-white/10 rounded-xl flex items-center justify-center active:bg-cyan-500/20 active:border-cyan-400/50">
            <div className="w-0 h-0 border-t-[8px] border-t-transparent border-b-[8px] border-b-transparent border-r-[12px] border-r-cyan-400" />
          </button>
          <button onPointerDown={(e) => { e.preventDefault(); handleDPad(0, 1) }} className="w-14 h-14 bg-white/5 border border-white/10 rounded-xl flex items-center justify-center active:bg-cyan-500/20 active:border-cyan-400/50">
            <div className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[12px] border-t-cyan-400" />
          </button>
          <button onPointerDown={(e) => { e.preventDefault(); handleDPad(1, 0) }} className="w-14 h-14 bg-white/5 border border-white/10 rounded-xl flex items-center justify-center active:bg-cyan-500/20 active:border-cyan-400/50">
            <div className="w-0 h-0 border-t-[8px] border-t-transparent border-b-[8px] border-b-transparent border-l-[12px] border-l-cyan-400" />
          </button>
      </div>

      {/* --- Music Player Widget --- */}
      <div className="z-20 fixed bottom-6 left-1/2 -translate-x-1/2 w-[90%] max-w-sm bg-slate-900/80 backdrop-blur-xl border border-fuchsia-500/30 rounded-2xl p-4 shadow-neon-fuchsia flex items-center gap-4 transition-all">
        
        {/* Hidden Audio Element */}
        <audio 
          ref={audioRef} 
          src={TRACKS[currentTrackIdx].url} 
          onEnded={nextTrack}
          loop={false}
        />

        {/* Track Icon / Visualizer effect */}
        <div className="relative w-12 h-12 flex-shrink-0 bg-slate-950 rounded-lg flex items-center justify-center border border-white/10 overflow-hidden">
           {isPlaying && (
             <div className="absolute inset-0 bg-fuchsia-500/10 flex items-center justify-center gap-[2px]">
               <div className="w-1 bg-fuchsia-400 h-1/2 animate-[bounce_1s_infinite]" style={{ animationDelay: '0ms' }} />
               <div className="w-1 bg-fuchsia-400 h-3/4 animate-[bounce_1s_infinite]" style={{ animationDelay: '200ms' }} />
               <div className="w-1 bg-fuchsia-400 h-1/3 animate-[bounce_1s_infinite]" style={{ animationDelay: '400ms' }} />
             </div>
           )}
           {!isPlaying && <AudioLines className="w-6 h-6 text-slate-600" />}
        </div>

        {/* Track Info */}
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-bold text-white truncate w-full group-hover:text-fuchsia-400 transition-colors">
            {TRACKS[currentTrackIdx].title}
          </h4>
          <p className="text-xs text-fuchsia-500/80 truncate">
            {TRACKS[currentTrackIdx].artist}
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <button onClick={prevTrack} className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors text-slate-300">
             <SkipBack className="w-4 h-4" fill="currentColor" />
          </button>
          <button 
             onClick={togglePlay} 
             className="w-10 h-10 rounded-full bg-fuchsia-500 shadow-neon-fuchsia hover:bg-fuchsia-400 text-slate-950 flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
          >
             {isPlaying ? <Pause className="w-5 h-5" fill="currentColor" /> : <Play className="w-5 h-5" fill="currentColor" className="ml-0.5" />}
          </button>
          <button onClick={nextTrack} className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors text-slate-300">
             <SkipForward className="w-4 h-4" fill="currentColor" />
          </button>
        </div>
      </div>
    </div>
  );
}
