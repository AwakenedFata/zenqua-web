'use client';

import { useEffect, useRef } from 'react';
import { useAuth } from '../../lib/auth-context';
import { mountUnderwaterShader, type UnderwaterController } from './water-shader';

/**
 * Single root-mounted fixed WebGL2 underwater backdrop shared across all Web routes
 * (DEC-024 Second Amendment: avoids route-change shader recompilation & stutter).
 */
export function UnderwaterBackdrop() {
  const { powerSaver, waterMode, setWaterMode } = useAuth();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<UnderwaterController | null>(null);
  const initialPowerSaverRef = useRef(powerSaver);
  const setWaterModeRef = useRef(setWaterMode);

  useEffect(() => {
    setWaterModeRef.current = setWaterMode;
  }, [setWaterMode]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctrl = mountUnderwaterShader(
      canvas,
      container,
      initialPowerSaverRef.current,
      (nextMode) => {
        setWaterModeRef.current(nextMode);
      },
    );
    controllerRef.current = ctrl;

    return () => {
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setPowerSaver(powerSaver);
  }, [powerSaver]);

  return (
    <div
      ref={containerRef}
      data-water-mode={waterMode}
      className="underwater-fixed-backdrop no-print"
      aria-hidden="true"
    >
      <div className="underwater-fallback" />
      <canvas ref={canvasRef} className="underwater-canvas" />
    </div>
  );
}
