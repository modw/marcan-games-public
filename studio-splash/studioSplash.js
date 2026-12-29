/* global window, document */
/**
 * Framework-agnostic Marcan Games Studio Splash Screen
 * (WebGL domain-warped fBm light leaks + Canvas 2D fallback + split-lock SVG wordmark)
 *
 * Pair with `./studioSplash.css`. Zero runtime dependencies.
 */

export const STUDIO_SPLASH_BG_HEX = '#040711';
export const STUDIO_SPLASH_HOLD_MS = 2150;
export const STUDIO_SPLASH_REDUCED_HOLD_MS = 950;
export const STUDIO_SPLASH_FADE_MS = 450;
export const STUDIO_SPLASH_SKIP_GRACE_MS = 250;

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

const SVG_NS = 'http://www.w3.org/2000/svg';

const BESPOKE_A =
  'M 29 0 H 49 L 78 54 H 60.75 L 55.1 43.5 H 28.6 L 34 33.5 H 49.7 L 39 13.6 L 17.25 54 H 0 Z';

const DEFAULT_BG_DARK = [0x04 / 255, 0x07 / 255, 0x11 / 255];
const DEFAULT_BG_LIFT = [0x0a / 255, 0x12 / 255, 0x28 / 255];
const DEFAULT_COLOR_A = [0x1c / 255, 0xf0 / 255, 0xb2 / 255];
const DEFAULT_COLOR_B = [0x8f / 255, 0x4c / 255, 0xff / 255];
const DEFAULT_COLOR_C = [0xff / 255, 0x3d / 255, 0x8b / 255];

const DEFAULT_LIGHT = 0.76;
const DEFAULT_GRAIN = 0.18;

let nextGradientInstanceId = 1;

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

function clamp01(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function parseNormalizedRgb(input, fallback) {
  if (!input) {
    return new Float32Array(fallback);
  }
  if (typeof input === 'string') {
    const clean = input.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      return new Float32Array([
        parseInt(clean[0] + clean[0], 16) / 255,
        parseInt(clean[1] + clean[1], 16) / 255,
        parseInt(clean[2] + clean[2], 16) / 255,
      ]);
    }
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      return new Float32Array([
        parseInt(clean.slice(0, 2), 16) / 255,
        parseInt(clean.slice(2, 4), 16) / 255,
        parseInt(clean.slice(4, 6), 16) / 255,
      ]);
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

function rgbToCss(vec, alpha = 1) {
  const r = Math.round(clamp01(vec[0]) * 255);
  const g = Math.round(clamp01(vec[1]) * 255);
  const b = Math.round(clamp01(vec[2]) * 255);
  return `rgba(${r}, ${g}, ${b}, ${clamp01(alpha)})`;
}

function rgbToHex(vec) {
  const toHex = (c) =>
    Math.round(clamp01(c) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(vec[0])}${toHex(vec[1])}${toHex(vec[2])}`;
}

function resolvePalette(palette) {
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

function getPrefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function compileShader(gl, type, source) {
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

function renderFallback2d(ctx, w, h, bloom, light, palette) {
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

function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

/**
 * Builds the bespoke skewed geometric `MARCAN` SVG wordmark element with
 * `.studio-splash__half-left` and `.studio-splash__half-right` animated groups.
 */
export function createMarcanWordmarkSvg(options = {}) {
  const gradientId =
    options.gradientId || `studioSplashWordmarkShade-${nextGradientInstanceId++}`;
  const fillRef = `url(#${gradientId})`;

  const svg = createSvgElement('svg', {
    class: options.className || 'studio-splash__wordmark',
    viewBox: '-16 -10 534 74',
    fill: 'none',
    role: 'img',
    'aria-label': 'MARCAN',
  });

  const defs = createSvgElement('defs');
  const gradient = createSvgElement('linearGradient', {
    id: gradientId,
    x1: '502',
    y1: '0',
    x2: '0',
    y2: '54',
    gradientUnits: 'userSpaceOnUse',
  });
  gradient.appendChild(
    createSvgElement('stop', { offset: '0%', 'stop-color': '#e9fdf7' }),
  );
  gradient.appendChild(
    createSvgElement('stop', { offset: '48%', 'stop-color': '#f5f3ee' }),
  );
  gradient.appendChild(
    createSvgElement('stop', { offset: '100%', 'stop-color': '#dde2ec' }),
  );
  defs.appendChild(gradient);
  svg.appendChild(defs);

  const skewGroup = createSvgElement('g', {
    transform: 'translate(0, 27) skewX(-12) translate(0, -27)',
  });

  const leftHalf = createSvgElement('g', { class: 'studio-splash__half-left' });
  leftHalf.appendChild(
    createSvgElement('path', {
      transform: 'translate(0, 0)',
      d: 'M 0 0 H 23.5 L 45 30 L 66.5 0 H 90 V 54 H 74.5 V 16.5 L 50.5 49.5 H 39.5 L 15.5 16.5 V 54 H 0 Z',
      fill: fillRef,
    }),
  );
  leftHalf.appendChild(
    createSvgElement('path', {
      transform: 'translate(95, 0)',
      d: BESPOKE_A,
      fill: fillRef,
    }),
  );
  leftHalf.appendChild(
    createSvgElement('path', {
      transform: 'translate(180, 0)',
      d: 'M 0 0 H 54.5 A 17.75 17.75 0 0 1 57.5 35.24 L 74 54 H 55.5 L 40 35.5 H 15.5 V 54 H 0 Z M 15.5 10.5 V 25 H 50 A 7.25 7.25 0 0 0 50 10.5 Z',
      'fill-rule': 'evenodd',
      fill: fillRef,
    }),
  );

  const rightHalf = createSvgElement('g', { class: 'studio-splash__half-right' });
  rightHalf.appendChild(
    createSvgElement('path', {
      transform: 'translate(261, 0)',
      d: 'M 21 -0.8 H 55 A 18.8 17.3 0 0 1 73.8 16.5 H 58.5 A 7 6.3 0 0 0 51.5 10.2 H 24.5 A 9 9 0 0 0 15.5 19.2 V 34.8 A 9 9 0 0 0 24.5 43.8 H 51.5 A 7 6.3 0 0 0 58.5 37.5 H 73.8 A 18.8 17.3 0 0 1 55 54.8 H 21 A 21 21 0 0 1 0 33.8 V 20.2 A 21 21 0 0 1 21 -0.8 Z',
      fill: fillRef,
    }),
  );
  rightHalf.appendChild(
    createSvgElement('path', {
      transform: 'translate(339, 0)',
      d: BESPOKE_A,
      fill: fillRef,
    }),
  );
  rightHalf.appendChild(
    createSvgElement('path', {
      transform: 'translate(424, 0)',
      d: 'M 0 0 H 19 L 62.5 37.5 V 0 H 78 V 54 H 59 L 15.5 16.5 V 54 H 0 Z',
      fill: fillRef,
    }),
  );

  skewGroup.appendChild(leftHalf);
  skewGroup.appendChild(rightHalf);
  svg.appendChild(skewGroup);

  return svg;
}

/**
 * Starts the Marcan Games WebGL light-leak background (with automatic Canvas 2D fallback)
 * on an existing `<canvas>` element.
 */
export function startStudioSplashCanvas(canvas, initialOptions = {}) {
  let config = {
    palette: resolvePalette(initialOptions.palette),
    light: initialOptions.light ?? DEFAULT_LIGHT,
    grain: initialOptions.grain ?? DEFAULT_GRAIN,
    interactiveParallax: Boolean(initialOptions.interactiveParallax),
  };

  const reducedMotion =
    initialOptions.reducedMotion ?? getPrefersReducedMotion();

  let gl = null;
  let fallbackCtx = null;
  let uniforms = null;
  let program = null;
  let buffer = null;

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

    if (rawGl && typeof rawGl.createShader === 'function') {
      const vs = compileShader(rawGl, rawGl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(rawGl, rawGl.FRAGMENT_SHADER, FRAG_SRC);
      if (vs && fs) {
        const prog = rawGl.createProgram();
        if (prog) {
          rawGl.attachShader(prog, vs);
          rawGl.attachShader(prog, fs);
          rawGl.linkProgram(prog);
          if (rawGl.getProgramParameter(prog, rawGl.LINK_STATUS)) {
            rawGl.useProgram(prog);
            const quad = rawGl.createBuffer();
            rawGl.bindBuffer(rawGl.ARRAY_BUFFER, quad);
            rawGl.bufferData(
              rawGl.ARRAY_BUFFER,
              new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
              rawGl.STATIC_DRAW,
            );
            const aPos = rawGl.getAttribLocation(prog, 'aPos');
            rawGl.enableVertexAttribArray(aPos);
            rawGl.vertexAttribPointer(aPos, 2, rawGl.FLOAT, false, 0, 0);

            gl = rawGl;
            program = prog;
            buffer = quad;
            uniforms = {
              res: rawGl.getUniformLocation(prog, 'uRes'),
              time: rawGl.getUniformLocation(prog, 'uTime'),
              pointer: rawGl.getUniformLocation(prog, 'uPointer'),
              light: rawGl.getUniformLocation(prog, 'uLight'),
              grain: rawGl.getUniformLocation(prog, 'uGrain'),
              grainSeed: rawGl.getUniformLocation(prog, 'uGrainSeed'),
              bloom: rawGl.getUniformLocation(prog, 'uBloom'),
              bgDark: rawGl.getUniformLocation(prog, 'uBgDark'),
              bgLift: rawGl.getUniformLocation(prog, 'uBgLift'),
              colorA: rawGl.getUniformLocation(prog, 'uColorA'),
              colorB: rawGl.getUniformLocation(prog, 'uColorB'),
              colorC: rawGl.getUniformLocation(prog, 'uColorC'),
            };
          }
        }
        rawGl.deleteShader(vs);
        rawGl.deleteShader(fs);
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

  let startTime = performance.now();
  let grainSeed = 1.0;
  let lastGrainTick = 0;
  let targetPointerX = 0;
  let targetPointerY = 0;
  let pointerX = 0;
  let pointerY = 0;
  let rafId = 0;
  let disposed = false;

  const drawFrame = (now) => {
    if (disposed) return;

    const t = reducedMotion ? 2.6 : now * 0.001;
    const introAge = reducedMotion ? 5.0 : Math.max(0, (now - startTime) * 0.001);
    const bloom = reducedMotion
      ? 0.08
      : 0.08 + 0.68 * Math.exp(-Math.pow((introAge - 0.65) / 0.42, 2));

    if (!reducedMotion && now - lastGrainTick >= 72) {
      lastGrainTick = now;
      grainSeed = (grainSeed + 1.37) % 97.0;
    }

    if (config.interactiveParallax && !reducedMotion) {
      pointerX += (targetPointerX - pointerX) * 0.08;
      pointerY += (targetPointerY - pointerY) * 0.08;
    } else {
      pointerX = 0;
      pointerY = 0;
    }

    if (gl && uniforms) {
      gl.uniform2f(uniforms.res, canvas.width, canvas.height);
      gl.uniform1f(uniforms.time, t);
      gl.uniform2f(uniforms.pointer, pointerX, pointerY);
      gl.uniform1f(uniforms.light, config.light);
      gl.uniform1f(uniforms.grain, config.grain);
      gl.uniform1f(uniforms.grainSeed, grainSeed);
      gl.uniform1f(uniforms.bloom, bloom);
      gl.uniform3fv(uniforms.bgDark, config.palette.bgDark);
      gl.uniform3fv(uniforms.bgLift, config.palette.bgLift);
      gl.uniform3fv(uniforms.colorA, config.palette.colorA);
      gl.uniform3fv(uniforms.colorB, config.palette.colorB);
      gl.uniform3fv(uniforms.colorC, config.palette.colorC);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (fallbackCtx) {
      renderFallback2d(
        fallbackCtx,
        canvas.width,
        canvas.height,
        bloom,
        config.light,
        config.palette,
      );
    }

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(drawFrame);
    }
  };

  drawFrame(startTime);

  return {
    setPointer(nx, ny) {
      targetPointerX = Math.max(-1, Math.min(1, nx));
      targetPointerY = Math.max(-1, Math.min(1, ny));
    },
    resetBloom() {
      startTime = performance.now();
      if (reducedMotion) {
        drawFrame(startTime);
      }
    },
    updateOptions(next = {}) {
      config = {
        palette:
          next.palette !== undefined ? resolvePalette(next.palette) : config.palette,
        light: next.light ?? config.light,
        grain: next.grain ?? config.grain,
        interactiveParallax:
          next.interactiveParallax !== undefined
            ? Boolean(next.interactiveParallax)
            : config.interactiveParallax,
      };
      if (reducedMotion) {
        drawFrame(performance.now());
      }
    },
    getResolvedBackgroundHex() {
      return config.palette.bgHex;
    },
    destroy() {
      if (disposed) return;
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
    },
  };
}

/**
 * Mounts the full Marcan Games studio splash overlay into `options.target` (defaults to `document.body`).
 * Automatically unmounts after the hold + fade sequence completes unless `autoRemove: false` is set.
 */
export function mountStudioSplash(options = {}) {
  const target = options.target || document.body;
  const caption = options.caption !== undefined ? options.caption : 'GAMES';
  const ariaLabel = options.ariaLabel || 'Marcan Games';
  const fadeMs = options.fadeMs ?? STUDIO_SPLASH_FADE_MS;
  const holdMs =
    options.holdMs !== undefined ? options.holdMs : STUDIO_SPLASH_HOLD_MS;
  const reducedHoldMs =
    options.reducedHoldMs !== undefined
      ? options.reducedHoldMs
      : STUDIO_SPLASH_REDUCED_HOLD_MS;
  const skipGraceMs = options.skipGraceMs ?? STUDIO_SPLASH_SKIP_GRACE_MS;
  const skippable = options.skippable !== undefined ? Boolean(options.skippable) : true;
  const contained = Boolean(options.contained);
  const autoRemove =
    options.autoRemove !== undefined ? Boolean(options.autoRemove) : true;
  let interactiveParallax = Boolean(options.interactiveParallax);

  const root = document.createElement('div');
  root.className = [
    'studio-splash',
    contained ? 'studio-splash--contained' : '',
    options.className || '',
  ]
    .filter(Boolean)
    .join(' ');
  root.dataset.testid = 'studio-splash';
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', ariaLabel);
  root.style.setProperty('--studio-splash-fade-ms', `${fadeMs}ms`);

  const canvas = document.createElement('canvas');
  canvas.className = 'studio-splash__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  root.appendChild(canvas);

  const content = document.createElement('div');
  content.className = 'studio-splash__content';
  content.appendChild(createMarcanWordmarkSvg());

  let captionEl = null;
  if (caption) {
    captionEl = document.createElement('span');
    captionEl.className = 'studio-splash__caption';
    captionEl.textContent = caption;
    content.appendChild(captionEl);
  }
  root.appendChild(content);
  target.appendChild(root);

  const renderer = startStudioSplashCanvas(canvas, {
    palette: options.palette,
    light: options.light,
    grain: options.grain,
    interactiveParallax,
  });
  root.style.setProperty('--studio-splash-bg', renderer.getResolvedBackgroundHex());

  let mountedAt = Date.now();
  let exitStarted = false;
  let destroyed = false;
  let holdTimer = null;
  let fadeTimer = null;

  const clearTimers = () => {
    if (holdTimer !== null) {
      window.clearTimeout(holdTimer);
      holdTimer = null;
    }
    if (fadeTimer !== null) {
      window.clearTimeout(fadeTimer);
      fadeTimer = null;
    }
  };

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    clearTimers();
    window.removeEventListener('keydown', handleKeyDown);
    root.removeEventListener('pointerdown', handlePointerDown);
    root.removeEventListener('pointermove', handlePointerMove);
    renderer.destroy();
    root.remove();
  };

  const beginExit = () => {
    if (exitStarted || destroyed) return;
    exitStarted = true;
    if (holdTimer !== null) {
      window.clearTimeout(holdTimer);
      holdTimer = null;
    }
    root.classList.add('studio-splash--exiting');
    options.onExitStart?.();
    fadeTimer = window.setTimeout(() => {
      fadeTimer = null;
      options.onComplete?.();
      if (autoRemove) {
        destroy();
      }
    }, fadeMs);
  };

  const scheduleHold = (customHoldMs) => {
    if (holdTimer !== null) {
      window.clearTimeout(holdTimer);
      holdTimer = null;
    }
    const reducedMotion = getPrefersReducedMotion();
    const activeHold =
      customHoldMs !== undefined
        ? customHoldMs
        : reducedMotion
          ? reducedHoldMs
          : holdMs;

    if (activeHold !== null && Number.isFinite(activeHold) && activeHold >= 0) {
      holdTimer = window.setTimeout(() => {
        holdTimer = null;
        beginExit();
      }, activeHold);
    }
  };

  const handlePointerDown = () => {
    if (!skippable) return;
    if (Date.now() - mountedAt < skipGraceMs) return;
    beginExit();
  };

  const handlePointerMove = (event) => {
    if (!interactiveParallax) return;
    const rect = root.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((event.clientY - rect.top) / rect.height) * 2;
    renderer.setPointer(nx, ny);
  };

  const handleKeyDown = (event) => {
    if (!skippable || exitStarted || destroyed) return;
    if (event.key === 'Enter' || event.key === 'Escape' || event.key === ' ') {
      if (Date.now() - mountedAt < skipGraceMs) return;
      event.preventDefault();
      beginExit();
    }
  };

  root.addEventListener('pointerdown', handlePointerDown);
  root.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('keydown', handleKeyDown);
  scheduleHold();

  return {
    element: root,
    dismiss() {
      beginExit();
    },
    replay(replayOptions = {}) {
      if (destroyed) return;
      clearTimers();
      exitStarted = false;
      mountedAt = Date.now();
      root.classList.remove('studio-splash--exiting');

      // Re-trigger CSS split-lock and caption keyframe animations
      content.replaceChildren(createMarcanWordmarkSvg());
      const nextCaption =
        replayOptions.caption !== undefined ? replayOptions.caption : caption;
      if (nextCaption) {
        captionEl = document.createElement('span');
        captionEl.className = 'studio-splash__caption';
        captionEl.textContent = nextCaption;
        content.appendChild(captionEl);
      }

      renderer.resetBloom();
      scheduleHold(replayOptions.holdMs);
    },
    updateOptions(next = {}) {
      if (destroyed) return;
      if (next.interactiveParallax !== undefined) {
        interactiveParallax = Boolean(next.interactiveParallax);
      }
      renderer.updateOptions(next);
      root.style.setProperty(
        '--studio-splash-bg',
        renderer.getResolvedBackgroundHex(),
      );
      if (next.holdMs !== undefined) {
        scheduleHold(next.holdMs);
      }
    },
    destroy,
  };
}
