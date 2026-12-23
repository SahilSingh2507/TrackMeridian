import React, { useEffect, useRef } from 'react';
import { FeatureVisualKind } from '../ui/FeatureVisualMotion';
import { threeStageManager } from './threeStageManager';

interface Anime3DFeatureStageProps {
  kind: FeatureVisualKind;
  active?: boolean;
  className?: string;
}

export const Anime3DFeatureStage: React.FC<Anime3DFeatureStageProps> = ({
  kind,
  active = true,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageIdRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const id = threeStageManager.register(kind, canvas, active, reduced);
    stageIdRef.current = id;

    const mq =
      typeof window !== 'undefined'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const handleMotion = (e: MediaQueryListEvent) => {
      if (stageIdRef.current !== null) {
        threeStageManager.updateStage(stageIdRef.current, active, e.matches);
      }
    };
    mq?.addEventListener('change', handleMotion);

    return () => {
      mq?.removeEventListener('change', handleMotion);
      if (stageIdRef.current !== null) {
        threeStageManager.unregister(stageIdRef.current);
        stageIdRef.current = null;
      }
    };
  }, [kind]);

  useEffect(() => {
    if (stageIdRef.current === null) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    threeStageManager.updateStage(stageIdRef.current, active, reduced);
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block w-full h-full ${className}`}
    />
  );
};
