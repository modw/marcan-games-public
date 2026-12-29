import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import './studioSplash.css';

export const STUDIO_SPLASH_BG_HEX = '#040711';
export const STUDIO_SPLASH_HOLD_MS = 2150;
export const STUDIO_SPLASH_REDUCED_HOLD_MS = 950;
export const STUDIO_SPLASH_FADE_MS = 450;
export const STUDIO_SPLASH_SKIP_GRACE_MS = 250;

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

export const DEFAULT_STUDIO_SPLASH_PALETTE = Object.freeze({
  bgDark: '#040711',
  bgLift: '#0a1228',
  colorA: '#1cf0b2',
  colorB: '#8f4cff',
  colorC: '#ff3d8b',
});

export const STUDIO_SPLASH_PALETTE_PRESETS = Object.freeze({
  astral: DEFAULT_STUDIO_SPLASH_PALETTE,
  ember: Object.freeze({
    bgDark: '#0c0608',
    bgLift: '#231019',
    colorA: '#ffb84d',
    colorB: '#ff5268',
    colorC: '#8f4cff',
  }),
  emerald: Object.freeze({
    bgDark: '#030b09',
    bgLift: '#0a211c',
    colorA: '#2df2b5',
    colorB: '#16a4d8',
    colorC: '#a2f56c',
  }),
  noir: Object.freeze({
    bgDark: '#06070a',
    bgLift: '#141821',
    colorA: '#d9e3f0',
    colorB: '#7a8ba6',
    colorC: '#4d5b73',
  }),
  simetra: Object.freeze({
    bgDark: '#080A11',
    bgLift: '#0E121E',
    colorA: '#47EBC9',
    colorB: '#4787EB',
    colorC: '#EB4773',
  }),
});

export interface StudioSplashProps {
  /** Programmatically trigger the exit fade (e.g., on Android hardware back button). */
  dismissRequested?: boolean;
  /** Fired when the exit fade begins (ideal moment to cross-fade native status bar / theme-color). */
  onExitStart?: () => void;
  /** Fired once the exit fade finishes so the parent can unmount the splash. */
  onComplete: () => void;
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
  /** Optional extra CSS class name on the root element. */
  className?: string;
}

const BESPOKE_A =
  'M 29 0 H 49 L 78 54 H 60.75 L 55.1 43.5 H 28.6 L 34 33.5 H 49.7 L 39 13.6 L 17.25 54 H 0 Z';

const DEFAULT_BG_DARK: readonly [number, number, number] = [0x04 / 255, 0x07 / 255, 0x11 / 255];
const DEFAULT_BG_LIFT: readonly [number, number, number] = [0x0a / 255, 0x12 / 255, 0x28 / 255];
const DEFAULT_COLOR_A: readonly [number, number, number] = [0x1c / 255, 0xf0 / 255, 0xb2 / 255];
const DEFAULT_COLOR_B: readonly [number, number, number] = [0x8f / 255, 0x4c / 255, 0xff / 255];
const DEFAULT_COLOR_C: readonly [number, number, number] = [0xff / 255, 0x3d / 255, 0x8b / 255];

const DEFAULT_LIGHT = 0.76;
const DEFAULT_GRAIN = 0.18;

const VERT_SRC = `
  attribute vec2 aPos;
  void main() {
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FRAG_SRC = `
  precision highp float;

  uniform vec2 uRes;
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uLight;
  uniform float uGrain;
  uniform float uGrainSeed;
  uniform float uBloom;
  uniform vec3 uBgDark;
  uniform vec3 uBgLift;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = rot * p * 2.02 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / max(uRes, vec2(1.0));
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

    vec2 par = uPointer * vec2(0.08, 0.06);
    float t = uTime * 0.075;

    float liftMask = smoothstep(1.35, 0.08, length(p - vec2(0.22, 0.14) - par));
    vec3 col = mix(uBgDark, uBgLift, liftMask * 0.85);

    vec2 np = (p - par * 0.55) * 1.18;
    vec2 q = vec2(
      fbm(np + vec2(0.0, t * 0.85)),
      fbm(np + vec2(4.2, -t * 0.62))
    );
    vec2 r = vec2(
      fbm(np + 1.95 * q + vec2(1.7 + t * 0.45, 9.2)),
      fbm(np + 1.95 * q + vec2(8.3, 2.8 - t * 0.52))
    );
    float warp = fbm(np + 1.75 * r + vec2(t * 0.18, -t * 0.14));

    vec2 leakAOrigin = vec2(0.46 * aspect, 0.24) + par * 0.42;
    float dA = length((p - leakAOrigin) * vec2(0.68, 1.08));
    float maskA = smoothstep(1.38, 0.14, dA);
    float ribbonA = smoothstep(0.18, 0.84, warp) * maskA;

    vec2 leakBOrigin = vec2(0.22 * aspect, -0.08) - par * 0.30;
    float dB = length((p - leakBOrigin) * vec2(0.82, 1.12));
    float maskB = smoothstep(1.22, 0.16, dB);
    float ribbonB = smoothstep(0.24, 0.86, q.x * 0.65 + r.y * 0.35) * maskB;

    vec2 leakCOrigin = vec2(-0.48 * aspect, -0.34) + par * 0.26;
    float dC = length((p - leakCOrigin) * vec2(0.88, 1.05));
    float maskC = smoothstep(1.06, 0.12, dC);
    float ribbonC = smoothstep(0.22, 0.88, r.x * 0.58 + warp * 0.42) * maskC;

    float strength = 0.28 + uLight * 0.88;
    vec3 leakLight = vec3(0.0);
    leakLight += uColorA * pow(max(ribbonA, 0.0), 1.38) * 0.92;
    leakLight += uColorB * pow(max(ribbonB, 0.0), 1.48) * 0.80;
    leakLight += uColorC * pow(max(ribbonC, 0.0), 1.55) * 0.72;

    float upperLeftShadow = smoothstep(0.15, 0.95, length(p - vec2(-0.52 * aspect, 0.44)));
    leakLight *= mix(0.26, 1.0, upperLeftShadow);

    float centerGlow = exp(-dot(p * vec2(0.95, 2.35), p * vec2(0.95, 2.35)) * 2.2);
    vec3 bloomTint = mix(uColorA, uColorB, clamp(uv.x, 0.0, 1.0));
    col += leakLight * strength;
    col += bloomTint * centerGlow * uBloom * (0.35 + uLight * 0.65) * 0.46;

    col = col / (vec3(1.0) + col * 0.26);

    float vig = smoothstep(1.42, 0.28, length(vec2((uv.x - 0.5) * 1.18, (uv.y - 0.5) * 1.05)));
    col *= mix(0.46, 1.0, vig);

    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float midWeight = 0.35 + 0.65 * (1.0 - abs(luma * 2.0 - 1.0));
    float n1 = hash21(gl_FragCoord.xy + vec2(uGrainSeed * 17.3, uGrainSeed * 41.7));
    float n2 = hash21(gl_FragCoord.xy * 1.13 + vec2(uGrainSeed * 31.1, uGrainSeed * 11.9));
    float grain = ((n1 + n2) * 0.5 - 0.5) * 0.18;
    col += vec3(grain) * uGrain * midWeight;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

interface SplashUniforms {
  res: WebGLUniformLocation | null;
  time: WebGLUniformLocation | null;
  pointer: WebGLUniformLocation | null;
  light: WebGLUniformLocation | null;
  grain: WebGLUniformLocation | null;
  grainSeed: WebGLUniformLocation | null;
  bloom: WebGLUniformLocation | null;
  bgDark: WebGLUniformLocation | null;
  bgLift: WebGLUniformLocation | null;
  colorA: WebGLUniformLocation | null;
  colorB: WebGLUniformLocation | null;
  colorC: WebGLUniformLocation | null;
}

interface ResolvedPalette {
  bgDark: Float32Array;
  bgLift: Float32Array;
  colorA: Float32Array;
  colorB: Float32Array;
  colorC: Float32Array;
  bgHex: string;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function parseNormalizedRgb(
  input: StudioSplashColorInput | undefined,
  fallback: readonly [number, number, number],
): Float32Array {
  if (!input) {
    return new Float32Array(fallback);
  }
  if (typeof input === 'string') {
    const clean = input.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      const r = parseInt(clean[0] + clean[0], 16) / 255;
      const g = parseInt(clean[1] + clean[1], 16) / 255;
      const b = parseInt(clean[2] + clean[2], 16) / 255;
      return new Float32Array([r, g, b]);
    }
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      const r = parseInt(clean.slice(0, 2), 16) / 255;
      const g = parseInt(clean.slice(2, 4), 16) / 255;
      const b = parseInt(clean.slice(4, 6), 16) / 255;
      return new Float32Array([r, g, b]);
    }
    return new Float32Array(fallback);
  }
  const scale = input[0] > 1 || input[1] > 1 || input[2] > 1 ? 1 / 255 : 1;
  return new Float32Array([
    clamp01(input[0] * scale),
    clamp01(input[1] * scale),
    clamp01(input[2] * scale),
  ]);
}

function rgbToCss(vec: Float32Array, alpha = 1): string {
  const r = Math.round(clamp01(vec[0]) * 255);
  const g = Math.round(clamp01(vec[1]) * 255);
  const b = Math.round(clamp01(vec[2]) * 255);
  return `rgba(${r}, ${g}, ${b}, ${clamp01(alpha)})`;
}

function rgbToHex(vec: Float32Array): string {
  const toHex = (c: number) =>
    Math.round(clamp01(c) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(vec[0])}${toHex(vec[1])}${toHex(vec[2])}`;
}

function resolvePalette(palette?: StudioSplashPalette): ResolvedPalette {
  const bgDark = parseNormalizedRgb(palette?.bgDark, DEFAULT_BG_DARK);
  const bgLift = parseNormalizedRgb(palette?.bgLift, DEFAULT_BG_LIFT);
  const colorA = parseNormalizedRgb(palette?.colorA, DEFAULT_COLOR_A);
  const colorB = parseNormalizedRgb(palette?.colorB, DEFAULT_COLOR_B);
  const colorC = parseNormalizedRgb(palette?.colorC, DEFAULT_COLOR_C);
  return {
    bgDark,
    bgLift,
    colorA,
    colorB,
    colorC,
    bgHex: rgbToHex(bgDark),
  };
}

function getPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function renderFallback2d(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bloom: number,
  light: number,
  palette: ResolvedPalette,
): void {
  if (
    typeof ctx.createRadialGradient !== 'function' ||
    typeof ctx.fillRect !== 'function'
  ) {
    return;
  }

  ctx.globalCompositeOperation = 'source-over';
  const maxDim = Math.max(w, h, 1);
  const base = ctx.createRadialGradient(w * 0.66, h * 0.28, 0, w * 0.5, h * 0.5, maxDim * 0.85);
  base.addColorStop(0, rgbToCss(palette.bgLift, 1));
  base.addColorStop(1, rgbToCss(palette.bgDark, 1));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'screen';
  const glowA = ctx.createRadialGradient(w * 0.78, h * 0.24, 0, w * 0.78, h * 0.24, maxDim * 0.65);
  glowA.addColorStop(0, rgbToCss(palette.colorA, 0.36 * light + bloom * 0.14));
  glowA.addColorStop(1, rgbToCss(palette.colorA, 0));
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, w, h);

  const glowB = ctx.createRadialGradient(w * 0.18, h * 0.84, 0, w * 0.18, h * 0.84, maxDim * 0.55);
  glowB.addColorStop(0, rgbToCss(palette.colorC, 0.32 * light));
  glowB.addColorStop(1, rgbToCss(palette.colorC, 0));
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

export function StudioSplash({
  dismissRequested = false,
  onExitStart,
  onComplete,
  caption = 'GAMES',
  ariaLabel = 'Marcan Games',
  palette,
  light = DEFAULT_LIGHT,
  grain = DEFAULT_GRAIN,
  holdMs = STUDIO_SPLASH_HOLD_MS,
  reducedHoldMs = STUDIO_SPLASH_REDUCED_HOLD_MS,
  fadeMs = STUDIO_SPLASH_FADE_MS,
  skipGraceMs = STUDIO_SPLASH_SKIP_GRACE_MS,
  skippable = true,
  interactiveParallax = false,
  contained = false,
  className,
}: StudioSplashProps) {
  const [exiting, setExiting] = useState(false);

  const rawId = useId();
  const gradientId = useMemo(
    () => `studioSplashWordmarkShade-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`,
    [rawId],
  );

  const resolvedPalette = useMemo(() => resolvePalette(palette), [palette]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const exitStartedRef = useRef(false);
  const mountedAtRef = useRef<number>(Date.now());
  const holdTimerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const pointerTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const renderConfigRef = useRef({
    palette: resolvedPalette,
    light,
    grain,
    interactiveParallax,
  });
  renderConfigRef.current = {
    palette: resolvedPalette,
    light,
    grain,
    interactiveParallax,
  };

  const onExitStartRef = useRef(onExitStart);
  const onCompleteRef = useRef(onComplete);
  onExitStartRef.current = onExitStart;
  onCompleteRef.current = onComplete;

  const beginExit = useCallback(() => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setExiting(true);
    onExitStartRef.current?.();
    fadeTimerRef.current = window.setTimeout(() => {
      fadeTimerRef.current = null;
      onCompleteRef.current();
    }, fadeMs);
  }, [fadeMs]);

  const handleSkip = useCallback(() => {
    if (!skippable) return;
    if (Date.now() - mountedAtRef.current < skipGraceMs) {
      return;
    }
    beginExit();
  }, [beginExit, skippable, skipGraceMs]);

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!interactiveParallax) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = 1 - ((event.clientY - rect.top) / rect.height) * 2;
      pointerTargetRef.current = {
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
      };
    },
    [interactiveParallax],
  );

  useEffect(() => {
    if (dismissRequested) {
      beginExit();
    }
  }, [dismissRequested, beginExit]);

  useEffect(() => {
    mountedAtRef.current = Date.now();
    const reducedMotion = getPrefersReducedMotion();
    const activeHoldMs = reducedMotion ? reducedHoldMs : holdMs;

    if (activeHoldMs !== null && Number.isFinite(activeHoldMs) && activeHoldMs >= 0) {
      holdTimerRef.current = window.setTimeout(() => {
        holdTimerRef.current = null;
        beginExit();
      }, activeHoldMs);
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!skippable) return;
      if (event.key === 'Enter' || event.key === 'Escape' || event.key === ' ') {
        if (Date.now() - mountedAtRef.current < skipGraceMs) {
          return;
        }
        event.preventDefault();
        beginExit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
    };
  }, [beginExit, holdMs, reducedHoldMs, skippable, skipGraceMs]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = getPrefersReducedMotion();
    let gl: WebGLRenderingContext | null = null;
    let fallbackCtx: CanvasRenderingContext2D | null = null;
    let uniforms: SplashUniforms | null = null;
    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;

    try {
      const rawGl =
        canvas.getContext('webgl', {
          antialias: false,
          depth: false,
          stencil: false,
          alpha: false,
        }) ||
        canvas.getContext('experimental-webgl', {
          antialias: false,
          depth: false,
          stencil: false,
          alpha: false,
        });

      if (rawGl && typeof (rawGl as Partial<WebGLRenderingContext>).createShader === 'function') {
        const candidate = rawGl as WebGLRenderingContext;
        const vs = compileShader(candidate, candidate.VERTEX_SHADER, VERT_SRC);
        const fs = compileShader(candidate, candidate.FRAGMENT_SHADER, FRAG_SRC);
        if (vs && fs) {
          const prog = candidate.createProgram();
          if (prog) {
            candidate.attachShader(prog, vs);
            candidate.attachShader(prog, fs);
            candidate.linkProgram(prog);
            if (candidate.getProgramParameter(prog, candidate.LINK_STATUS)) {
              candidate.useProgram(prog);
              const quad = candidate.createBuffer();
              candidate.bindBuffer(candidate.ARRAY_BUFFER, quad);
              candidate.bufferData(
                candidate.ARRAY_BUFFER,
                new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
                candidate.STATIC_DRAW,
              );
              const aPos = candidate.getAttribLocation(prog, 'aPos');
              candidate.enableVertexAttribArray(aPos);
              candidate.vertexAttribPointer(aPos, 2, candidate.FLOAT, false, 0, 0);

              gl = candidate;
              program = prog;
              buffer = quad;
              uniforms = {
                res: candidate.getUniformLocation(prog, 'uRes'),
                time: candidate.getUniformLocation(prog, 'uTime'),
                pointer: candidate.getUniformLocation(prog, 'uPointer'),
                light: candidate.getUniformLocation(prog, 'uLight'),
                grain: candidate.getUniformLocation(prog, 'uGrain'),
                grainSeed: candidate.getUniformLocation(prog, 'uGrainSeed'),
                bloom: candidate.getUniformLocation(prog, 'uBloom'),
                bgDark: candidate.getUniformLocation(prog, 'uBgDark'),
                bgLift: candidate.getUniformLocation(prog, 'uBgLift'),
                colorA: candidate.getUniformLocation(prog, 'uColorA'),
                colorB: candidate.getUniformLocation(prog, 'uColorB'),
                colorC: candidate.getUniformLocation(prog, 'uColorC'),
              };
            }
          }
          candidate.deleteShader(vs);
          candidate.deleteShader(fs);
        }
      }
    } catch {
      gl = null;
    }

    if (!gl) {
      try {
        fallbackCtx = canvas.getContext('2d', { alpha: false });
      } catch {
        fallbackCtx = null;
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width || window.innerWidth || 1));
      const height = Math.max(1, Math.round(rect.height || window.innerHeight || 1));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      if (gl) {
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
    };

    resize();
    window.addEventListener('resize', resize);

    const startTime = performance.now();
    let grainSeed = 1.0;
    let lastGrainTick = 0;
    let pointerX = 0;
    let pointerY = 0;
    let rafId = 0;
    let disposed = false;

    const drawFrame = (now: number) => {
      if (disposed) return;

      const cfg = renderConfigRef.current;
      const t = reducedMotion ? 2.6 : now * 0.001;
      const introAge = reducedMotion ? 5.0 : Math.max(0, (now - startTime) * 0.001);
      const bloom = reducedMotion
        ? 0.08
        : 0.08 + 0.68 * Math.exp(-Math.pow((introAge - 0.65) / 0.42, 2));

      if (!reducedMotion && now - lastGrainTick >= 72) {
        lastGrainTick = now;
        grainSeed = (grainSeed + 1.37) % 97.0;
      }

      if (cfg.interactiveParallax && !reducedMotion) {
        pointerX += (pointerTargetRef.current.x - pointerX) * 0.08;
        pointerY += (pointerTargetRef.current.y - pointerY) * 0.08;
      } else {
        pointerX = 0;
        pointerY = 0;
      }

      if (gl && uniforms) {
        gl.uniform2f(uniforms.res, canvas.width, canvas.height);
        gl.uniform1f(uniforms.time, t);
        gl.uniform2f(uniforms.pointer, pointerX, pointerY);
        gl.uniform1f(uniforms.light, cfg.light);
        gl.uniform1f(uniforms.grain, cfg.grain);
        gl.uniform1f(uniforms.grainSeed, grainSeed);
        gl.uniform1f(uniforms.bloom, bloom);
        gl.uniform3fv(uniforms.bgDark, cfg.palette.bgDark);
        gl.uniform3fv(uniforms.bgLift, cfg.palette.bgLift);
        gl.uniform3fv(uniforms.colorA, cfg.palette.colorA);
        gl.uniform3fv(uniforms.colorB, cfg.palette.colorB);
        gl.uniform3fv(uniforms.colorC, cfg.palette.colorC);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else if (fallbackCtx) {
        renderFallback2d(
          fallbackCtx,
          canvas.width,
          canvas.height,
          bloom,
          cfg.light,
          cfg.palette,
        );
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(startTime);

    return () => {
      disposed = true;
      window.removeEventListener('resize', resize);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      if (gl) {
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    };
  }, []);

  const rootClassName = [
    'studio-splash',
    contained ? 'studio-splash--contained' : '',
    exiting ? 'studio-splash--exiting' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const rootStyle = useMemo(
    () =>
      ({
        '--studio-splash-bg': resolvedPalette.bgHex,
        '--studio-splash-fade-ms': `${fadeMs}ms`,
      }) as CSSProperties,
    [resolvedPalette.bgHex, fadeMs],
  );

  return (
    <div
      className={rootClassName}
      style={rootStyle}
      data-testid="studio-splash"
      role="region"
      aria-label={ariaLabel}
      onPointerDown={handleSkip}
      onPointerMove={interactiveParallax ? handlePointerMove : undefined}
    >
      <canvas ref={canvasRef} className="studio-splash__canvas" aria-hidden="true" />
      <div className="studio-splash__content">
        <svg
          className="studio-splash__wordmark"
          viewBox="-16 -10 534 74"
          fill="none"
          role="img"
          aria-label="MARCAN"
        >
          <defs>
            <linearGradient
              id={gradientId}
              x1="502"
              y1="0"
              x2="0"
              y2="54"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#e9fdf7" />
              <stop offset="48%" stopColor="#f5f3ee" />
              <stop offset="100%" stopColor="#dde2ec" />
            </linearGradient>
          </defs>

          <g transform="translate(0, 27) skewX(-12) translate(0, -27)">
            <g className="studio-splash__half-left">
              <path
                transform="translate(0, 0)"
                d="M 0 0 H 23.5 L 45 30 L 66.5 0 H 90 V 54 H 74.5 V 16.5 L 50.5 49.5 H 39.5 L 15.5 16.5 V 54 H 0 Z"
                fill={`url(#${gradientId})`}
              />
              <path
                transform="translate(95, 0)"
                d={BESPOKE_A}
                fill={`url(#${gradientId})`}
              />
              <path
                transform="translate(180, 0)"
                d="M 0 0 H 54.5 A 17.75 17.75 0 0 1 57.5 35.24 L 74 54 H 55.5 L 40 35.5 H 15.5 V 54 H 0 Z M 15.5 10.5 V 25 H 50 A 7.25 7.25 0 0 0 50 10.5 Z"
                fillRule="evenodd"
                fill={`url(#${gradientId})`}
              />
            </g>

            <g className="studio-splash__half-right">
              <path
                transform="translate(261, 0)"
                d="M 21 -0.8 H 55 A 18.8 17.3 0 0 1 73.8 16.5 H 58.5 A 7 6.3 0 0 0 51.5 10.2 H 24.5 A 9 9 0 0 0 15.5 19.2 V 34.8 A 9 9 0 0 0 24.5 43.8 H 51.5 A 7 6.3 0 0 0 58.5 37.5 H 73.8 A 18.8 17.3 0 0 1 55 54.8 H 21 A 21 21 0 0 1 0 33.8 V 20.2 A 21 21 0 0 1 21 -0.8 Z"
                fill={`url(#${gradientId})`}
              />
              <path
                transform="translate(339, 0)"
                d={BESPOKE_A}
                fill={`url(#${gradientId})`}
              />
              <path
                transform="translate(424, 0)"
                d="M 0 0 H 19 L 62.5 37.5 V 0 H 78 V 54 H 59 L 15.5 16.5 V 54 H 0 Z"
                fill={`url(#${gradientId})`}
              />
            </g>
          </g>
        </svg>

        {caption ? <span className="studio-splash__caption">{caption}</span> : null}
      </div>
    </div>
  );
}
