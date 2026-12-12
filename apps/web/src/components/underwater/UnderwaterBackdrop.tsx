'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../../lib/auth-context';
import {
  mountUnderwaterShader,
  type UnderwaterController,
  type UnderwaterMode,
} from './water-shader';

interface UnderwaterBackdropProps {
  children: ReactNode;
  variant?: 'landing' | 'auth';
  onModeChange?: (mode: UnderwaterMode) => void;
}

export function UnderwaterBackdrop({
  children,
  variant = 'landing',
  onModeChange,
}: UnderwaterBackdropProps) {
  const { powerSaver } = useAuth();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<UnderwaterController | null>(null);
  const onModeChangeRef = useRef(onModeChange);
  const [mode, setMode] = useState<UnderwaterMode>('fallback');

  useEffect(() => {
    onModeChangeRef.current = onModeChange;
  }, [onModeChange]);

  const initialPowerSaverRef = useRef(powerSaver);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctrl = mountUnderwaterShader(
      canvas,
      container,
      initialPowerSaverRef.current,
      (nextMode) => {
        setMode(nextMode);
        onModeChangeRef.current?.(nextMode);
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
      data-water-mode={mode}
      className={variant === 'auth' ? 'underwater-stage underwater-stage-auth' : 'underwater-stage'}
    >
      <div className="underwater-fallback" aria-hidden="true" />
      <canvas ref={canvasRef} className="underwater-canvas" aria-hidden="true" />
      <div className="underwater-content">{children}</div>
    </div>
  );
}
