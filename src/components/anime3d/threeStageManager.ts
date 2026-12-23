import * as THREE from 'three';
import { FeatureVisualKind } from '../ui/FeatureVisualMotion';
import { createFeatureEnvironment, FeatureSceneInstance } from './animeEnvironments';

interface RegisteredStage {
  id: number;
  kind: FeatureVisualKind;
  canvas: HTMLCanvasElement;
  env: FeatureSceneInstance;
  active: boolean;
  reducedMotion: boolean;
  renderedStatic: boolean;
}

class ThreeStageManager {
  private renderer: THREE.WebGLRenderer | null = null;
  private webglFailed = false;
  private stages = new Map<number, RegisteredStage>();
  private nextId = 1;
  private rafId = 0;
  private startTime = performance.now();

  private ensureRenderer(): THREE.WebGLRenderer | null {
    if (this.webglFailed || typeof document === 'undefined') return null;
    if (this.renderer) return this.renderer;

    try {
      const glCanvas = document.createElement('canvas');
      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer = renderer;
      return renderer;
    } catch {
      this.webglFailed = true;
      return null;
    }
  }

  public register(
    kind: FeatureVisualKind,
    canvas: HTMLCanvasElement,
    active: boolean,
    reducedMotion: boolean
  ): number {
    const id = this.nextId++;
    const env = createFeatureEnvironment(kind);
    this.stages.set(id, {
      id,
      kind,
      canvas,
      env,
      active,
      reducedMotion,
      renderedStatic: false,
    });
    this.ensureLoop();
    return id;
  }

  public updateStage(id: number, active: boolean, reducedMotion: boolean): void {
    const stage = this.stages.get(id);
    if (!stage) return;
    stage.active = active;
    stage.reducedMotion = reducedMotion;
    if (active) stage.renderedStatic = false;
    this.ensureLoop();
  }

  public unregister(id: number): void {
    const stage = this.stages.get(id);
    if (!stage) return;
    stage.env.dispose();
    this.stages.delete(id);
    if (this.stages.size === 0 && this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private renderStage(stage: RegisteredStage, tSec: number): void {
    const renderer = this.ensureRenderer();
    if (!renderer) return;

    const target = stage.canvas;
    const parent = target.parentElement;
    const cssW = parent?.clientWidth || target.clientWidth || 360;
    const cssH = parent?.clientHeight || target.clientHeight || 170;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pw = Math.max(1, Math.floor(cssW * dpr));
    const ph = Math.max(1, Math.floor(cssH * dpr));

    if (target.width !== pw || target.height !== ph) {
      target.width = pw;
      target.height = ph;
    }

    const currentSize = renderer.getSize(new THREE.Vector2());
    if (currentSize.x !== pw || currentSize.y !== ph) {
      renderer.setSize(pw, ph, false);
    }

    stage.env.camera.aspect = pw / ph;
    stage.env.camera.updateProjectionMatrix();
    stage.env.update(tSec);

    renderer.render(stage.env.scene, stage.env.camera);

    const ctx2d = target.getContext('2d');
    if (ctx2d) {
      ctx2d.clearRect(0, 0, pw, ph);
      ctx2d.drawImage(renderer.domElement, 0, 0, pw, ph);
    }
  }

  private ensureLoop(): void {
    if (this.rafId || this.stages.size === 0 || this.webglFailed) return;
    const tick = (now: number) => {
      if (this.stages.size === 0) {
        this.rafId = 0;
        return;
      }

      if (typeof document !== 'undefined' && !document.hidden) {
        const tSec = (now - this.startTime) / 1000;
        for (const stage of this.stages.values()) {
          if (!stage.active) continue;
          if (stage.reducedMotion && stage.renderedStatic) continue;
          this.renderStage(stage, stage.reducedMotion ? 1.2 : tSec);
          if (stage.reducedMotion) stage.renderedStatic = true;
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}

export const threeStageManager = new ThreeStageManager();
