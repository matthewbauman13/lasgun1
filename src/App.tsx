import { useCallback, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverlays } from './components/GameOverlays';
import { LasgunArena } from './components/LasgunArena';
import { OfflineIndicator } from './components/OfflineIndicator';
import { lasgunAudio } from './game/audio';
import { CameraView, Difficulty, FireMode, GameState, HudSnapshot } from './game/types';

const HIGH_SCORE_KEY = 'sunlance_high_score_v1';

function readHighScore(): number {
  try {
    const raw = localStorage.getItem(HIGH_SCORE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isNaN(parsed) ? 0 : parsed;
  } catch {
    return 0;
  }
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('PLAYING');
  const [difficulty, setDifficulty] = useState<Difficulty>('STANDARD');
  const [fireMode, setFireMode] = useState<FireMode>('PULSE');
  const [cameraView, setCameraView] = useState<CameraView>('TILT');
  const [spinDir, setSpinDir] = useState<-1 | 0 | 1>(0);
  const [muted, setMuted] = useState(false);
  const [runNonce, setRunNonce] = useState(0);
  const [ventSignal, setVentSignal] = useState(0);
  const [startWaveSignal, setStartWaveSignal] = useState(0);
  const [highScore, setHighScore] = useState<number>(readHighScore);
  const [isNewHighScore, setIsNewHighScore] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    hp: 100,
    maxHp: 100,
    heat: 0,
    overheated: false,
    overdriveTimer: 0,
    dashReadyPct: 100,
    score: 0,
    highScore: readHighScore(),
    wave: 1,
    combo: 1,
    enemiesRemaining: 0,
    fireMode: 'PULSE',
    shotsFired: 0,
    shotsHit: 0,
    kills: 0,
    waveBannerTimer: 0,
    wavePending: true,
    insideArena: false,
  }));

  const handleStartGame = useCallback(() => {
    setSpinDir(0);
    setIsNewHighScore(false);
    setRunNonce((n) => n + 1);
    setGameState('PLAYING');
  }, []);

  const handleTogglePause = useCallback(() => {
    setSpinDir(0);
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      lasgunAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleGameOver = useCallback(
    (finalSnapshot: HudSnapshot) => {
      setSpinDir(0);
      setHud(finalSnapshot);
      if (finalSnapshot.score > highScore) {
        setHighScore(finalSnapshot.score);
        setIsNewHighScore(true);
        try {
          localStorage.setItem(HIGH_SCORE_KEY, String(finalSnapshot.score));
        } catch {
          // Ignore storage errors
        }
      }
      setGameState('GAME_OVER');
    },
    [highScore]
  );

  const handleStartWave = useCallback(() => {
    setStartWaveSignal((s) => s + 1);
  }, []);

  const handleQuitToTitle = useCallback(() => {
    setSpinDir(0);
    lasgunAudio.stopBeam();
    setGameState('TITLE_MENU');
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-stone-950 text-stone-100">
      <GameHud
        hud={hud}
        gameState={gameState}
        cameraView={cameraView}
        muted={muted}
        onToggleMute={handleToggleMute}
        onTogglePause={handleTogglePause}
        onSwitchMode={setFireMode}
        onSwitchCameraView={setCameraView}
        onSpinStart={setSpinDir}
        onSpinEnd={() => setSpinDir(0)}
        onVentHeat={() => setVentSignal((v) => v + 1)}
      />

      <main className="relative flex-1 min-h-0 flex flex-col">
        <LasgunArena
          gameState={gameState}
          difficulty={difficulty}
          fireMode={fireMode}
          cameraView={cameraView}
          spinDir={spinDir}
          runNonce={runNonce}
          ventSignal={ventSignal}
          startWaveSignal={startWaveSignal}
          highScore={highScore}
          onHudUpdate={setHud}
          onSwitchMode={setFireMode}
          onSwitchCameraView={setCameraView}
          onTogglePause={handleTogglePause}
          onStartWave={handleStartWave}
          onGameOver={handleGameOver}
        />

        <GameOverlays
          gameState={gameState}
          difficulty={difficulty}
          onSelectDifficulty={setDifficulty}
          cameraView={cameraView}
          onSelectCameraView={setCameraView}
          hud={hud}
          isNewHighScore={isNewHighScore}
          onStartGame={handleStartGame}
          onResumeGame={() => setGameState('PLAYING')}
          onQuitToTitle={handleQuitToTitle}
        />
      </main>

      <OfflineIndicator />
    </div>
  );
}
