export declare const STUDIO_SPLASH_BG_HEX = '#040711';
export declare const STUDIO_SPLASH_HOLD_MS = 2150;
export declare const STUDIO_SPLASH_REDUCED_HOLD_MS = 950;
export declare const STUDIO_SPLASH_FADE_MS = 450;
export declare const STUDIO_SPLASH_SKIP_GRACE_MS = 250;

export type StudioSplashColorInput =
  | string
  | readonly [number, number, number]
  | Float32Array;

export interface StudioSplashPalette {
  bgDark?: StudioSplashColorInput;
  bgLift?: StudioSplashColorInput;
  colorA?: StudioSplashColorInput;
  colorB?: StudioSplashColorInput;
  colorC?: StudioSplashColorInput;
}

export declare const DEFAULT_STUDIO_SPLASH_PALETTE: Readonly<{
  bgDark: string;
  bgLift: string;
  colorA: string;
  colorB: string;
  colorC: string;
}>;

export declare const STUDIO_SPLASH_PALETTE_PRESETS: Readonly<{
  astral: typeof DEFAULT_STUDIO_SPLASH_PALETTE;
  ember: typeof DEFAULT_STUDIO_SPLASH_PALETTE;
  emerald: typeof DEFAULT_STUDIO_SPLASH_PALETTE;
  noir: typeof DEFAULT_STUDIO_SPLASH_PALETTE;
  simetra: typeof DEFAULT_STUDIO_SPLASH_PALETTE;
}>;

export interface CreateMarcanWordmarkOptions {
  gradientId?: string;
  className?: string;
}

export declare function createMarcanWordmarkSvg(
  options?: CreateMarcanWordmarkOptions,
): SVGSVGElement;

export interface StudioSplashCanvasOptions {
  palette?: StudioSplashPalette;
  light?: number;
  grain?: number;
  interactiveParallax?: boolean;
  reducedMotion?: boolean;
}

export interface StudioSplashCanvasHandle {
  setPointer(nx: number, ny: number): void;
  resetBloom(): void;
  updateOptions(next?: StudioSplashCanvasOptions): void;
  getResolvedBackgroundHex(): string;
  destroy(): void;
}

export declare function startStudioSplashCanvas(
  canvas: HTMLCanvasElement,
  initialOptions?: StudioSplashCanvasOptions,
): StudioSplashCanvasHandle;

export interface MountStudioSplashOptions {
  /** Parent container to append `.studio-splash` into. Defaults to `document.body`. */
  target?: HTMLElement;
  /** Fired when the exit fade begins. */
  onExitStart?: () => void;
  /** Fired once the exit fade finishes. */
  onComplete?: () => void;
  /** Subtitle rendered beneath the MARCAN wordmark. Pass `null` or `""` to hide. Defaults to `"GAMES"`. */
  caption?: string | null;
  /** Accessible region label. Defaults to `"Marcan Games"`. */
  ariaLabel?: string;
  /** Custom background and light-leak palette (`#RRGGBB` hex or normalized `[r, g, b]` `0..1` tuples). */
  palette?: StudioSplashPalette;
  /** Light-leak brightness multiplier (`0..1.5`). Defaults to `0.76`. */
  light?: number;
  /** Film grain intensity (`0..1`). Defaults to `0.18`. */
  grain?: number;
  /** Hold duration in ms before exit fade. Pass `null` to hold indefinitely until dismissed. Defaults to `2150`. */
  holdMs?: number | null;
  /** Hold duration in ms when `prefers-reduced-motion: reduce` is enabled. Defaults to `950`. */
  reducedHoldMs?: number | null;
  /** Exit fade duration in ms. Defaults to `450`. */
  fadeMs?: number;
  /** Initial grace window in ms during which taps and keys do not skip. Defaults to `250`. */
  skipGraceMs?: number;
  /** Allow pointer tap or `Enter` / `Escape` / `Space` to skip after `skipGraceMs`. Defaults to `true`. */
  skippable?: boolean;
  /** Enable subtle pointer parallax on the WebGL light leaks. Defaults to `false`. */
  interactiveParallax?: boolean;
  /** Position inside a relative parent container instead of fixed full-viewport. Defaults to `false`. */
  contained?: boolean;
  /** Remove the DOM node automatically once `onComplete` fires. Defaults to `true`. */
  autoRemove?: boolean;
  /** Optional extra CSS class name on the root element. */
  className?: string;
}

export interface StudioSplashReplayOptions {
  caption?: string | null;
  holdMs?: number | null;
}

export interface StudioSplashHandle {
  readonly element: HTMLDivElement;
  dismiss(): void;
  replay(options?: StudioSplashReplayOptions): void;
  updateOptions(
    next?: Partial<
      Pick<
        MountStudioSplashOptions,
        'palette' | 'light' | 'grain' | 'interactiveParallax' | 'holdMs'
      >
    >,
  ): void;
  destroy(): void;
}

export declare function mountStudioSplash(
  options?: MountStudioSplashOptions,
): StudioSplashHandle;
