/**
 * ZenQua Single-Pass Raw WebGL2 Underwater Shader (DEC-024 Amended: <= 8 KB gzipped).
 * Optical anatomy calibrated to `underwater.avif`:
 *  - Upper ~34%: Glossy underside of sunlit ocean waves (Snell's law + TIR cobalt troughs)
 *  - Mid ~24%: Luminous cerulean midwater with feathered diagonal volumetric god rays
 *  - Lower ~42%: Receding sunlit coral-sand seabed with Beer-Lambert depth absorption
 *    and dual-scale domain-warped Voronoi caustic filaments + chromatic dispersion
 *  - Interactive pointer wake & click ripple refraction; capped <= 30 FPS & DPR <= 1.5.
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

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * (vnoise(p) - 0.5);
    p = m * p * 2.04 + vec2(13.1, 7.7);
    a *= 0.5;
  }
  return v;
}

float surfaceHeight(vec2 p, float t) {
  vec2 w = vec2(sin(p.y * 0.9 + t * 0.55) * 0.25, cos(p.x * 0.8 - t * 0.48) * 0.25);
  vec2 q = p + w;
  float w1 = 0.5 + 0.5 * sin(dot(q, vec2(1.45, 0.92)) + t * 1.15);
  float w2 = 0.5 + 0.5 * sin(dot(q, vec2(-1.28, 1.56)) - t * 0.95);
  float w3 = 0.5 + 0.5 * sin(dot(q, vec2(2.35, -1.75)) + t * 1.48);
  float w4 = 0.5 + 0.5 * sin(dot(q, vec2(-2.85, -1.90)) - t * 1.32);
  float h = (pow(w1, 1.65) - 0.45) * 0.42 + (pow(w2, 1.55) - 0.45) * 0.34
          + (pow(w3, 1.75) - 0.45) * 0.19 + (pow(w4, 1.60) - 0.45) * 0.14;
  h += fbm3(q * 2.15 + vec2(t * 0.42, -t * 0.31)) * 0.36;
  h += (vnoise(q * 6.2 - vec2(t * 0.85, t * 0.62)) - 0.5) * 0.12;
  return h;
}

vec2 voronoiCaustic(vec2 x, float t) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  vec2 mr = vec2(0.0);
  float md = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = 0.5 + 0.45 * sin(t * 0.78 + 6.2831 * hash22(n + g));
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < md) { md = d; mr = r; }
    }
  }
  float edge = 8.0;
  float secondEdge = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = 0.5 + 0.45 * sin(t * 0.78 + 6.2831 * hash22(n + g));
      vec2 r = g + o - f;
      vec2 diff = r - mr;
      if (dot(diff, diff) > 0.0001) {
        float ed = dot(0.5 * (mr + r), normalize(diff));
        if (ed < edge) { secondEdge = edge; edge = ed; }
        else if (ed < secondEdge) { secondEdge = ed; }
      }
    }
  }
  return vec2(edge, secondEdge);
}

vec2 evaluateCaustics(vec2 p, float t) {
  vec2 warp = vec2(
    sin(p.y * 1.25 + t * 0.52) * 0.34 + cos(p.x * 0.95 - t * 0.41) * 0.22 + fbm3(p * 1.15 + t * 0.14) * 0.32,
    cos(p.x * 1.18 - t * 0.47) * 0.34 + sin(p.y * 1.02 + t * 0.36) * 0.22 + fbm3(p * 1.15 - t * 0.12 + 5.2) * 0.32
  );
  vec2 v1 = voronoiCaustic(p + warp, t);
  float core1 = pow(0.024 / (v1.x + 0.024), 1.95);
  float halo1 = exp(-v1.x * 7.8) * 0.46;
  float node1 = exp(-(v1.x + v1.y) * 5.0) * 1.05;

  mat2 rot = mat2(0.82, -0.57, 0.57, 0.82);
  vec2 v2 = voronoiCaustic(rot * (p * 1.56 - warp * 0.72) + vec2(3.7, -2.1), t * 1.12 + 2.4);
  float core2 = pow(0.021 / (v2.x + 0.021), 1.95);
  float halo2 = exp(-v2.x * 8.4) * 0.34;
  float node2 = exp(-(v2.x + v2.y) * 5.6) * 0.72;

  float intensity = core1 * 0.90 + halo1 + node1 + (core2 * 0.48 + halo2 + node2) * 0.76 + core1 * core2 * 0.95;
  return vec2(clamp(intensity, 0.0, 2.3), smoothstep(0.02, 0.44, v1.x));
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
    float eps = 0.042;
    float h0 = surfaceHeight(sPos, t);
    float hx = surfaceHeight(sPos + vec2(eps, 0.0), t);
    float hz = surfaceHeight(sPos + vec2(0.0, eps), t);
    vec3 n = normalize(vec3((h0 - hx) * 2.25, -eps * 1.15, (h0 - hz) * 2.25));

    vec3 refracted = refract(rd, -n, 1.333);
    float isTIR = step(length(refracted), 0.001);
    float fresnel = pow(1.0 - clamp(dot(-rd, -n), 0.0, 1.0), 2.8);

    vec3 reflDir = reflect(rd, n);
    float troughShade = smoothstep(-0.55, 0.35, h0);
    vec3 tirCol = mix(vec3(0.055, 0.365, 0.675), vec3(0.195, 0.670, 0.875), troughShade * 0.72 + clamp(reflDir.y * 0.4 + 0.3, 0.0, 1.0) * 0.28);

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
    float sandRipple = sin(fPos.y * 4.4 + sin(fPos.x * 1.6) * 0.9 + fbm3(fPos * 1.4) * 1.4) * 0.06;
    float sandGrain = (vnoise(fPos * 11.5) - 0.5) * 0.055 + fbm3(fPos * 2.2) * 0.07;
    vec3 rawSand = vec3(0.89, 0.93, 0.91) + (sandRipple + sandGrain) * vec3(0.24, 0.25, 0.22);

    float fgFactor = exp(-floorT * 0.21);
    float disp = 0.024 * fgFactor;
    vec2 cPos = fPos * 0.84;
    vec2 cR = evaluateCaustics(cPos + vec2(disp, disp * 0.45), t);
    vec2 cG = evaluateCaustics(cPos, t);
    vec2 cB = evaluateCaustics(cPos - vec2(disp, -disp * 0.45), t);
    vec3 causticLight = vec3(cR.x * 1.04, cG.x * 1.01, cB.x * 0.97);

    float sunPool = mix(0.68, 1.02, 1.0 - cG.y * 0.55);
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
  let isVisible = true;
  let isTabActive = !document.hidden;
  let rafId = 0;
  let lastFrame = -33;
  const startTime = performance.now();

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

  const resize = () => {
    const rect = refreshRect();
    if (!gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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
  };

  const renderFrame = (now: number) => {
    rafId = 0;
    if (powerSaver || !webglReady || !isVisible || !isTabActive || !gl || !uniforms) return;

    if (now - lastFrame >= 33.0) {
      lastFrame = now;
      const dx = targetX - pointerX;
      const dy = targetY - pointerY;
      pointerX += dx * 0.12;
      pointerY += dy * 0.12;
      pointerVel = Math.min(1.0, pointerVel * 0.88 + Math.hypot(dx, dy) * 3.5);

      const elapsed = (now - startTime) * 0.001;
      const age = Math.max(0.0, elapsed - rippleTime);

      gl.uniform2f(uniforms.res, canvas.width, canvas.height);
      gl.uniform1f(uniforms.time, elapsed);
      gl.uniform2f(uniforms.pointer, pointerX, pointerY);
      gl.uniform1f(uniforms.pointerVel, pointerVel);
      gl.uniform2f(uniforms.ripplePos, rippleX, rippleY);
      gl.uniform1f(uniforms.rippleAge, age);
      gl.uniform1f(uniforms.rippleEnergy, age < 4.0 ? rippleEnergy : 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    rafId = window.requestAnimationFrame(renderFrame);
  };

  const startLoop = () => {
    if (!rafId && !powerSaver && webglReady && isVisible && isTabActive) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  };

  const syncMode = () => {
    if (powerSaver) {
      stopLoop();
      onModeChange?.('power-saver');
      return;
    }
    // Lazy GPU/WebGL2 initialization ONLY when Hemat Baterai is off (PERF-W-1)
    ensureWebGL();
    if (!webglReady) {
      stopLoop();
      onModeChange?.('fallback');
    } else if (!isVisible || !isTabActive) {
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
    rippleTime = (performance.now() - startTime) * 0.001;
    rippleEnergy = 1.0;
  };

  const onScroll = () => {
    cachedRect = null;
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

  container.addEventListener('pointermove', onPointerMove, { passive: true });
  container.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onContextLost);

  let io: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (!isVisible) stopLoop();
        syncMode();
      },
      { threshold: 0.02 },
    );
    io.observe(container);
  }

  syncMode();

  return {
    setPowerSaver(enabled: boolean) {
      powerSaver = enabled;
      syncMode();
    },
    destroy() {
      stopLoop();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      io?.disconnect();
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
