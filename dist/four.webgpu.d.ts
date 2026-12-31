import type { CameraState, RenderState, RendererStats, Scene } from './four.js';

export interface WebGPUEnvironment {
  gpu?: {
    requestAdapter?: (...args: any[]) => Promise<unknown>;
    getPreferredCanvasFormat?: () => string;
  };
}

export declare function resolveBackend(
  opts?: { backend?: 'auto' | 'webgpu' | 'webgl2' },
  env?: WebGPUEnvironment | null,
): 'webgpu' | 'webgl2' | 'none';

export declare class WebGPURenderer {
  private constructor();
  static isSupported(env?: WebGPUEnvironment | null): boolean;
  static create(
    canvas: HTMLCanvasElement,
    opts?: Record<string, unknown>,
    env?: WebGPUEnvironment | null,
  ): Promise<WebGPURenderer>;
  readonly canvas: HTMLCanvasElement;
  readonly backend: 'webgpu';
  readonly stats: RendererStats;
  readonly adapterName: string;
  render(scene: Scene, camera: CameraState, state?: RenderState): void;
  dispose(): void;
}
