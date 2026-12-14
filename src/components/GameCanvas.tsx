import React, { useEffect, useRef } from 'react';
import type { AvatarThemeId } from '../customization/avatarThemes';
import type { LineageId } from '../customization/lineages';
import { GameEngine, type EngineCallbacks } from '../engine/GameEngine';
import type { GameSettings } from '../storage/SaveManager';

interface GameCanvasProps {
  initialSoundEnabled: boolean;
  initialSettings: GameSettings;
  initialAvatarTheme: AvatarThemeId;
  initialLineage: LineageId;
  onEngineReady: (engine: GameEngine) => void;
  onHudUpdate: EngineCallbacks['onHudUpdate'];
  onRunStarted?: () => void;
  onRunComplete: EngineCallbacks['onRunComplete'];
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  initialSoundEnabled,
  initialSettings,
  initialAvatarTheme,
  initialLineage,
  onEngineReady,
  onHudUpdate,
  onRunStarted,
  onRunComplete,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const callbacksRef = useRef({ onEngineReady, onHudUpdate, onRunStarted, onRunComplete });
  callbacksRef.current = { onEngineReady, onHudUpdate, onRunStarted, onRunComplete };

  const initialConfigRef = useRef({
    initialSoundEnabled,
    initialSettings,
    initialAvatarTheme,
    initialLineage,
  });

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const engine = new GameEngine(
      canvas,
      container,
      initialConfigRef.current.initialSoundEnabled,
      initialConfigRef.current.initialSettings,
      initialConfigRef.current.initialAvatarTheme,
      initialConfigRef.current.initialLineage,
      {
        onHudUpdate: (snapshot) => callbacksRef.current.onHudUpdate(snapshot),
        onRunStarted: () => callbacksRef.current.onRunStarted?.(),
        onRunComplete: (summary) => callbacksRef.current.onRunComplete(summary),
      }
    );

    callbacksRef.current.onEngineReady(engine);

    return () => {
      engine.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      className="absolute inset-0 w-full h-full overflow-hidden touch-none select-none bg-[#0B1938]"
    >
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block w-full h-full touch-none select-none"
      />
    </div>
  );
};
