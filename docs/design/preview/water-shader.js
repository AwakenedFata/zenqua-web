/* ZenQua Photorealistic Single-Pass Raw WebGL2 Underwater Shader (DEC-024 Option A — Rev 2.1)
 * Optical anatomy calibrated against underwater.avif:
 *  1. Upper ~34%: Glossy underside of sunlit ocean waves (Snell's law refraction, bright silver-white
 *     curved sky-window arcs juxtaposed against deep glossy cobalt total-internal-reflection troughs).
 *  2. Mid ~24%: Luminous sunlit tropical cerulean midwater with feathered diagonal volumetric god rays
 *     and smooth optical horizon scatter (zero hard seam, zero synthetic uniform dust dots).
 *  3. Lower ~42%: Wide-angle 3D receding sunlit coral-sand seabed with Beer-Lambert depth absorption
 *     and dual-scale domain-warped Voronoi caustic filaments, glowing triple-junction hotspots,
 *     conserved shadowed cell bowls, and subtle foreground chromatic dispersion.
 *  4. Interactive: Pointer/touch refraction and concentric surface-to-seabed ripples.
 * Green Computing controls: zero external libraries, 1 draw call (fullscreen triangle),
 * <= 30 FPS cap, DPR <= 1.5, auto-pause offscreen/hidden, prefers-reduced-motion & Hemat Baterai.
 */
(function () {
  'use strict';

  var canvas = document.getElementById('underwater-canvas');
  var hero = document.getElementById('web-landing');
  var statusEl = document.getElementById('shader-status-text');
  var hintEl = document.getElementById('hero-water-hint');
  var toggleBtns = document.querySelectorAll('[data-power-toggle]');
  var reducedMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  var powerSaver = Boolean(reducedMotionQuery.matches);
  var isVisible = true;
  var isTabActive = !document.hidden;
  var rafId = 0;
  var lastFrame = 0;
  var startTime = performance.now();
  var gl = null;
  var program = null;
  var uniforms = null;
  var webglReady = false;

  var pointerX = 0.5;
  var pointerY = 0.5;
  var targetX = 0.5;
  var targetY = 0.5;
  var pointerVel = 0.0;
  var rippleX = 0.5;
  var rippleY = 0.5;
  var rippleTime = -10.0;
  var rippleEnergy = 0.0;

  var VERT_SRC = [
    '#version 300 es',
    'out vec2 vUv;',
    'void main() {',
    '  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);',
    '  vUv = 0.5 * (p + 1.0);',
    '  gl_Position = vec4(p, 0.0, 1.0);',
    '}'
  ].join('\n');

  var FRAG_SRC = [
    '#version 300 es',
    'precision highp float;',
    'in vec2 vUv;',
    'out vec4 outColor;',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'uniform vec2 uPointer;',
    'uniform float uPointerVel;',
    'uniform vec2 uRipplePos;',
    'uniform float uRippleAge;',
    'uniform float uRippleEnergy;',
    '',
    'vec2 hash22(vec2 p) {',
    '  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));',
    '  p3 += dot(p3, p3.yzx + 33.33);',
    '  return fract((p3.xx + p3.yz) * p3.zy);',
    '}',
    '',
    'float hash21(vec2 p) {',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    '',
    'float vnoise(vec2 p) {',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  vec2 u = f * f * (3.0 - 2.0 * f);',
    '  return mix(',
    '    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),',
    '    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),',
    '    u.y',
    '  );',
    '}',
    '',
    'float fbm3(vec2 p) {',
    '  float v = 0.0;',
    '  float a = 0.52;',
    '  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);',
    '  for (int i = 0; i < 3; i++) {',
    '    v += a * (vnoise(p) - 0.5);',
    '    p = m * p * 2.04 + vec2(13.1, 7.7);',
    '    a *= 0.5;',
    '  }',
    '  return v;',
    '}',
    '',
    '// Sharp multi-directional ocean surface swells + capillary ripples for glossy Snell underside',
    'float surfaceHeight(vec2 p, float t) {',
    '  vec2 w = vec2(',
    '    sin(p.y * 0.9 + t * 0.55) * 0.25,',
    '    cos(p.x * 0.8 - t * 0.48) * 0.25',
    '  );',
    '  vec2 q = p + w;',
    '  float h = 0.0;',
    '  // Peaked trochoidal swells create curved liquid-lens rings when viewed from below',
    '  float w1 = 0.5 + 0.5 * sin(dot(q, vec2(1.45, 0.92)) + t * 1.15);',
    '  float w2 = 0.5 + 0.5 * sin(dot(q, vec2(-1.28, 1.56)) - t * 0.95);',
    '  float w3 = 0.5 + 0.5 * sin(dot(q, vec2(2.35, -1.75)) + t * 1.48);',
    '  float w4 = 0.5 + 0.5 * sin(dot(q, vec2(-2.85, -1.90)) - t * 1.32);',
    '  h += (pow(w1, 1.65) - 0.45) * 0.42;',
    '  h += (pow(w2, 1.55) - 0.45) * 0.34;',
    '  h += (pow(w3, 1.75) - 0.45) * 0.19;',
    '  h += (pow(w4, 1.60) - 0.45) * 0.14;',
    '  // Crisp capillary surface ripples',
    '  h += fbm3(q * 2.15 + vec2(t * 0.42, -t * 0.31)) * 0.36;',
    '  h += (vnoise(q * 6.2 - vec2(t * 0.85, t * 0.62)) - 0.5) * 0.12;',
    '  return h;',
    '}',
    '',
    '// True Voronoi cellular edge distance (returns x = edge distance, y = cell interior distance)',
    'vec2 voronoiCaustic(vec2 x, float t) {',
    '  vec2 n = floor(x);',
    '  vec2 f = fract(x);',
    '  vec2 mr = vec2(0.0);',
    '  float md = 8.0;',
    '  for (int j = -1; j <= 1; j++) {',
    '    for (int i = -1; i <= 1; i++) {',
    '      vec2 g = vec2(float(i), float(j));',
    '      vec2 o = hash22(n + g);',
    '      o = 0.5 + 0.45 * sin(t * 0.78 + 6.2831 * o);',
    '      vec2 r = g + o - f;',
    '      float d = dot(r, r);',
    '      if (d < md) { md = d; mr = r; }',
    '    }',
    '  }',
    '  float edge = 8.0;',
    '  float secondEdge = 8.0;',
    '  for (int j = -1; j <= 1; j++) {',
    '    for (int i = -1; i <= 1; i++) {',
    '      vec2 g = vec2(float(i), float(j));',
    '      vec2 o = hash22(n + g);',
    '      o = 0.5 + 0.45 * sin(t * 0.78 + 6.2831 * o);',
    '      vec2 r = g + o - f;',
    '      vec2 diff = r - mr;',
    '      if (dot(diff, diff) > 0.0001) {',
    '        float ed = dot(0.5 * (mr + r), normalize(diff));',
    '        if (ed < edge) {',
    '          secondEdge = edge;',
    '          edge = ed;',
    '        } else if (ed < secondEdge) {',
    '          secondEdge = ed;',
    '        }',
    '      }',
    '    }',
    '  }',
    '  // secondEdge close to edge identifies bright triple-junction caustic nodes',
    '  return vec2(edge, secondEdge);',
    '}',
    '',
    '// Domain-warped filamentary caustic light intensity + glowing junction hotspots',
    'vec2 evaluateCaustics(vec2 p, float t) {',
    '  // Multi-scale organic wavy fluid warp turns Voronoi edges into natural curving sunlit ribbons',
    '  vec2 warp = vec2(',
    '    sin(p.y * 1.25 + t * 0.52) * 0.34 + cos(p.x * 0.95 - t * 0.41) * 0.22 + fbm3(p * 1.15 + t * 0.14) * 0.32,',
    '    cos(p.x * 1.18 - t * 0.47) * 0.34 + sin(p.y * 1.02 + t * 0.36) * 0.22 + fbm3(p * 1.15 - t * 0.12 + 5.2) * 0.32',
    '  );',
    '  vec2 v1 = voronoiCaustic(p + warp, t);',
    '  // Razor-thin optical filament core + soft luminous bloom halo',
    '  float core1 = pow(0.024 / (v1.x + 0.024), 1.95);',
    '  float halo1 = exp(-v1.x * 7.8) * 0.46;',
    '  float node1 = exp(-(v1.x + v1.y) * 5.0) * 1.05;',
    '',
    '  // Secondary counter-drifting harmonic web for natural overlapping water lenses',
    '  mat2 rot = mat2(0.82, -0.57, 0.57, 0.82);',
    '  vec2 v2 = voronoiCaustic(rot * (p * 1.56 - warp * 0.72) + vec2(3.7, -2.1), t * 1.12 + 2.4);',
    '  float core2 = pow(0.021 / (v2.x + 0.021), 1.95);',
    '  float halo2 = exp(-v2.x * 8.4) * 0.34;',
    '  float node2 = exp(-(v2.x + v2.y) * 5.6) * 0.72;',
    '',
    '  // Total focused caustic radiance (x) and cell-interior shadow mask (y)',
    '  float intensity = core1 * 0.90 + halo1 + node1 + (core2 * 0.48 + halo2 + node2) * 0.76 + core1 * core2 * 0.95;',
    '  float bowlShadow = smoothstep(0.02, 0.44, v1.x);',
    '  return vec2(clamp(intensity, 0.0, 2.3), bowlShadow);',
    '}',
    '',
    'void main() {',
    '  float aspect = uRes.x / max(uRes.y, 1.0);',
    '  float t = uTime * 0.68;',
    '  vec2 uv = vUv;',
    '',
    '  // Interactive pointer wake & concentric click ripple refraction',
    '  vec2 dPtr = (uv - uPointer) * vec2(aspect, 1.0);',
    '  float ptrLen = length(dPtr);',
    '  float ptrRing = sin(ptrLen * 22.0 - t * 3.4) * exp(-ptrLen * 4.5) * (0.003 + 0.013 * uPointerVel);',
    '  vec2 ptrDir = dPtr / (ptrLen + 0.07);',
    '',
    '  vec2 dRip = (uv - uRipplePos) * vec2(aspect, 1.0);',
    '  float ripLen = length(dRip);',
    '  float ripWave = sin(ripLen * 30.0 - uRippleAge * 5.6) * exp(-ripLen * 2.8) * exp(-uRippleAge * 0.95);',
    '  vec2 ripDir = dRip / (ripLen + 0.05);',
    '',
    '  vec2 distort = ptrDir * ptrRing + ripDir * ripWave * 0.022 * uRippleEnergy;',
    '  // Gentle ambient submerged current distortion',
    '  distort.x += sin(uv.y * 5.2 + t * 0.85) * 0.0028;',
    '  distort.y += cos(uv.x * 4.6 - t * 0.68) * 0.0024;',
    '',
    '  // Wide-angle underwater camera lens with subtle realistic optical barrel curvature',
    '  vec2 centered = uv + distort - vec2(0.5, 0.54);',
    '  float r2 = dot(centered, centered);',
    '  vec2 lensP = centered * (1.0 + 0.14 * r2) * vec2(aspect, 1.0);',
    '  vec3 rd = normalize(vec3(lensP.x, lensP.y + sin(t * 0.32) * 0.006, 0.88));',
    '',
    '  // Luminous tropical shallow-ocean water volume (matches underwater.avif midwater band)',
    '  vec3 deepFlank = vec3(0.105, 0.455, 0.745);',
    '  vec3 midCerulean = vec3(0.145, 0.560, 0.810);',
    '  vec3 brightAqua = vec3(0.205, 0.675, 0.870);',
    '  float centerGlow = exp(-pow((uv.x - 0.52) * 1.35, 2.0));',
    '  vec3 waterFog = mix(deepFlank, midCerulean, 0.45 + 0.55 * centerGlow);',
    '  waterFog = mix(waterFog, brightAqua, smoothstep(-0.35, 0.28, rd.y) * 0.55);',
    '  vec3 col = waterFog;',
    '',
    '  // Sun overhead-center-right illuminating both Snell window and diagonal god rays',
    '  vec3 sunDir = normalize(vec3(0.14, 0.94, 0.31));',
    '',
    '  // 1) UPPER HEMISPHERE: Glossy ocean surface underside with Snell window & internal reflection',
    '  if (rd.y > 0.008) {',
    '    float ceilT = 1.28 / rd.y;',
    '    vec2 sPos = rd.xz * ceilT + vec2(t * 0.18, t * 0.14) + distort * 7.5;',
    '    float eps = 0.042;',
    '    float h0 = surfaceHeight(sPos, t);',
    '    float hx = surfaceHeight(sPos + vec2(eps, 0.0), t);',
    '    float hz = surfaceHeight(sPos + vec2(0.0, eps), t);',
    '    // Strong slope normals produce authentic glossy curved wave rings',
    '    vec3 n = normalize(vec3((h0 - hx) * 2.25, -eps * 1.15, (h0 - hz) * 2.25));',
    '',
    '    // Snell refraction (water n=1.333 -> air n=1.0) vs. Total Internal Reflection',
    '    vec3 refracted = refract(rd, -n, 1.333);',
    '    float isTIR = step(length(refracted), 0.001);',
    '    float ndotv = clamp(dot(-rd, -n), 0.0, 1.0);',
    '    // Fresnel reflection intensifies at grazing wave slopes',
    '    float fresnel = pow(1.0 - ndotv, 2.8);',
    '',
    '    // Total Internal Reflection color: rich glossy deep-cobalt wave undersides & sunlit cyan rims',
    '    vec3 reflDir = reflect(rd, n);',
    '    float troughShade = smoothstep(-0.55, 0.35, h0);',
    '    vec3 tirDark = vec3(0.055, 0.365, 0.675);',
    '    vec3 tirBright = vec3(0.195, 0.670, 0.875);',
    '    vec3 tirCol = mix(tirDark, tirBright, troughShade * 0.72 + clamp(reflDir.y * 0.4 + 0.3, 0.0, 1.0) * 0.28);',
    '',
    '    // Transmitted Snell window sky + razor-bright sunlit liquid-mercury crest rings',
    '    float sunAlign = clamp(dot(normalize(refracted + vec3(0.0, 0.001, 0.0)), sunDir), 0.0, 1.0);',
    '    float skyGlow = smoothstep(0.15, 0.92, sunAlign) * (1.0 - isTIR);',
    '    float liquidArc = smoothstep(0.54, 0.90, abs(dot(n.xz, normalize(rd.xz + 0.001))) * 1.35 + h0 * 0.45);',
    '    float glitter = pow(clamp(dot(reflect(rd, n), sunDir), 0.0, 1.0), 18.0) * 1.35;',
    '    float microGlint = pow(clamp(dot(reflect(rd, n), normalize(vec3(-0.22, 0.92, 0.32))), 0.0, 1.0), 28.0) * 0.85;',
    '',
    '    vec3 skyTint = vec3(0.380, 0.815, 0.945);',
    '    vec3 mercuryWhite = vec3(0.955, 0.992, 1.000);',
    '    vec3 transCol = mix(skyTint, mercuryWhite, clamp(pow(skyGlow, 1.8) * 0.75 + liquidArc * 0.55, 0.0, 1.0));',
    '',
    '    vec3 surfCol = mix(transCol, tirCol, clamp(isTIR * 0.76 + fresnel * 0.55, 0.0, 0.92));',
    '    // Crisp silver-white refractive wave crests directly adjacent to dark glossy troughs',
    '    float crestHighlight = clamp(glitter + microGlint + liquidArc * (1.0 - isTIR) * 0.65, 0.0, 1.0);',
    '    surfCol = mix(surfCol, mercuryWhite, crestHighlight * smoothstep(0.05, 0.35, rd.y));',
    '    // Overhead Snell bright sunlit window lift near top-center',
    '    float snellLift = smoothstep(0.14, 0.52, rd.y) * exp(-pow((uv.x - 0.52) * 1.25, 2.0));',
    '    surfCol += vec3(0.10, 0.16, 0.18) * snellLift;',
    '',
    '    // Distance fade into midwater cerulean horizon (smooth, zero hard line)',
    '    float ceilFog = exp(-ceilT * 0.165);',
    '    float ceilMask = clamp(ceilFog * smoothstep(0.008, 0.11, rd.y), 0.0, 1.0);',
    '    col = mix(col, surfCol, ceilMask);',
    '  }',
    '',
    '  // 2) LOWER HEMISPHERE: Bright sunlit tropical sand + incandescent Voronoi caustic web',
    '  if (rd.y < -0.008) {',
    '    float floorT = 1.48 / (-rd.y);',
    '    vec2 fPos = rd.xz * floorT + vec2(0.0, t * 0.04) + distort * 5.2;',
    '',
    '    // Bright sunlit coral-sand base with natural current-sculpted sand ripples & fine grain',
    '    float sandRipple = sin(fPos.y * 4.4 + sin(fPos.x * 1.6) * 0.9 + fbm3(fPos * 1.4) * 1.4) * 0.06;',
    '    float sandGrain = (vnoise(fPos * 11.5) - 0.5) * 0.055 + fbm3(fPos * 2.2) * 0.07;',
    '    vec3 rawSand = vec3(0.89, 0.93, 0.91) + (sandRipple + sandGrain) * vec3(0.24, 0.25, 0.22);',
    '',
    '    // Foreground chromatic RGB dispersion across curved Voronoi caustic filaments',
    '    float fgFactor = exp(-floorT * 0.21);',
    '    float disp = 0.024 * fgFactor;',
    '    vec2 cPos = fPos * 0.84;',
    '    vec2 cR = evaluateCaustics(cPos + vec2(disp, disp * 0.45), t);',
    '    vec2 cG = evaluateCaustics(cPos, t);',
    '    vec2 cB = evaluateCaustics(cPos - vec2(disp, -disp * 0.45), t);',
    '    vec3 causticLight = vec3(cR.x * 1.04, cG.x * 1.01, cB.x * 0.97);',
    '    float bowlShadow = cG.y;',
    '',
    '    // Sunlight conservation: slightly shaded cell bowls contrast against blazing caustic filaments',
    '    float sunPool = mix(0.68, 1.02, 1.0 - bowlShadow * 0.55);',
    '    // Overhead solar hotspot pools brighter near bottom-center just like underwater.avif',
    '    float floorSunGlow = 0.82 + 0.34 * exp(-pow((uv.x - 0.48) * 1.45, 2.0)) * fgFactor;',
    '    vec3 litSand = rawSand * sunPool * floorSunGlow;',
    '    litSand += causticLight * vec3(0.92, 0.96, 0.95) * (0.42 + 0.52 * fgFactor);',
    '',
    '    // Physically inspired Beer-Lambert water absorption: red attenuates fastest -> warm sand up close, turquoise mid, cerulean far',
    '    vec3 beerLambert = exp(-max(floorT - 1.5, 0.0) * vec3(0.24, 0.072, 0.032));',
    '    vec3 absorbedFloor = litSand * beerLambert;',
    '    // Add soft sunlit turquoise bounce in mid-distance sand so transition glows like underwater.avif',
    '    absorbedFloor += vec3(0.05, 0.22, 0.30) * (1.0 - beerLambert.r) * exp(-floorT * 0.14);',
    '    absorbedFloor = clamp(absorbedFloor, 0.0, 1.0);',
    '',
    '    float floorFog = exp(-max(floorT - 1.2, 0.0) * 0.175);',
    '    float floorMask = clamp(floorFog * smoothstep(-0.008, -0.095, rd.y), 0.0, 1.0);',
    '    col = mix(col, absorbedFloor, floorMask);',
    '  }',
    '',
    '  // 3) FEATHERED DIAGONAL VOLUMETRIC GOD RAYS radiating softly through midwater',
    '  float rayCoord = (uv.x - 0.52) * 1.15 - (1.0 - uv.y) * 0.26 + distort.x * 2.2;',
    '  float shaftA = pow(0.5 + 0.5 * sin(rayCoord * 10.5 + sin(t * 0.34) * 0.65), 3.4);',
    '  float shaftB = pow(0.5 + 0.5 * sin(rayCoord * 17.5 - t * 0.29 + 1.9), 4.2);',
    '  float shaftC = pow(0.5 + 0.5 * sin(rayCoord * 6.2 + t * 0.18 + 0.6), 2.5);',
    '  float rayEnvelope = smoothstep(0.12, 0.88, uv.y) * smoothstep(1.02, 0.38, uv.y) * exp(-pow((uv.x - 0.50) * 1.15, 2.0));',
    '  float godRays = (shaftA * 0.45 + shaftB * 0.32 + shaftC * 0.23) * rayEnvelope * 0.24;',
    '  col += vec3(0.28, 0.68, 0.82) * godRays;',
    '',
    '  // 4) Interactive click ripple caustic shimmer',
    '  col += vec3(0.42, 0.78, 0.88) * clamp(abs(ripWave) * uRippleEnergy * 0.28, 0.0, 0.22);',
    '',
    '  // 5) Subtle natural wide-angle underwater lens vignette + clean filmic highlight rolloff',
    '  float vig = smoothstep(1.42, 0.22, length((uv - vec2(0.5, 0.50)) * vec2(1.12, 1.0)));',
    '  col *= mix(0.86, 1.0, vig);',
    '  // Gentle highlight compression preserves crisp luminous detail in bright white caustic cores',
    '  col = col / (1.0 + col * 0.12) * 1.12;',
    '',
    '  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
  }

  function setMode(mode) {
    document.body.dataset.waterMode = mode;
  }

  function syncPowerUI() {
    document.body.classList.toggle('power-saver', powerSaver);
    for (var i = 0; i < toggleBtns.length; i++) {
      var btn = toggleBtns[i];
      btn.setAttribute('aria-pressed', powerSaver ? 'true' : 'false');
      var labelSpan = btn.querySelector('[data-power-label]');
      if (labelSpan) {
        labelSpan.textContent = powerSaver ? 'Hemat Baterai: Aktif' : 'Hemat Baterai';
      }
    }
    if (hintEl) {
      hintEl.textContent = powerSaver
        ? 'Mode hemat baterai sedang aktif agar perangkat lebih irit daya. Tanpa alat tambahan, catat angka meteran secara berkala untuk memahami kebiasaan air keluarga dan menemukan lonjakan pemakaian lebih awal.'
        : 'Gerakkan kursor atau sentuh air untuk melihat riak cahaya alami. Tanpa alat tambahan, catat angka meteran secara berkala untuk memahami kebiasaan air keluarga dan menemukan lonjakan pemakaian lebih awal.';
    }
    if (powerSaver) {
      stopLoop();
      setMode(reducedMotionQuery.matches ? 'reduced-motion' : 'power-saver');
      setStatus('Mode hemat baterai aktif: animasi air dimatikan agar perangkat lebih irit daya.');
    } else if (!webglReady) {
      setMode('fallback');
      setStatus('Tampilan air statis aktif pada perangkat ini.');
    } else if (!isVisible || !isTabActive) {
      setMode('paused');
      setStatus('Efek air dijeda otomatis saat Anda melihat data di bawah agar baterai tetap hemat.');
    } else {
      setMode('live');
      setStatus('Efek air aktif dan otomatis berhenti saat Anda menggulir ke catatan air.');
      startLoop();
    }
  }

  function compileShader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  function resize() {
    if (!gl || !canvas || !hero) return;
    var rect = hero.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.max(1, Math.floor(rect.width * dpr));
    var h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  function initWebGL() {
    if (!canvas) return false;
    try {
      gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power',
        preserveDrawingBuffer: false
      });
    } catch (_e) {
      gl = null;
    }
    if (!gl) return false;

    var vs = compileShader(gl.VERTEX_SHADER, VERT_SRC);
    var fs = compileShader(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return false;

    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      program = null;
      return false;
    }

    gl.useProgram(program);
    uniforms = {
      res: gl.getUniformLocation(program, 'uRes'),
      time: gl.getUniformLocation(program, 'uTime'),
      pointer: gl.getUniformLocation(program, 'uPointer'),
      pointerVel: gl.getUniformLocation(program, 'uPointerVel'),
      ripplePos: gl.getUniformLocation(program, 'uRipplePos'),
      rippleAge: gl.getUniformLocation(program, 'uRippleAge'),
      rippleEnergy: gl.getUniformLocation(program, 'uRippleEnergy')
    };

    resize();
    return true;
  }

  function renderFrame(now) {
    rafId = 0;
    if (powerSaver || !webglReady || !isVisible || !isTabActive) return;

    if (now - lastFrame >= 33.0) {
      lastFrame = now;
      var dx = targetX - pointerX;
      var dy = targetY - pointerY;
      pointerX += dx * 0.12;
      pointerY += dy * 0.12;
      pointerVel = Math.min(1.0, pointerVel * 0.88 + Math.hypot(dx, dy) * 3.5);

      var t = (now - startTime) * 0.001;
      var age = Math.max(0.0, t - rippleTime);

      gl.uniform2f(uniforms.res, canvas.width, canvas.height);
      gl.uniform1f(uniforms.time, t);
      gl.uniform2f(uniforms.pointer, pointerX, pointerY);
      gl.uniform1f(uniforms.pointerVel, pointerVel);
      gl.uniform2f(uniforms.ripplePos, rippleX, rippleY);
      gl.uniform1f(uniforms.rippleAge, age);
      gl.uniform1f(uniforms.rippleEnergy, age < 4.0 ? rippleEnergy : 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    rafId = window.requestAnimationFrame(renderFrame);
  }

  function startLoop() {
    if (!rafId && !powerSaver && webglReady && isVisible && isTabActive) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function bindEvents() {
    for (var i = 0; i < toggleBtns.length; i++) {
      toggleBtns[i].addEventListener('click', function () {
        powerSaver = !powerSaver;
        syncPowerUI();
      });
    }

    if (hero) {
      hero.addEventListener('pointermove', function (ev) {
        if (powerSaver) return;
        var rect = hero.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        targetX = (ev.clientX - rect.left) / rect.width;
        targetY = 1.0 - (ev.clientY - rect.top) / rect.height;
      }, { passive: true });

      hero.addEventListener('pointerdown', function (ev) {
        if (powerSaver) return;
        var rect = hero.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        rippleX = (ev.clientX - rect.left) / rect.width;
        rippleY = 1.0 - (ev.clientY - rect.top) / rect.height;
        rippleTime = (performance.now() - startTime) * 0.001;
        rippleEnergy = 1.0;
      }, { passive: true });
    }

    window.addEventListener('resize', resize, { passive: true });

    document.addEventListener('visibilitychange', function () {
      isTabActive = !document.hidden;
      if (!isTabActive) stopLoop();
      syncPowerUI();
    });

    if ('IntersectionObserver' in window && hero) {
      var io = new IntersectionObserver(function (entries) {
        isVisible = Boolean(entries[0] && entries[0].isIntersecting);
        if (!isVisible) stopLoop();
        syncPowerUI();
      }, { threshold: 0.02 });
      io.observe(hero);
    }

    if (canvas) {
      canvas.addEventListener('webglcontextlost', function (e) {
        e.preventDefault();
        stopLoop();
        webglReady = false;
        syncPowerUI();
      });
    }

    window.addEventListener('pagehide', function () {
      stopLoop();
      if (gl && program) {
        gl.deleteProgram(program);
        program = null;
      }
    });
  }

  webglReady = initWebGL();
  bindEvents();
  syncPowerUI();
})();
