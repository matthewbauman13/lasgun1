import { Play, RotateCcw } from 'lucide-react';
import { CameraView, Difficulty, GameState, HudSnapshot } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface GameOverlaysProps {
  gameState: GameState;
  difficulty: Difficulty;
  onSelectDifficulty: (d: Difficulty) => void;
  cameraView: CameraView;
  onSelectCameraView: (view: CameraView) => void;
  hud: HudSnapshot;
  isNewHighScore: boolean;
  onStartGame: () => void;
  onResumeGame: () => void;
  onQuitToTitle: () => void;
}

const DIFFICULTIES: { key: Difficulty; label: string; desc: string }[] = [
  { key: 'STANDARD', label: 'Standard', desc: 'Balanced patrols & thermal recovery' },
  { key: 'VETERAN', label: 'Veteran', desc: 'Faster blades & armored turrets' },
  { key: 'OVERDRIVE', label: 'Overdrive', desc: 'Dense swarms & relentless fire' },
];

const CAMERA_VIEWS: { key: CameraView; label: string; desc: string }[] = [
  { key: 'TILT', label: '3D Tilt', desc: 'Tactical bastion view' },
  { key: 'OVERHEAD', label: 'Overhead', desc: 'Top-down auspex view' },
  { key: 'FIRST_PERSON', label: '1st Person', desc: 'Stand-up eye-level view' },
];

function ImperialAquilaEmblem() {
  return (
    <svg
      viewBox="0 0 120 34"
      className="w-28 h-8 text-amber-500"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M60 4l4.5 6.5L60 30l-4.5-19.5L60 4z" />
      <path d="M53 10L6 4l4 6.5 39 4.5-30 2.5 5 5 26-2 3-10.5z" />
      <path d="M67 10l47-6-4 6.5-39 4.5 30 2.5-5 5-26-2-3-10.5z" />
      <circle cx="60" cy="14" r="3.2" className="text-stone-950" fill="currentColor" />
      <circle cx="60" cy="14" r="1.4" className="text-red-600" fill="currentColor" />
    </svg>
  );
}

function PuritySealGlyph() {
  return (
    <svg
      viewBox="0 0 40 52"
      className="w-9 h-12 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <path d="M13 24L9 49l6-3 4 4 1-26H13z" fill="#e7dcc8" opacity="0.88" />
      <path d="M21 24l1 25 5-3 5 3-4-25h-7z" fill="#d6c6a5" opacity="0.82" />
      <circle cx="20" cy="16" r="12" fill="#991b1b" stroke="#7f1d1d" strokeWidth="1.5" />
      <circle cx="20" cy="16" r="8.5" stroke="#dc2626" strokeWidth="1" opacity="0.7" />
      <path d="M16 14.5c0-2.5 1.8-4 4-4s4 1.5 4 4c0 1.4-.7 2.4-1.5 3v2h-5v-2c-.8-.6-1.5-1.6-1.5-3z" fill="#f5e6d3" />
      <circle cx="18.3" cy="14.5" r="1" fill="#450a0a" />
      <circle cx="21.7" cy="14.5" r="1" fill="#450a0a" />
    </svg>
  );
}

function CornerRivets() {
  return (
    <>
      <span className="pointer-events-none absolute top-2 left-2 w-1.5 h-1.5 rounded-full bg-amber-600/60" aria-hidden="true" />
      <span className="pointer-events-none absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-amber-600/60" aria-hidden="true" />
      <span className="pointer-events-none absolute bottom-2 left-2 w-1.5 h-1.5 rounded-full bg-amber-600/60" aria-hidden="true" />
      <span className="pointer-events-none absolute bottom-2 right-2 w-1.5 h-1.5 rounded-full bg-amber-600/60" aria-hidden="true" />
    </>
  );
}

export function GameOverlays({
  gameState,
  difficulty,
  onSelectDifficulty,
  cameraView,
  onSelectCameraView,
  hud,
  isNewHighScore,
  onStartGame,
  onResumeGame,
  onQuitToTitle,
}: GameOverlaysProps) {
  if (gameState === 'PLAYING') return null;

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-stone-950/75">
        <div className="relative w-full max-w-xl bg-stone-900/95 border border-amber-700/50 rounded-md p-7 sm:p-8 text-stone-100 shadow-2xl">
          <CornerRivets />

          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <ImperialAquilaEmblem />
                <span className="font-mono text-xs font-medium tracking-wider text-amber-400">
                  IMPERIAL BASTION ARENA
                </span>
              </div>
              <h1 className="mt-2.5 font-display text-3xl sm:text-4xl font-bold tracking-wide text-amber-50">
                Sunlance
              </h1>
              <p className="mt-2 text-sm text-stone-300 leading-relaxed">
                Command your armored lasgun sentinel amidst Gothic bastion pillars. Project your red auspex sightline and purge incoming waves with rapid Pulse fire or sustained Hellgun beams.
              </p>
            </div>
            <div className="hidden sm:block pt-1">
              <PuritySealGlyph />
            </div>
          </div>

          {/* Controls Breakdown */}
          <div className="mt-6 pt-5 border-t border-amber-800/35 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs">
            <div>
              <span className="font-mono font-semibold text-amber-100">W A S D</span>
              <p className="text-stone-400 mt-0.5">Move unit</p>
            </div>
            <div>
              <span className="font-mono font-semibold text-amber-100">Mouse Pointer</span>
              <p className="text-stone-400 mt-0.5">Aim laser sight</p>
            </div>
            <div>
              <span className="font-mono font-semibold text-amber-100">Left Click</span>
              <p className="text-stone-400 mt-0.5">Fire lasgun</p>
            </div>
            <div>
              <span className="font-mono font-semibold text-amber-100">Right Click / Q</span>
              <p className="text-stone-400 mt-0.5">Pulse or Beam mode</p>
            </div>
            <div>
              <span className="font-mono font-semibold text-amber-100">Space / Shift</span>
              <p className="text-stone-400 mt-0.5">Evasive dash</p>
            </div>
            <div>
              <span className="font-mono font-semibold text-amber-100">← → / Z C</span>
              <p className="text-stone-400 mt-0.5">Spin camera 360°</p>
            </div>
            <div>
              <span className="font-mono font-semibold text-amber-100">R / V</span>
              <p className="text-stone-400 mt-0.5">Vent heat · Switch view</p>
            </div>
          </div>

          {/* Difficulty Selector */}
          <div className="mt-6 pt-5 border-t border-amber-800/35">
            <p className="text-xs font-medium text-amber-200/80 mb-2.5">Difficulty</p>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTIES.map((item) => {
                const active = difficulty === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onSelectDifficulty(item.key)}
                    className={`px-3 py-2.5 rounded border text-left transition-colors ${
                      active
                        ? 'bg-stone-800 border-amber-500 text-amber-50'
                        : 'bg-stone-950/70 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-amber-800/60'
                    }`}
                  >
                    <p className="text-xs font-semibold whitespace-nowrap">{item.label}</p>
                    <p className="text-[11px] text-stone-400 mt-0.5 line-clamp-1">
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Camera Perspective Selector */}
          <div className="mt-5 pt-5 border-t border-amber-800/35">
            <p className="text-xs font-medium text-amber-200/80 mb-2.5">Perspective (Press V anytime)</p>
            <div className="grid grid-cols-3 gap-2">
              {CAMERA_VIEWS.map((view) => {
                const active = cameraView === view.key;
                return (
                  <button
                    key={view.key}
                    type="button"
                    onClick={() => onSelectCameraView(view.key)}
                    className={`px-3 py-2.5 rounded border text-left transition-colors ${
                      active
                        ? 'bg-stone-800 border-amber-500 text-amber-50'
                        : 'bg-stone-950/70 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-amber-800/60'
                    }`}
                  >
                    <p className="text-xs font-semibold whitespace-nowrap">{view.label}</p>
                    <p className="text-[11px] text-stone-400 mt-0.5 line-clamp-1">
                      {view.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer Action & Best Score */}
          <div className="mt-7 pt-5 border-t border-amber-800/35 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-stone-400 font-mono tabular-nums">
              Best Score:{' '}
              <span className="text-amber-100 font-semibold">
                {hud.highScore.toLocaleString('en-US')}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <PWAInstallButton />
              <button
                type="button"
                onClick={onStartGame}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-stone-950 font-display font-bold text-sm tracking-wide transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Start Game</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (gameState === 'PAUSED') {
    return (
      <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-stone-950/80">
        <div className="relative w-full max-w-md bg-stone-900 border border-amber-700/50 rounded-md p-6 text-stone-100 shadow-2xl">
          <CornerRivets />
          <h2 className="font-display text-xl font-bold tracking-wide text-amber-50">
            Simulation Paused
          </h2>
          <p className="mt-1 text-xs text-stone-400 font-mono tabular-nums">
            Wave {hud.wave} · Score {hud.score.toLocaleString('en-US')}
          </p>

          <div className="mt-4 pt-4 border-t border-amber-800/35">
            <p className="text-xs font-medium text-amber-200/80 mb-2">Difficulty</p>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTIES.map((item) => {
                const active = difficulty === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onSelectDifficulty(item.key)}
                    className={`px-2.5 py-2 rounded border text-left transition-colors ${
                      active
                        ? 'bg-stone-800 border-amber-500 text-amber-50'
                        : 'bg-stone-950/70 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-amber-800/60'
                    }`}
                  >
                    <p className="text-xs font-semibold whitespace-nowrap">{item.label}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={onResumeGame}
              className="w-full py-2.5 px-4 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-bold text-sm tracking-wide transition-colors whitespace-nowrap"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={onStartGame}
              className="w-full py-2.5 px-4 rounded border border-amber-800/60 hover:bg-stone-800 text-stone-200 font-medium text-sm transition-colors whitespace-nowrap"
            >
              Restart Arena
            </button>
            <PWAInstallButton fullWidth />
            <button
              type="button"
              onClick={onQuitToTitle}
              className="w-full py-2.5 px-4 rounded text-stone-400 hover:text-amber-100 hover:bg-stone-800/60 font-medium text-sm transition-colors whitespace-nowrap"
            >
              Briefing & Controls
            </button>
          </div>
        </div>
      </div>
    );
  }

  // GAME_OVER
  const accuracy =
    hud.shotsFired > 0
      ? Math.min(100, Math.round((hud.shotsHit / hud.shotsFired) * 100))
      : 0;

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-stone-950/85">
      <div className="relative w-full max-w-md bg-stone-900 border border-amber-700/50 rounded-md p-7 text-stone-100 shadow-2xl">
        <CornerRivets />
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-amber-50">
              Unit Offline
            </h2>
            <p className="mt-1 text-sm text-stone-400">
              Your lasgun chassis sustained critical damage on Wave {hud.wave}.
            </p>
          </div>
          <PuritySealGlyph />
        </div>

        {isNewHighScore && (
          <p className="mt-3 font-mono text-xs font-semibold text-amber-400">
            NEW HIGH SCORE
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-4 py-4 border-y border-amber-800/35">
          <div>
            <p className="text-xs text-stone-400">Final Score</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-50">
              {hud.score.toLocaleString('en-US')}
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-400">Best Score</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-400">
              {hud.highScore.toLocaleString('en-US')}
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-400">Targets Neutralized</p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-stone-200">
              {hud.kills}
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-400">Wave Reached</p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-stone-200">
              {hud.wave} · {accuracy}% acc
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onQuitToTitle}
            className="px-4 py-2.5 rounded border border-amber-800/60 hover:bg-stone-800 text-stone-300 text-sm font-medium transition-colors whitespace-nowrap"
          >
            Title Menu
          </button>
          <button
            type="button"
            onClick={onStartGame}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-bold text-sm tracking-wide transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Play Again</span>
          </button>
        </div>
      </div>
    </div>
  );
}
