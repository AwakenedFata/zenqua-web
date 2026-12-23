/**
 * ZenQua Single-Pass Raw WebGL2 Underwater Shader (DEC-024 Second Amendment: <= 8 KB gzipped).
 * Super-optimized mobile/desktop smoothmax optics calibrated to `underwater.avif`:
 *  - Viewport-fixed full-bleed backdrop across the web app (zero route-change WebGL reloads)
 *  - Single-pass analytical trochoidal wave normals (no 3x finite differences or fbm3 loops)
 *  - Single 3x3 F2-F1 cellular caustic web + analytical cross-caustic lattice & edge prism shift
 *  - Frame-rate-independent native VSync animation + adaptive mobile DPR & thermal scaler
 */

const VERT_SRC = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = 0.5 * (p + 1.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform float uPointerVel;
uniform vec2 uRipplePos;
uniform float uRippleAge;
uniform float uRippleEnergy;

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec3 noised(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 du = 6.0 * f * (1.0 - f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  float k1 = b - a;
  float k2 = c - a;
  float k4 = a - b - c + d;
  return vec3(
    a + k1 * u.x + k2 * u.y + k4 * u.x * u.y,
    (k1 + k4 * u.y) * du.x,
    (k2 + k4 * u.x) * du.y
  );
}

// Single-pass analytical trochoidal swells + dual-octave value-noise ripples (exact derivatives, 0 finite-diff loops)
vec3 waveSurface(vec2 p, float t) {
  vec2 q = p + vec2(sin(p.y * 0.9 + t * 0.55), cos(p.x * 0.8 - t * 0.48)) * 0.25;
  float h = 0.0;
  vec2 g = vec2(0.0);

  vec2 k1 = vec2(1.45, 0.92);
  float u1 = dot(q, k1) + t * 1.15;
  float s1 = 0.5 + 0.5 * sin(u1);
  float w1 = s1 * s1;
  h += (w1 - 0.38) * 0.42;
  g += k1 * (s1 * cos(u1) * 0.42);

  vec2 k2 = vec2(-1.28, 1.56);
  float u2 = dot(q, k2) - t * 0.95;
  float s2 = 0.5 + 0.5 * sin(u2);
  float w2 = s2 * s2;
  h += (w2 - 0.38) * 0.34;
  g += k2 * (s2 * cos(u2) * 0.34);

  vec2 k3 = vec2(2.35, -1.75);
  float u3 = dot(q, k3) + t * 1.48;
  float s3 = 0.5 + 0.5 * sin(u3);
  float w3 = s3 * s3;
  h += (w3 - 0.38) * 0.19;
  g += k3 * (s3 * cos(u3) * 0.19);

  vec2 k4 = vec2(-2.85, -1.90);
  float u4 = dot(q, k4) - t * 1.32;
  float s4 = 0.5 + 0.5 * sin(u4);
  float w4 = s4 * s4;
  h += (w4 - 0.38) * 0.14;
  g += k4 * (s4 * cos(u4) * 0.14);

  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  mat2 rotT = mat2(0.80, 0.60, -0.60, 0.80);
  vec2 qp = rot * (q * 2.15 + vec2(t * 0.42, -t * 0.31));
  vec3 n1 = noised(qp);
  vec2 qp2 = rot * (qp * 2.12 + vec2(-t * 0.52, t * 0.38));
  vec3 n2 = noised(qp2);
  vec2 qp3 = rot * (qp2 * 2.02 + vec2(t * 0.64, t * 0.44));
  vec3 n3 = noised(qp3);

  h += (n1.x - 0.5) * 0.22 + (n2.x - 0.5) * 0.11 + (n3.x - 0.5) * 0.058;
  g += rotT * (n1.yz * (0.22 * 2.15))
     + rotT * (rotT * (n2.yz * (0.11 * 4.56)))
     + rotT * (rotT * (rotT * (n3.yz * (0.058 * 9.21))));
  return vec3(h, g.x, g.y);
}

// Single domain-warped 3x3 Voronoi caustic pass + organic value-noise ridge filaments (no sine lattice)
vec4 evaluateCaustics(vec2 p, float t, float fg) {
  vec3 wn = noised(p * 1.12 + vec2(t * 0.14, -t * 0.11));
  vec2 warp = vec2(
    sin(p.y * 1.25 + t * 0.52) * 0.34 + cos(p.x * 0.95 - t * 0.41) * 0.22 + (wn.x - 0.5) * 0.44,
    cos(p.x * 1.18 - t * 0.47) * 0.34 + sin(p.y * 1.02 + t * 0.36) * 0.22 + (noised(p * 1.15 - t * 0.12 + 5.2).x - 0.5) * 0.44
  );
  vec2 x = p + warp;
  vec2 n = floor(x);
  vec2 f = fract(x);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = 0.5 + 0.45 * sin(t * 0.78 + 6.2831 * hash22(n + g));
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }

  float edge = max(0.0, (sqrt(d2) - sqrt(d1)) * 0.72);
  vec2 pSub = mat2(0.82, -0.57, 0.57, 0.82) * (p * 1.72 - warp * 0.72) + vec2(t * 0.21, -t * 0.17);
  float rA = 1.0 - abs(noised(pSub).x * 2.0 - 1.0);
  float rB = 1.0 - abs(noised(pSub * 1.42 + vec2(4.7, -3.1) - t * 0.19).x * 2.0 - 1.0);
  float subFil = (pow(rA, 6.0) + pow(rB, 6.0) * 0.75) * 0.52;

  float shift = 0.015 * fg * sin(x.x * 2.6 + x.y * 2.1);
  float eR = max(edge + shift, 0.0);
  float eB = max(edge - shift, 0.0);
  float cR = pow(0.023 / (eR + 0.023), 1.95) * 0.94 + exp(-eR * 7.8) * 0.45;
  float cG = pow(0.023 / (edge + 0.023), 1.95) * 0.94 + exp(-edge * 7.8) * 0.45;
  float cB = pow(0.023 / (eB + 0.023), 1.95) * 0.94 + exp(-eB * 7.8) * 0.45;
  float node = exp(-sqrt(d2) * 3.1) * 0.62;

  vec3 col = clamp(vec3(cR, cG, cB) + node + subFil + cG * subFil * 0.52, 0.0, 2.25);
  return vec4(col, smoothstep(0.02, 0.46, edge));
}

void main() {
  float aspect = uRes.x / max(uRes.y, 1.0);
  float t = uTime * 0.68;
  vec2 uv = vUv;

  vec2 dPtr = (uv - uPointer) * vec2(aspect, 1.0);
  float ptrLen = length(dPtr);
  float ptrRing = sin(ptrLen * 22.0 - t * 3.4) * exp(-ptrLen * 4.5) * (0.003 + 0.013 * uPointerVel);
  vec2 ptrDir = dPtr / (ptrLen + 0.07);

  vec2 dRip = (uv - uRipplePos) * vec2(aspect, 1.0);
  float ripLen = length(dRip);
  float ripWave = sin(ripLen * 30.0 - uRippleAge * 5.6) * exp(-ripLen * 2.8) * exp(-uRippleAge * 0.95);
  vec2 ripDir = dRip / (ripLen + 0.05);

  vec2 distort = ptrDir * ptrRing + ripDir * ripWave * 0.022 * uRippleEnergy;
  distort.x += sin(uv.y * 5.2 + t * 0.85) * 0.0028;
  distort.y += cos(uv.x * 4.6 - t * 0.68) * 0.0024;

  vec2 centered = uv + distort - vec2(0.5, 0.54);
  vec2 lensP = centered * (1.0 + 0.14 * dot(centered, centered)) * vec2(aspect, 1.0);
  vec3 rd = normalize(vec3(lensP.x, lensP.y + sin(t * 0.32) * 0.006, 0.88));

  float centerGlow = exp(-pow((uv.x - 0.52) * 1.35, 2.0));
  vec3 waterFog = mix(vec3(0.105, 0.455, 0.745), vec3(0.145, 0.560, 0.810), 0.45 + 0.55 * centerGlow);
  waterFog = mix(waterFog, vec3(0.205, 0.675, 0.870), smoothstep(-0.35, 0.28, rd.y) * 0.55);
  vec3 col = waterFog;
  vec3 sunDir = normalize(vec3(0.14, 0.94, 0.31));

  if (rd.y > 0.008) {
    float ceilT = 1.28 / rd.y;
    vec2 sPos = rd.xz * ceilT + vec2(t * 0.18, t * 0.14) + distort * 7.5;
    vec3 ws = waveSurface(sPos, t);
    float h0 = ws.x;
    vec3 n = normalize(vec3(-ws.y * 1.95, -1.0, -ws.z * 1.95));

    vec3 refracted = refract(rd, -n, 1.333);
    float isTIR = step(length(refracted), 0.001);
    float fresnel = pow(1.0 - clamp(dot(-rd, -n), 0.0, 1.0), 2.8);

    vec3 reflDir = reflect(rd, n);
    float troughShade = smoothstep(-0.55, 0.35, h0);
    vec3 tirCol = mix(
      vec3(0.055, 0.365, 0.675),
      vec3(0.195, 0.670, 0.875),
      troughShade * 0.72 + clamp(reflDir.y * 0.4 + 0.3, 0.0, 1.0) * 0.28
    );

    float sunAlign = clamp(dot(normalize(refracted + vec3(0.0, 0.001, 0.0)), sunDir), 0.0, 1.0);
    float skyGlow = smoothstep(0.15, 0.92, sunAlign) * (1.0 - isTIR);
    float liquidArc = smoothstep(0.54, 0.90, abs(dot(n.xz, normalize(rd.xz + 0.001))) * 1.35 + h0 * 0.45);
    float glitter = pow(clamp(dot(reflDir, sunDir), 0.0, 1.0), 18.0) * 1.35;
    float microGlint = pow(clamp(dot(reflDir, normalize(vec3(-0.22, 0.92, 0.32))), 0.0, 1.0), 28.0) * 0.85;

    vec3 mercuryWhite = vec3(0.955, 0.992, 1.000);
    vec3 transCol = mix(vec3(0.380, 0.815, 0.945), mercuryWhite, clamp(pow(skyGlow, 1.8) * 0.75 + liquidArc * 0.55, 0.0, 1.0));
    vec3 surfCol = mix(transCol, tirCol, clamp(isTIR * 0.76 + fresnel * 0.55, 0.0, 0.92));
    float crestHighlight = clamp(glitter + microGlint + liquidArc * (1.0 - isTIR) * 0.65, 0.0, 1.0);
    surfCol = mix(surfCol, mercuryWhite, crestHighlight * smoothstep(0.05, 0.35, rd.y));
    surfCol += vec3(0.10, 0.16, 0.18) * smoothstep(0.14, 0.52, rd.y) * exp(-pow((uv.x - 0.52) * 1.25, 2.0));

    col = mix(col, surfCol, clamp(exp(-ceilT * 0.165) * smoothstep(0.008, 0.11, rd.y), 0.0, 1.0));
  }

  if (rd.y < -0.008) {
    float floorT = 1.48 / (-rd.y);
    vec2 fPos = rd.xz * floorT + vec2(0.0, t * 0.04) + distort * 5.2;
    float sandRipple = sin(fPos.y * 4.4 + sin(fPos.x * 1.6) * 0.9) * 0.062;
    float sandGrain = (noised(fPos * 10.5).x - 0.5) * 0.055;
    vec3 rawSand = vec3(0.89, 0.93, 0.91) + (sandRipple + sandGrain) * vec3(0.24, 0.25, 0.22);

    float fgFactor = exp(-floorT * 0.21);
    vec4 caust = evaluateCaustics(fPos * 0.84, t, fgFactor);
    vec3 causticLight = caust.rgb * vec3(1.03, 1.01, 0.98);

    float sunPool = mix(0.68, 1.02, 1.0 - caust.w * 0.55);
    float floorSunGlow = 0.82 + 0.34 * exp(-pow((uv.x - 0.48) * 1.45, 2.0)) * fgFactor;
    vec3 litSand = rawSand * sunPool * floorSunGlow + causticLight * vec3(0.92, 0.96, 0.95) * (0.42 + 0.52 * fgFactor);

    vec3 beerLambert = exp(-max(floorT - 1.5, 0.0) * vec3(0.24, 0.072, 0.032));
    vec3 absorbedFloor = litSand * beerLambert + vec3(0.05, 0.22, 0.30) * (1.0 - beerLambert.r) * exp(-floorT * 0.14);
    col = mix(col, clamp(absorbedFloor, 0.0, 1.0), clamp(exp(-max(floorT - 1.2, 0.0) * 0.175) * smoothstep(-0.008, -0.095, rd.y), 0.0, 1.0));
  }

  float rayCoord = (uv.x - 0.52) * 1.15 - (1.0 - uv.y) * 0.26 + distort.x * 2.2;
  float shaftA = pow(0.5 + 0.5 * sin(rayCoord * 10.5 + sin(t * 0.34) * 0.65), 3.4);
  float shaftB = pow(0.5 + 0.5 * sin(rayCoord * 17.5 - t * 0.29 + 1.9), 4.2);
  float shaftC = pow(0.5 + 0.5 * sin(rayCoord * 6.2 + t * 0.18 + 0.6), 2.5);
  float rayEnv = smoothstep(0.12, 0.88, uv.y) * smoothstep(1.02, 0.38, uv.y) * exp(-pow((uv.x - 0.50) * 1.15, 2.0));
  col += vec3(0.28, 0.68, 0.82) * (shaftA * 0.45 + shaftB * 0.32 + shaftC * 0.23) * rayEnv * 0.24;
  col += vec3(0.42, 0.78, 0.88) * clamp(abs(ripWave) * uRippleEnergy * 0.28, 0.0, 0.22);

  float vig = smoothstep(1.42, 0.22, length((uv - vec2(0.5, 0.50)) * vec2(1.12, 1.0)));
  col = col * mix(0.86, 1.0, vig);
  col = col / (1.0 + col * 0.12) * 1.12;
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export type UnderwaterMode = 'live' | 'paused' | 'power-saver' | 'fallback';

export interface UnderwaterController {
  setPowerSaver: (enabled: boolean) => void;
  destroy: () => void;
}

export function mountUnderwaterShader(
  canvas: HTMLCanvasElement,
  container: HTMLElement,
  initialPowerSaver: boolean,
  onModeChange?: (mode: UnderwaterMode) => void,
): UnderwaterController {
  let powerSaver = initialPowerSaver;
  let isTabActive = !document.hidden;
  let rafId = 0;
  let lastFrameNow = 0;
  let shaderTime = 0;
  let warmupFrames = 0;
  let slowFrameStreak = 0;
  let resScale = 1.0;

  let pointerX = 0.5;
  let pointerY = 0.5;
  let targetX = 0.5;
  let targetY = 0.5;
  let pointerVel = 0;
  let rippleX = 0.5;
  let rippleY = 0.5;
  let rippleTime = -10;
  let rippleEnergy = 0;

  let gl: WebGL2RenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let webglReady = false;
  let webglAttempted = false;
  let cachedRect: DOMRect | null = null;
  let uniforms: {
    res: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    pointer: WebGLUniformLocation | null;
    pointerVel: WebGLUniformLocation | null;
    ripplePos: WebGLUniformLocation | null;
    rippleAge: WebGLUniformLocation | null;
    rippleEnergy: WebGLUniformLocation | null;
  } | null = null;

  const compile = (ctx: WebGL2RenderingContext, type: number, src: string) => {
    const shader = ctx.createShader(type);
    if (!shader) return null;
    ctx.shaderSource(shader, src);
    ctx.compileShader(shader);
    if (!ctx.getShaderParameter(shader, ctx.COMPILE_STATUS)) {
      ctx.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const refreshRect = () => {
    cachedRect = container.getBoundingClientRect();
    return cachedRect;
  };

  const computeEffectiveDpr = () => {
    const rawDpr = window.devicePixelRatio || 1;
    const isTouchOrNarrow =
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
      window.innerWidth <= 768;
    const baseCap = isTouchOrNarrow ? 1.0 : 1.5;
    return Math.min(rawDpr, baseCap) * resScale;
  };

  const resize = () => {
    const rect = refreshRect();
    if (!gl) return;
    const dpr = computeEffectiveDpr();
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  };

  const ensureWebGL = () => {
    if (webglReady || webglAttempted) return;
    webglAttempted = true;
    try {
      gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power',
        preserveDrawingBuffer: false,
      });
    } catch {
      gl = null;
    }

    if (!gl || gl.isContextLost()) {
      gl = null;
      return;
    }
    const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      gl = null;
      canvas.width = 0;
      canvas.height = 0;
      return;
    }
    const prog = gl.createProgram();
    if (!prog) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl = null;
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      program = prog;
      gl.useProgram(program);
      uniforms = {
        res: gl.getUniformLocation(program, 'uRes'),
        time: gl.getUniformLocation(program, 'uTime'),
        pointer: gl.getUniformLocation(program, 'uPointer'),
        pointerVel: gl.getUniformLocation(program, 'uPointerVel'),
        ripplePos: gl.getUniformLocation(program, 'uRipplePos'),
        rippleAge: gl.getUniformLocation(program, 'uRippleAge'),
        rippleEnergy: gl.getUniformLocation(program, 'uRippleEnergy'),
      };
      webglReady = true;
      resize();
    } else {
      gl.deleteProgram(prog);
      gl = null;
      canvas.width = 0;
      canvas.height = 0;
    }
  };

  const stopLoop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastFrameNow = 0;
  };

  const renderFrame = (now: number) => {
    rafId = 0;
    if (powerSaver || !webglReady || !isTabActive || !gl || !uniforms) return;

    const deltaMs = lastFrameNow > 0 ? Math.min(50, Math.max(1, now - lastFrameNow)) : 16.67;
    lastFrameNow = now;
    const dt = deltaMs * 0.001;
    shaderTime = (shaderTime + dt) % 3600;

    if (warmupFrames < 24) {
      warmupFrames++;
    } else if (resScale > 0.72) {
      slowFrameStreak = deltaMs > 26.0 ? slowFrameStreak + 1 : Math.max(0, slowFrameStreak - 1);
      if (slowFrameStreak >= 18) {
        resScale = 0.72;
        slowFrameStreak = 0;
        resize();
      }
    }

    const follow = 1.0 - Math.exp(-dt * 8.0);
    const dx = targetX - pointerX;
    const dy = targetY - pointerY;
    pointerX += dx * follow;
    pointerY += dy * follow;
    const decay = Math.exp(-dt * 7.5);
    pointerVel = Math.min(1.0, pointerVel * decay + Math.hypot(dx, dy) * 3.5);

    const age = rippleEnergy > 0 ? Math.max(0.0, shaderTime - rippleTime) : 10.0;
    if (age >= 4.0) rippleEnergy = 0;

    gl.uniform2f(uniforms.res, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, shaderTime);
    gl.uniform2f(uniforms.pointer, pointerX, pointerY);
    gl.uniform1f(uniforms.pointerVel, pointerVel);
    gl.uniform2f(uniforms.ripplePos, rippleX, rippleY);
    gl.uniform1f(uniforms.rippleAge, age);
    gl.uniform1f(uniforms.rippleEnergy, rippleEnergy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    rafId = window.requestAnimationFrame(renderFrame);
  };

  const startLoop = () => {
    if (!rafId && !powerSaver && webglReady && isTabActive) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  };

  const syncMode = () => {
    if (powerSaver) {
      stopLoop();
      onModeChange?.('power-saver');
      return;
    }
    ensureWebGL();
    if (!webglReady) {
      stopLoop();
      onModeChange?.('fallback');
    } else if (!isTabActive) {
      stopLoop();
      onModeChange?.('paused');
    } else {
      onModeChange?.('live');
      startLoop();
    }
  };

  const onPointerMove = (ev: PointerEvent) => {
    if (powerSaver || !webglReady) return;
    const rect = cachedRect ?? refreshRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    targetX = (ev.clientX - rect.left) / rect.width;
    targetY = 1.0 - (ev.clientY - rect.top) / rect.height;
  };

  const onPointerDown = (ev: PointerEvent) => {
    if (powerSaver || !webglReady) return;
    const rect = cachedRect ?? refreshRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    rippleX = (ev.clientX - rect.left) / rect.width;
    rippleY = 1.0 - (ev.clientY - rect.top) / rect.height;
    rippleTime = shaderTime;
    rippleEnergy = 1.0;
  };

  const onWindowResize = () => {
    resScale = 1.0;
    warmupFrames = 0;
    slowFrameStreak = 0;
    resize();
  };

  const onVisibility = () => {
    isTabActive = !document.hidden;
    if (!isTabActive) stopLoop();
    syncMode();
  };

  const onContextLost = (ev: Event) => {
    ev.preventDefault();
    stopLoop();
    webglReady = false;
    program = null;
    gl = null;
    canvas.width = 0;
    canvas.height = 0;
    syncMode();
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('resize', onWindowResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onContextLost);

  syncMode();

  return {
    setPowerSaver(enabled: boolean) {
      powerSaver = enabled;
      syncMode();
    },
    destroy() {
      stopLoop();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onWindowResize);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      if (gl) {
        if (program) {
          gl.useProgram(null);
          gl.deleteProgram(program);
          program = null;
        }
        gl = null;
      }
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
