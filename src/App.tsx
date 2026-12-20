import { useEffect, useRef, useState } from 'react';
import { SubwayGameEngine } from './game/engine';
import type { GameState, RunStats } from './game/types';

function CoinBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-7 h-7 shrink-0" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#78350f" />
      <circle cx="12" cy="12" r="9" fill="#f59e0b" />
      <circle cx="12" cy="12" r="7" fill="#fbbf24" />
      <path d="M12 7.2L15.4 12L12 16.8L8.6 12Z" fill="#fef3c7" />
    </svg>
  );
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none" />
      {muted ? (
        <>
          <line x1="22" y1="9" x2="16" y2="15" />
          <line x1="16" y1="9" x2="22" y2="15" />
        </>
      ) : (
        <>
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </>
      )}
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
      <rect x="6" y="5" width="4.5" height="14" rx="1" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1" />
    </svg>
  );
}

function TitleEmblem() {
  return (
    <svg
      viewBox="0 0 420 112"
      className="w-[300px] sm:w-[400px] h-auto drop-shadow-[0_6px_18px_rgba(10,14,22,0.7)]"
      role="img"
      aria-label="Metro Rush 3D"
    >
      {/* Rail track crossbar motif */}
      <rect x="22" y="18" width="376" height="72" rx="8" fill="#111827" fillOpacity="0.92" stroke="#f59e0b" strokeWidth="3" />
      <rect x="30" y="26" width="360" height="56" rx="4" fill="none" stroke="#334155" strokeWidth="1.5" />
      {/* Hazard diagonal corner accents */}
      <polygon points="22,36 40,18 54,18 22,50" fill="#f59e0b" />
      <polygon points="398,72 380,90 366,90 398,58" fill="#f59e0b" />
      <text
        x="210"
        y="68"
        textAnchor="middle"
        fill="#f8fafc"
        fontFamily="Barlow Condensed, system-ui, sans-serif"
        fontWeight="800"
        fontStyle="italic"
        fontSize="48"
        letterSpacing="3"
      >
        METRO RUSH
      </text>
      <rect x="155" y="80" width="110" height="20" rx="3" fill="#e11d48" />
      <text
        x="210"
        y="94"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
        fontWeight="700"
        fontSize="11"
        letterSpacing="2.5"
      >
        CARRERA 3D
      </text>
    </svg>
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SubwayGameEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>('title');
  const [stats, setStats] = useState<RunStats>({
    distance: 0,
    coins: 0,
    bestDistance: 0,
    speed: 59,
  });
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    document.body.dataset.state = 'title';

    const engine = new SubwayGameEngine(container, {
      onStateChange: (s) => setGameState(s),
      onStatsChange: (next) => setStats(next),
      onMuteChange: (m) => setMuted(m),
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame();
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.currentTarget.blur();
    engineRef.current?.startGame();
  };

  const handlePauseToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    engineRef.current?.togglePause();
  };

  const handleMuteToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    engineRef.current?.toggleMute();
  };

  const handleReturnTitle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    engineRef.current?.returnToTitle();
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#161d29] text-slate-50">
      {/* Isolated 3D WebGL Mount */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="absolute inset-0 w-full h-full"
      />

      {/* Active Gameplay HUD (Top perimeter corner clusters, >=85% clear center) */}
      {(gameState === 'playing' || gameState === 'paused') && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            {/* Top-Left: Distance & Speed */}
            <div className="flex flex-col items-start">
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300 hud-stroke">
                Distancia
              </span>
              <div
                data-testid="hud-distance"
                className="font-display text-4xl sm:text-5xl font-extrabold leading-none tracking-tight text-white tabular-nums hud-stroke"
              >
                {stats.distance}
                <span className="ml-1 text-xl sm:text-2xl font-bold text-slate-200">m</span>
              </div>
              <span className="mt-1 text-xs font-semibold text-slate-200 tabular-nums hud-stroke">
                {stats.speed} km/h
              </span>
            </div>

            {/* Top-Right: Coins + Compact Utility Controls */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 pr-1">
                <CoinBadgeIcon />
                <div className="flex flex-col items-end">
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300 hud-stroke">
                    Monedas
                  </span>
                  <span
                    data-testid="hud-coins"
                    className="font-display text-3xl sm:text-4xl font-extrabold leading-none text-amber-300 tabular-nums hud-stroke"
                  >
                    {stats.coins}
                  </span>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={handleMuteToggle}
                  aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
                  title={muted ? 'Activar sonido (M)' : 'Silenciar (M)'}
                  className="flex items-center justify-center w-10 h-10 rounded-lg bg-[#0f172a]/85 border border-white/15 text-slate-100 hover:bg-[#1e293b] active:scale-95 transition-transform cursor-pointer"
                >
                  <SoundIcon muted={muted} />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={handlePauseToggle}
                  aria-label="Pausar juego"
                  title="Pausar (P)"
                  className="flex items-center justify-center w-10 h-10 rounded-lg bg-[#0f172a]/85 border border-white/15 text-slate-100 hover:bg-[#1e293b] active:scale-95 transition-transform cursor-pointer"
                >
                  <PauseIcon />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Title Screen Overlay */}
      {gameState === 'title' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between pt-8 sm:pt-10">
          {/* Upper negative-space title lockup & primary CTA */}
          <div className="flex flex-col items-center gap-5 mt-1 sm:mt-3 px-4">
            <TitleEmblem />

            <div className="pointer-events-auto flex flex-col items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={handleStart}
                className="px-11 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-display text-3xl font-extrabold tracking-wider uppercase shadow-[0_6px_0_#b45309,0_14px_28px_rgba(0,0,0,0.45)] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap"
              >
                JUGAR
              </button>

              {stats.bestDistance > 0 && (
                <div className="text-sm font-semibold text-slate-100 hud-stroke tabular-nums">
                  Mejor marca: {stats.bestDistance} m
                </div>
              )}
            </div>
          </div>

          {/* Flat single-line control hint in bottom safe margin with contrast scrim */}
          <div className="w-full bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent pt-8 pb-4 px-4">
            <p className="text-center text-xs sm:text-sm font-medium text-slate-100 hud-stroke tracking-wide">
              ← → / A D Carril · ↑ / W Saltar · ↓ / S Deslizar · Desliza en táctil · P Pausa
            </p>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4"
        >
          <div className="w-full max-w-sm rounded-xl bg-[#111827]/95 border border-slate-700/80 p-6 shadow-2xl text-center">
            <h2
              id="pause-title"
              className="font-display text-4xl font-extrabold uppercase tracking-wider text-white"
            >
              Pausa
            </h2>
            <p className="mt-1 text-sm text-slate-300 tabular-nums">
              {stats.distance} m recorridos · {stats.coins} monedas
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handlePauseToggle}
                className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-2xl font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Reanudar
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm transition-colors cursor-pointer"
              >
                Reiniciar carrera
              </button>
              <button
                type="button"
                onClick={handleReturnTitle}
                className="w-full py-2.5 rounded-lg bg-transparent hover:bg-slate-800/70 text-slate-300 font-semibold text-sm transition-colors cursor-pointer"
              >
                Volver al inicio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {gameState === 'gameover' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameover-title"
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-4"
        >
          <div className="w-full max-w-md rounded-xl bg-[#111827]/95 border border-slate-700/80 p-6 sm:p-7 shadow-2xl text-center">
            <h2
              id="gameover-title"
              className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-wider text-rose-400"
            >
              Fin del Juego
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Impacto en la vía a {stats.speed} km/h
            </p>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-slate-800/80 border border-slate-700/60 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Distancia
                </div>
                <div
                  data-testid="gameover-distance"
                  className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums"
                >
                  {stats.distance} m
                </div>
              </div>

              <div className="rounded-lg bg-slate-800/80 border border-slate-700/60 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Monedas
                </div>
                <div
                  data-testid="gameover-coins"
                  className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-amber-400 tabular-nums"
                >
                  {stats.coins}
                </div>
              </div>

              <div className="rounded-lg bg-slate-800/80 border border-slate-700/60 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Récord
                </div>
                <div
                  data-testid="gameover-best"
                  className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-emerald-400 tabular-nums"
                >
                  {stats.bestDistance} m
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={handleStart}
                className="w-full py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-display text-2xl font-extrabold uppercase tracking-wider shadow-[0_4px_0_#b45309] transition-all cursor-pointer"
              >
                Jugar de nuevo
              </button>
              <button
                type="button"
                onClick={handleReturnTitle}
                className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
              >
                Volver al inicio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
