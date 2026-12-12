#include <flutter/runtime_effect.glsl>

// ZenQua Native Impeller/Skia Underwater Fragment Shader (DEC-024 Option A Amended)
// Optical anatomy calibrated to underwater.avif:
//  - Upper ~34%: Glossy underside of sunlit ocean waves (Snell refraction + TIR cobalt troughs)
//  - Mid ~24%: Cerulean sunlit midwater + feathered diagonal volumetric god rays
//  - Lower ~42%: Sunlit coral-sand seabed with Beer-Lambert depth absorption + Voronoi caustics
//  - Interactive touch ripple uniform; throttled <= 30 FPS & paused on Hemat Baterai / disableAnimations.

uniform vec2 uSize;
uniform float uTime;
uniform vec2 uRipplePos;
uniform float uRippleAge;
uniform float uRippleEnergy;

out vec4 fragColor;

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

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.55;
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 2; i++) {
    v += a * (vnoise(p) - 0.5);
    p = m * p * 2.04 + vec2(13.1, 7.7);
    a *= 0.5;
  }
  return v;
}

float surfaceHeight(vec2 p, float t) {
  vec2 q = p + vec2(sin(p.y * 0.9 + t * 0.55) * 0.22, cos(p.x * 0.8 - t * 0.48) * 0.22);
  float w1 = 0.5 + 0.5 * sin(dot(q, vec2(1.45, 0.92)) + t * 1.15);
  float w2 = 0.5 + 0.5 * sin(dot(q, vec2(-1.28, 1.56)) - t * 0.95);
  float w3 = 0.5 + 0.5 * sin(dot(q, vec2(2.35, -1.75)) + t * 1.48);
  float h = (pow(w1, 1.65) - 0.45) * 0.42 + (pow(w2, 1.55) - 0.45) * 0.34 + (pow(w3, 1.75) - 0.45) * 0.19;
  h += fbm2(q * 2.15 + vec2(t * 0.42, -t * 0.31)) * 0.34;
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
      vec2 o = 0.5 + 0.44 * sin(t * 0.78 + 6.2831 * hash22(n + g));
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < md) { md = d; mr = r; }
    }
  }
  float edge = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = 0.5 + 0.44 * sin(t * 0.78 + 6.2831 * hash22(n + g));
      vec2 r = g + o - f;
      vec2 diff = r - mr;
      if (dot(diff, diff) > 0.0001) {
        edge = min(edge, dot(0.5 * (mr + r), normalize(diff)));
      }
    }
  }
  return vec2(edge, md);
}

vec2 evaluateCaustics(vec2 p, float t) {
  vec2 warp = vec2(
    sin(p.y * 1.25 + t * 0.52) * 0.32 + cos(p.x * 0.95 - t * 0.41) * 0.20,
    cos(p.x * 1.18 - t * 0.47) * 0.32 + sin(p.y * 1.02 + t * 0.36) * 0.20
  );
  vec2 v1 = voronoiCaustic(p + warp, t);
  float core1 = pow(0.025 / (v1.x + 0.025), 1.9);
  float halo1 = exp(-v1.x * 7.5) * 0.45;
  mat2 rot = mat2(0.82, -0.57, 0.57, 0.82);
  vec2 v2 = voronoiCaustic(rot * (p * 1.54 - warp * 0.68) + vec2(3.7, -2.1), t * 1.10 + 2.4);
  float core2 = pow(0.022 / (v2.x + 0.022), 1.9);
  float intensity = core1 * 0.92 + halo1 + core2 * 0.48 + core1 * core2 * 0.85;
  return vec2(clamp(intensity, 0.0, 2.2), smoothstep(0.02, 0.44, v1.x));
}

void main() {
  vec2 fragCoord = FlutterFragCoord().xy;
  vec2 uv = vec2(fragCoord.x / max(uSize.x, 1.0), 1.0 - fragCoord.y / max(uSize.y, 1.0));
  float aspect = uSize.x / max(uSize.y, 1.0);
  float t = uTime * 0.68;

  vec2 dRip = (uv - vec2(uRipplePos.x, 1.0 - uRipplePos.y)) * vec2(aspect, 1.0);
  float ripLen = length(dRip);
  float ripWave = sin(ripLen * 28.0 - uRippleAge * 5.4) * exp(-ripLen * 2.8) * exp(-uRippleAge * 0.95);
  vec2 distort = (dRip / (ripLen + 0.05)) * ripWave * 0.02 * uRippleEnergy;
  distort.x += sin(uv.y * 5.2 + t * 0.85) * 0.0026;
  distort.y += cos(uv.x * 4.6 - t * 0.68) * 0.0022;

  vec2 centered = uv + distort - vec2(0.5, 0.54);
  vec2 lensP = centered * (1.0 + 0.12 * dot(centered, centered)) * vec2(aspect, 1.0);
  vec3 rd = normalize(vec3(lensP.x, lensP.y + sin(t * 0.32) * 0.006, 0.88));

  float centerGlow = exp(-pow((uv.x - 0.52) * 1.35, 2.0));
  vec3 waterFog = mix(vec3(0.105, 0.455, 0.745), vec3(0.145, 0.560, 0.810), 0.45 + 0.55 * centerGlow);
  waterFog = mix(waterFog, vec3(0.205, 0.675, 0.870), smoothstep(-0.35, 0.28, rd.y) * 0.55);
  vec3 col = waterFog;
  vec3 sunDir = normalize(vec3(0.14, 0.94, 0.31));

  if (rd.y > 0.008) {
    float ceilT = 1.28 / rd.y;
    vec2 sPos = rd.xz * ceilT + vec2(t * 0.18, t * 0.14) + distort * 7.0;
    float eps = 0.045;
    float h0 = surfaceHeight(sPos, t);
    float hx = surfaceHeight(sPos + vec2(eps, 0.0), t);
    float hz = surfaceHeight(sPos + vec2(0.0, eps), t);
    vec3 n = normalize(vec3((h0 - hx) * 2.2, -eps * 1.15, (h0 - hz) * 2.2));
    vec3 refracted = refract(rd, -n, 1.333);
    float isTIR = step(length(refracted), 0.001);
    float fresnel = pow(1.0 - clamp(dot(-rd, -n), 0.0, 1.0), 2.8);
    vec3 reflDir = reflect(rd, n);
    vec3 tirCol = mix(vec3(0.055, 0.365, 0.675), vec3(0.195, 0.670, 0.875), smoothstep(-0.55, 0.35, h0) * 0.72 + clamp(reflDir.y * 0.4 + 0.3, 0.0, 1.0) * 0.28);
    float skyGlow = smoothstep(0.15, 0.92, clamp(dot(normalize(refracted + vec3(0.0, 0.001, 0.0)), sunDir), 0.0, 1.0)) * (1.0 - isTIR);
    float glitter = pow(clamp(dot(reflDir, sunDir), 0.0, 1.0), 18.0) * 1.3;
    vec3 mercuryWhite = vec3(0.955, 0.992, 1.0);
    vec3 transCol = mix(vec3(0.380, 0.815, 0.945), mercuryWhite, clamp(pow(skyGlow, 1.8) * 0.8, 0.0, 1.0));
    vec3 surfCol = mix(transCol, tirCol, clamp(isTIR * 0.76 + fresnel * 0.55, 0.0, 0.92));
    surfCol = mix(surfCol, mercuryWhite, clamp(glitter, 0.0, 1.0) * smoothstep(0.05, 0.35, rd.y));
    col = mix(col, surfCol, clamp(exp(-ceilT * 0.165) * smoothstep(0.008, 0.11, rd.y), 0.0, 1.0));
  }

  if (rd.y < -0.008) {
    float floorT = 1.48 / (-rd.y);
    vec2 fPos = rd.xz * floorT + vec2(0.0, t * 0.04) + distort * 5.0;
    float sandRipple = sin(fPos.y * 4.4 + sin(fPos.x * 1.6) * 0.9) * 0.055;
    vec3 rawSand = vec3(0.89, 0.93, 0.91) + sandRipple * vec3(0.24, 0.25, 0.22);
    float fgFactor = exp(-floorT * 0.21);
    vec2 caust = evaluateCaustics(fPos * 0.84, t);
    float sunPool = mix(0.70, 1.02, 1.0 - caust.y * 0.52);
    vec3 litSand = rawSand * sunPool + vec3(caust.x) * vec3(0.92, 0.96, 0.95) * (0.42 + 0.50 * fgFactor);
    vec3 beerLambert = exp(-max(floorT - 1.5, 0.0) * vec3(0.24, 0.072, 0.032));
    vec3 absorbedFloor = litSand * beerLambert + vec3(0.05, 0.22, 0.30) * (1.0 - beerLambert.r) * exp(-floorT * 0.14);
    col = mix(col, clamp(absorbedFloor, 0.0, 1.0), clamp(exp(-max(floorT - 1.2, 0.0) * 0.175) * smoothstep(-0.008, -0.095, rd.y), 0.0, 1.0));
  }

  float rayCoord = (uv.x - 0.52) * 1.15 - (1.0 - uv.y) * 0.26 + distort.x * 2.0;
  float shaftA = pow(0.5 + 0.5 * sin(rayCoord * 10.5 + sin(t * 0.34) * 0.65), 3.4);
  float shaftB = pow(0.5 + 0.5 * sin(rayCoord * 17.5 - t * 0.29 + 1.9), 4.2);
  float rayEnv = smoothstep(0.12, 0.88, uv.y) * smoothstep(1.02, 0.38, uv.y) * exp(-pow((uv.x - 0.50) * 1.15, 2.0));
  col += vec3(0.28, 0.68, 0.82) * (shaftA * 0.55 + shaftB * 0.45) * rayEnv * 0.24;
  col += vec3(0.42, 0.78, 0.88) * clamp(abs(ripWave) * uRippleEnergy * 0.25, 0.0, 0.20);

  col = col / (1.0 + col * 0.12) * 1.12;
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
