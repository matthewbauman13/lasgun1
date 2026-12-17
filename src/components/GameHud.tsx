import {
  Flame,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { CameraView, FireMode, GameState, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  gameState: GameState;
  cameraView: CameraView;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onSwitchMode: (mode: FireMode) => void;
  onSwitchCameraView: (view: CameraView) => void;
  onSpinStart: (dir: -1 | 1) => void;
  onSpinEnd: () => void;
  onVentHeat: () => void;
}

function ImperialCrestIcon() {
  return (
    <svg
      viewBox="0 0 36 24"
      className="w-7 h-5 text-amber-400 shrink-0"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M18 4l3 4-3 11-3-11 3-4z" />
      <path d="M14 8L2 5l2 4 9 2-7 1 2 3 6-1 1-6z" />
      <path d="M22 8l12-3-2 4-9 2 7 1-2 3-6-1-1-6z" />
      <circle cx="18" cy="11" r="2.2" className="text-stone-950" fill="currentColor" />
    </svg>
  );
}

export function GameHud({
  hud,
  gameState,
  cameraView,
  muted,
  onToggleMute,
  onTogglePause,
  onSwitchMode,
  onSwitchCameraView,
  onSpinStart,
  onSpinEnd,
  onVentHeat,
}: GameHudProps) {
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / hud.maxHp) * 100)));
  const heatPct = Math.max(0, Math.min(100, Math.round(hud.heat)));

  const hpStatusText =
    hpPct > 60 ? 'NOMINAL' : hpPct > 30 ? 'DAMAGED' : 'CRITICAL';
  const hpColorClass =
    hpPct > 60
      ? 'bg-emerald-500'
      : hpPct > 30
        ? 'bg-amber-500'
        : 'bg-red-600';

  const heatColorClass = hud.overheated
    ? 'bg-red-600'
    : hud.overdriveTimer > 0
      ? 'bg-sky-400'
      : heatPct > 75
        ? 'bg-amber-500'
        : 'bg-red-500';

  return (
    <header className="h-14 shrink-0 bg-stone-950 border-b border-amber-700/40 px-4 sm:px-6 flex items-center justify-between gap-6 text-stone-100 select-none">
      {/* Left: Imperial Crest + Vital Meters */}
      <div className="flex items-center gap-6 min-w-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <ImperialCrestIcon />
          <span className="font-display font-bold text-base tracking-wider text-amber-100 whitespace-nowrap shrink-0">
            Sunlance
          </span>
        </div>

        {gameState !== 'TITLE_MENU' && (
          <div className="flex items-center gap-5 min-w-0">
            {/* Carapace Armor Integrity */}
            <div className="flex items-center gap-2.5">
              <Shield
                className={`w-4 h-4 shrink-0 ${
                  hpPct > 60
                    ? 'text-emerald-400'
                    : hpPct > 30
                      ? 'text-amber-400'
                      : 'text-red-500'
                }`}
                aria-hidden="true"
              />
              <div className="w-24 sm:w-28">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums leading-none mb-1">
                  <span className="text-stone-200">
                    ARMOR {Math.ceil(hud.hp)}/{hud.maxHp}
                  </span>
                  <span className="text-amber-200/70 hidden sm:inline">
                    {hpStatusText}
                  </span>
                </div>
                <div className="h-2 w-full bg-stone-900 border border-amber-800/50 overflow-hidden">
                  <div
                    className={`h-full ${hpColorClass} transition-all duration-150`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Lasgun Thermal Coil */}
            <button
              type="button"
              onClick={onVentHeat}
              title="Press R or click to vent lasgun heat"
              className="flex items-center gap-2.5 text-left hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Flame
                className={`w-4 h-4 shrink-0 ${
                  hud.overheated
                    ? 'text-red-500'
                    : hud.overdriveTimer > 0
                      ? 'text-sky-400'
                      : 'text-amber-400'
                }`}
                aria-hidden="true"
              />
              <div className="w-24 sm:w-28">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums leading-none mb-1">
                  <span
                    className={
                      hud.overheated
                        ? 'text-red-400 font-semibold'
                        : hud.overdriveTimer > 0
                          ? 'text-sky-300 font-semibold'
                          : 'text-stone-200'
                    }
                  >
                    {hud.overheated
                      ? 'OVERHEAT'
                      : hud.overdriveTimer > 0
                        ? `CRYO ${hud.overdriveTimer.toFixed(1)}s`
                        : `COIL ${heatPct}%`}
                  </span>
                </div>
                <div className="h-2 w-full bg-stone-900 border border-amber-800/50 overflow-hidden">
                  <div
                    className={`h-full ${heatColorClass} transition-all duration-100`}
                    style={{ width: `${heatPct}%` }}
                  />
                </div>
              </div>
            </button>

            {/* Jump-Pack / Dash Readiness */}
            <div className="hidden md:flex items-center gap-1.5 text-xs font-mono tabular-nums text-stone-400">
              <Zap
                className={`w-3.5 h-3.5 ${
                  hud.dashReadyPct >= 100 ? 'text-amber-400' : 'text-stone-600'
                }`}
                aria-hidden="true"
              />
              <span className={hud.dashReadyPct >= 100 ? 'text-amber-100' : ''}>
                {hud.dashReadyPct >= 100 ? 'Dash Ready' : `${hud.dashReadyPct}%`}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Right: Camera View, Fire Mode, Score Telemetry & Controls */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        {gameState !== 'TITLE_MENU' && (
          <>
            {/* 360-Degree Camera Spin Left / Right */}
            <div
              className="hidden sm:inline-flex items-center p-0.5 bg-stone-900 border border-amber-800/45 rounded"
              role="group"
              aria-label="Spin camera 360 degrees"
            >
              <button
                type="button"
                onPointerDown={() => onSpinStart(-1)}
                onPointerUp={onSpinEnd}
                onPointerLeave={onSpinEnd}
                onPointerCancel={onSpinEnd}
                aria-label="Spin camera left"
                title="Hold to spin camera left 360° (← or Z)"
                className="p-1.5 rounded-sm text-stone-300 hover:text-amber-100 hover:bg-stone-800 active:bg-amber-700/40 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onPointerDown={() => onSpinStart(1)}
                onPointerUp={onSpinEnd}
                onPointerLeave={onSpinEnd}
                onPointerCancel={onSpinEnd}
                aria-label="Spin camera right"
                title="Hold to spin camera right 360° (→ or C)"
                className="p-1.5 rounded-sm text-stone-300 hover:text-amber-100 hover:bg-stone-800 active:bg-amber-700/40 transition-colors cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Interactive Camera View Switch */}
            <div
              className="hidden md:inline-flex items-center p-0.5 bg-stone-900 border border-amber-800/45 rounded"
              role="group"
              aria-label="3D camera perspective"
              title="Press V to switch camera view"
            >
              <button
                type="button"
                onClick={() => onSwitchCameraView('FIRST_PERSON')}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                  cameraView === 'FIRST_PERSON'
                    ? 'bg-amber-700/40 text-amber-100 border border-amber-500/40'
                    : 'text-stone-300 hover:text-amber-100'
                }`}
              >
                1st Person
              </button>
              <button
                type="button"
                onClick={() => onSwitchCameraView('TILT')}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                  cameraView === 'TILT'
                    ? 'bg-amber-700/40 text-amber-100 border border-amber-500/40'
                    : 'text-stone-300 hover:text-amber-100'
                }`}
              >
                3D Tilt
              </button>
              <button
                type="button"
                onClick={() => onSwitchCameraView('OVERHEAD')}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                  cameraView === 'OVERHEAD'
                    ? 'bg-amber-700/40 text-amber-100 border border-amber-500/40'
                    : 'text-stone-300 hover:text-amber-100'
                }`}
              >
                Overhead
              </button>
            </div>

            {/* Interactive Fire Mode Segmented Switch */}
            <div
              className="hidden sm:inline-flex items-center p-0.5 bg-stone-900 border border-amber-800/45 rounded"
              role="group"
              aria-label="Lasgun firing mode"
            >
              <button
                type="button"
                onClick={() => onSwitchMode('PULSE')}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                  hud.fireMode === 'PULSE'
                    ? 'bg-red-700 text-amber-50'
                    : 'text-stone-300 hover:text-amber-100'
                }`}
              >
                Pulse
              </button>
              <button
                type="button"
                onClick={() => onSwitchMode('BEAM')}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                  hud.fireMode === 'BEAM'
                    ? 'bg-amber-500 text-stone-950 font-semibold'
                    : 'text-stone-300 hover:text-amber-100'
                }`}
              >
                Beam
              </button>
            </div>

            {/* Score & Wave Readout (Unboxed Tabular Text) */}
            <div className="flex items-center gap-3 font-mono text-xs tabular-nums whitespace-nowrap">
              <span className="text-stone-300">
                Wave {String(hud.wave).padStart(2, '0')}
              </span>
              <span className="text-amber-700/70" aria-hidden="true">
                ·
              </span>
              <span className="text-amber-100 font-semibold">
                {hud.score.toLocaleString('en-US')}
              </span>
              {hud.combo > 1 && (
                <>
                  <span className="text-amber-700/70" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-amber-400 font-semibold">
                    x{hud.combo}
                  </span>
                </>
              )}
            </div>
          </>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="p-2 rounded text-stone-300 hover:text-amber-100 hover:bg-stone-800 transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-amber-700/50 bg-stone-900 hover:bg-stone-800 text-amber-100 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {gameState === 'PAUSED' ? (
                <>
                  <Play className="w-3.5 h-3.5 fill-current text-amber-400" aria-hidden="true" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  <span>Pause</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
