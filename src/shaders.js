// Four.js — GLSL ES 3.00 shader library.
// Five Unreal-style pillars in one forward+ pipeline: PBR (GGX), Lumen-style
// probe GI, ACES filmic tonemap, screen-space reflections/ambient occlusion,
// volumetric fog and HDR bloom. Every shader compiles through a guard that can
// fall back to a guaranteed-working PBR program.

// GPU skinning (v2): up to 64 bones, 4 influences/vertex. Bone indices arrive
// as a float attribute (layout 3), weights at layout 4. When uSkinEnabled is 0
// the mesh/depth vertex shaders behave exactly as v1. Indices are clamped to
// [0,63] and weights renormalized; all-zero weights mean "unskinned" (identity).
const SKIN_GLSL = `
layout(location=3) in vec4 aSkinIndex;
layout(location=4) in vec4 aSkinWeight;
uniform mat4 uBones[64];
uniform float uSkinEnabled;
mat4 skinMatrix(){
  vec4 w = max(aSkinWeight, vec4(0.0));
  float sum = w.x + w.y + w.z + w.w;
  if(sum < 1e-6) return mat4(1.0);
  w /= sum;
  ivec4 idx = clamp(ivec4(aSkinIndex + 0.5), ivec4(0), ivec4(63));
  return uBones[idx.x] * w.x + uBones[idx.y] * w.y
       + uBones[idx.z] * w.z + uBones[idx.w] * w.w;
}`;

// Shared cascaded-shadow sampler. Cascade 0 keeps the legacy single-map
// path (uCascadeCount == 1). Extra cascades live in a horizontal atlas.
const SHADOW_GLSL = `
uniform int uCascadeCount;
uniform mat4 uShadowVP1, uShadowVP2;
uniform vec3 uCascadeSplits;
vec2 shadowPoisson(int i){
  // 16-tap Poisson disk. Rotated per pixel so the penumbra does not
  // read as a repeating 3x3 stamp.
  if(i==0) return vec2(-0.94201624, -0.39906216);
  if(i==1) return vec2(0.94558609, -0.76890725);
  if(i==2) return vec2(-0.09418410, -0.92938870);
  if(i==3) return vec2(0.34495938, 0.29387760);
  if(i==4) return vec2(-0.91588581, 0.45771432);
  if(i==5) return vec2(-0.81544232, -0.87912464);
  if(i==6) return vec2(-0.38277543, 0.27676845);
  if(i==7) return vec2(0.97484398, 0.75648379);
  if(i==8) return vec2(0.44323325, -0.97511554);
  if(i==9) return vec2(0.53742981, -0.47373420);
  if(i==10) return vec2(-0.26496911, -0.41893023);
  if(i==11) return vec2(0.79197514, 0.19090188);
  if(i==12) return vec2(-0.24188840, 0.99706507);
  if(i==13) return vec2(-0.81409955, 0.91437590);
  if(i==14) return vec2(0.19984126, 0.78641367);
  return vec2(0.14383161, -0.14100790);
}
float sampleShadowMap(sampler2D map, mat4 vp, vec3 n, float cascade){
  float ndl = clamp(dot(n, normalize(uSunDir)), 0.0, 1.0);
  // Receiver offset grows at grazing angles so sphere caps and curved
  // silhouettes do not self-shadow. Bias stays large enough for 24-bit
  // depth without peter-panning contact shadows off the floor.
  float normalOff = 0.018 + 0.055 * (1.0 - ndl);
  vec4 lp = vp * vec4(vWorld + n * normalOff, 1.0);
  vec3 p = lp.xyz / lp.w * 0.5 + 0.5;
  if(p.z > 1.0 || p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
  float bias = 0.0016 + 0.0048 * (1.0 - ndl) + uShadowTexel * 1.8;
  float count = max(float(uCascadeCount), 1.0);
  vec2 atlas = vec2((p.x + cascade) / count, p.y);
  vec2 texel = vec2(uShadowTexel / count, uShadowTexel);
  float u0 = cascade / count;
  float u1 = (cascade + 1.0) / count;
  vec2 edge = smoothstep(vec2(0.0), vec2(0.05), p.xy)
            * smoothstep(vec2(0.0), vec2(0.05), 1.0 - p.xy);
  if(uShadowQuality > 0.5 && uShadowQuality < 1.5){
    float d = texture(map, atlas).r;
    float one = (p.z - bias) > d ? 0.0 : 1.0;
    return mix(1.0, one, edge.x * edge.y);
  }
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float ang = ign * 6.2831853;
  float cs = cos(ang), sn = sin(ang);
  // PCSS: blocker search sets a penumbra width so contact shadows stay
  // tight and distant floor shadows soften instead of stair-stepping.
  float blocker = 0.0, blockers = 0.0;
  for(int i = 0; i < 8; i++){
    vec2 o = shadowPoisson(i);
    vec2 rot = vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs);
    vec2 uv = atlas + rot * texel * 3.2;
    uv.x = clamp(uv.x, u0 + texel.x, u1 - texel.x);
    uv.y = clamp(uv.y, texel.y, 1.0 - texel.y);
    float d = texture(map, uv).r;
    if((p.z - bias) > d){ blocker += d; blockers += 1.0; }
  }
  if(blockers < 0.5) return 1.0;
  blocker /= blockers;
  float penumbra = clamp((p.z - blocker) / max(blocker, 1e-4) * 22.0, 1.35, 7.0);
  float s = 0.0;
  for(int i = 0; i < 16; i++){
    vec2 o = shadowPoisson(i);
    vec2 rot = vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs);
    vec2 uv = atlas + rot * texel * penumbra;
    uv.x = clamp(uv.x, u0 + texel.x, u1 - texel.x);
    uv.y = clamp(uv.y, texel.y, 1.0 - texel.y);
    float d = texture(map, uv).r;
    s += (p.z - bias) > d ? 0.0 : 1.0;
  }
  return mix(1.0, s / 16.0, edge.x * edge.y);
}
float shadowFactor(vec3 n){
  if(uShadowEnabled < 0.5) return 1.0;
  // Single-cascade path keeps the previous per-fragment cost for low
  // quality, software GPUs, and dynamic-resolution shed.
  if(uCascadeCount <= 1) return sampleShadowMap(uShadowMap, uShadowVP, n, 0.0);
  float viewZ = -(uView * vec4(vWorld, 1.0)).z;
  float cascade = 0.0;
  mat4 vp = uShadowVP;
  if(viewZ > uCascadeSplits.x){ cascade = 1.0; vp = uShadowVP1; }
  if(uCascadeCount > 2 && viewZ > uCascadeSplits.y){ cascade = 2.0; vp = uShadowVP2; }
  float sh = sampleShadowMap(uShadowMap, vp, n, cascade);
  // Soft blend into the next cascade so split lines do not pop.
  if(cascade < 0.5 && viewZ > uCascadeSplits.x * 0.85){
    float next = sampleShadowMap(uShadowMap, uShadowVP1, n, 1.0);
    sh = mix(sh, next, smoothstep(uCascadeSplits.x * 0.85, uCascadeSplits.x, viewZ));
  } else if(uCascadeCount > 2 && cascade > 0.5 && cascade < 1.5 && viewZ > uCascadeSplits.y * 0.85){
    float next = sampleShadowMap(uShadowMap, uShadowVP2, n, 2.0);
    sh = mix(sh, next, smoothstep(uCascadeSplits.y * 0.85, uCascadeSplits.y, viewZ));
  }
  return sh;
}`;

export const VS_MESH = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
${SKIN_GLSL}
uniform mat4 uModel, uView, uProj;
uniform mat3 uNormalMat;
out vec3 vWorld; out vec3 vNormal; out vec2 vUV;
void main(){
  vec3 pos = aPos;
  vec3 nrm = aNormal;
  if(uSkinEnabled > 0.5){
    mat4 skin = skinMatrix();
    pos = (skin * vec4(aPos, 1.0)).xyz;
    vec3 sn = mat3(skin) * aNormal;
    float sl = length(sn);
    nrm = sl > 1e-6 ? sn / sl : aNormal;
  }
  vec4 w = uModel * vec4(pos, 1.0);
  vWorld = w.xyz;
  vNormal = uNormalMat * nrm;
  vUV = aUV;
  gl_Position = uProj * uView * w;
}`;

// No-skin twin of VS_MESH: uBones[64] alone needs 256 vertex uniform vectors
// (GL ES 3.0 guarantees only 224), so on a weak GPU the skinned program may
// fail to compile — the renderer then falls back to this bind-pose shader
// instead of losing the mesh program entirely.
export const VS_MESH_BASIC = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
uniform mat4 uModel, uView, uProj;
uniform mat3 uNormalMat;
out vec3 vWorld; out vec3 vNormal; out vec2 vUV;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNormal = uNormalMat * aNormal;
  vUV = aUV;
  gl_Position = uProj * uView * w;
}`;

export const FS_MESH = `#version 300 es
precision highp float;
in vec3 vWorld; in vec3 vNormal; in vec2 vUV;
layout(location=0) out vec4 outColor;
layout(location=1) out vec4 outNormal;
uniform vec3 uCamPos;
uniform mat4 uView;
uniform vec3 uMatColor;
uniform float uMetallic, uRoughness, uEmissiveI;
uniform vec3 uEmissive;
uniform sampler2D uTex;
uniform float uTexEnabled;
uniform sampler2D uNormalMap;
uniform float uNormalEnabled, uNormalScale;
uniform vec3 uSunDir, uSunColor;
uniform float uSunIntensity;
uniform float uShadowEnabled;
uniform sampler2D uShadowMap;
uniform mat4 uShadowVP;
uniform float uShadowTexel;
uniform float uShadowQuality;
uniform int uNumPoints;
uniform vec3 uPointPos[8];
uniform vec3 uPointColor[8];
uniform vec2 uPointParam[8];
uniform int uNumProbes;
uniform vec3 uProbePos[8];
uniform vec3 uProbeColor[8];
uniform float uProbeRadius[8];
uniform vec3 uSkyCol, uGroundCol;
uniform sampler2D uEnvironment;
uniform float uEnvironmentEnabled, uEnvironmentIntensity, uEnvironmentMaxLod;
uniform sampler2D uIrradiance;
uniform sampler2D uBrdfLUT;
uniform float uIBLEnabled;
uniform sampler2D uMetalRoughMap;
uniform float uMetalRoughEnabled;
uniform sampler2D uRoughnessMap;
uniform sampler2D uMetallicMap;
uniform float uRoughnessMapEnabled, uMetallicMapEnabled;
uniform float uAlphaCutoff, uAlphaMask;
uniform sampler2D uEmissiveMap;
uniform float uEmissiveMapEnabled;
uniform sampler2D uOcclusionMap;
uniform float uOcclusionEnabled, uOcclusionStrength;
uniform float uFogDensity;
uniform vec3 uFogColor;
uniform float uGIStrength;
uniform float uShadeQuality; // 1 = shed (skip env/rim), 0/unset = full
uniform float uTime;
${SHADOW_GLSL}
// --- Principled-style extended material uniforms ---------------------------
// Every one is safe unset (GLSL default 0 = legacy look exactly):
//   uSpecular 0 -> 0.5 level, uIOR < 1.01 -> 1.5, uOpacity <= 0 -> legacy alpha,
//   uProcContrast <= 0 -> 1, all weights 0 -> feature off, uProcType 0 -> off.
// Renderer forwards max(specular,0.001) / max(opacity,0.001) so an explicit
// 0 from a material stays distinguishable from "not forwarded".
uniform float uSpecular, uIOR, uTransmission;
uniform float uClearcoat, uClearcoatRoughness;
uniform float uSheen, uSheenRoughness;
uniform vec3 uSheenColor;
uniform float uSubsurface;
uniform vec3 uSubsurfaceColor;
uniform float uAnisotropy, uOpacity;
// Procedural surface: type 0 off, 1 noise, 2 voronoi, 3 ramp, 4 checker,
// 5 brick. uProcParams = (scale, strength, detail, seed).
uniform int uProcType;
uniform vec4 uProcParams;
uniform vec3 uProcColorA, uProcColorB;
uniform float uProcContrast;
// Extra procedural controls, forwarded by the renderer's generic uProc*
// upload from material.procedural.{flat,wave,horizon}; all default 0 = off.
//   flat:    derivative face normal blend (true flat shading, any geometry)
//   wave:    animated water normal perturbation + crest lightening
//   horizon: distance haze fade for ground planes (lawn/sea to the horizon)
uniform float uProcFlat, uProcWave, uProcHorizon;

vec2 environmentUV(vec3 d){
  d = normalize(d);
  return vec2(atan(d.z, d.x) * 0.15915494 + 0.5,
              asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
}

// --- procedural pattern helpers (original GLSL) ----------------------------
float procHash(vec3 p){
  p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float valueNoise(vec3 p){
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = procHash(i);
  float n100 = procHash(i + vec3(1.0, 0.0, 0.0));
  float n010 = procHash(i + vec3(0.0, 1.0, 0.0));
  float n110 = procHash(i + vec3(1.0, 1.0, 0.0));
  float n001 = procHash(i + vec3(0.0, 0.0, 1.0));
  float n101 = procHash(i + vec3(1.0, 0.0, 1.0));
  float n011 = procHash(i + vec3(0.0, 1.0, 1.0));
  float n111 = procHash(i + vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
             mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z);
}
float fbm(vec3 p, float detail){
  float sum = 0.0;
  float amp = 0.55;
  float norm = 0.0;
  for(int i = 0; i < 5; i++){
    if(float(i) >= detail) break;
    sum += amp * valueNoise(p);
    norm += amp;
    p = p * 2.03 + vec3(11.3, 7.1, 5.7);
    amp *= 0.52;
  }
  return norm > 0.0 ? sum / norm : 0.5;
}
// Returns (nearest feature distance, cell id hash).
vec2 voronoiCells(vec3 p){
  vec3 ip = floor(p);
  vec3 fp = fract(p);
  float f1 = 8.0;
  float id = 0.0;
  for(int x = -1; x <= 1; x++)
  for(int y = -1; y <= 1; y++)
  for(int z = -1; z <= 1; z++){
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 cell = ip + g;
    vec3 pt = g + vec3(procHash(cell), procHash(cell + 19.19), procHash(cell + 47.47)) - fp;
    float d = dot(pt, pt);
    if(d < f1){ f1 = d; id = procHash(cell + 71.71); }
  }
  return vec2(sqrt(f1), id);
}
// Two-stop color ramp with a saturated mid-stop so gradients don't go grey.
vec3 colorRamp(float t, vec3 a, vec3 b){
  t = clamp(t, 0.0, 1.0);
  vec3 mid = mix(a, b, 0.5);
  float lum = dot(mid, vec3(0.2126, 0.7152, 0.0722));
  mid = clamp(mix(vec3(lum), mid, 1.18), 0.0, 1.0);
  return t < 0.5 ? mix(a, mid, smoothstep(0.0, 0.5, t))
                 : mix(mid, b, smoothstep(0.5, 1.0, t));
}
// Procedural albedo. Returns rgb + pattern value t in .a (drives a subtle
// roughness variation). Type 0 returns the base albedo untouched.
vec4 proceduralAlbedo(vec3 base){
  if(uProcType == 0) return vec4(base, 0.5);
  float scale = max(uProcParams.x, 0.001);
  float strength = clamp(uProcParams.y, 0.0, 1.0);
  float detail = clamp(uProcParams.z, 1.0, 5.0);
  float seed = uProcParams.w;
  float contrast = uProcContrast <= 0.0 ? 1.0 : clamp(uProcContrast, 0.1, 4.0);
  vec3 col = base;
  float t = 0.5;
  if(uProcType == 1){                       // value-noise fbm, world space
    t = fbm(vWorld * scale + seed, detail);
    t = clamp((t - 0.5) * contrast + 0.5, 0.0, 1.0);
    col = mix(uProcColorA, uProcColorB, t);
  } else if(uProcType == 2){                // voronoi cells, world space
    vec2 v = voronoiCells(vWorld * scale + seed);
    float edge = smoothstep(0.0, 0.45, v.x);          // dark seams at borders
    t = clamp((v.y * 0.65 + edge * 0.35 - 0.5) * contrast + 0.5, 0.0, 1.0);
    col = mix(uProcColorA, uProcColorB, t) * (0.55 + 0.45 * edge);
  } else if(uProcType == 3){                // color ramp over fbm
    float n = fbm(vWorld * scale + seed, detail);
    t = clamp((n - 0.5) * contrast + 0.5, 0.0, 1.0);
    col = colorRamp(t, uProcColorA, uProcColorB);
  } else if(uProcType == 4){                // checker, UV space, AA seams
    vec2 q = vUV * scale + seed;
    float parity = mod(floor(q.x) + floor(q.y), 2.0);
    float edge = min(abs(fract(q.x) - 0.5), abs(fract(q.y) - 0.5));
    float w = fwidth(q.x) + fwidth(q.y) + 1e-5;
    t = mix(0.5, parity, smoothstep(0.0, w, edge));
    col = mix(uProcColorA, uProcColorB, t);
  } else if(uProcType == 5){                // brick courses, UV space
    vec2 q = vUV * scale + seed;
    float row = floor(q.y);
    float offset = mod(row, 2.0) * 0.5;
    vec2 bq = vec2(q.x + offset, q.y);
    float fx = fract(bq.x);
    float fy = fract(bq.y);
    float w = fwidth(q.x) + fwidth(q.y) + 1e-5;
    float mortar = 1.0 - smoothstep(0.03, 0.03 + w, min(fx, 1.0 - fx))
                       * smoothstep(0.06, 0.06 + w, min(fy, 1.0 - fy));
    float id = procHash(vec3(floor(bq.x), row, seed));
    t = clamp(id * (detail / 3.0), 0.0, 1.0);
    vec3 brickCol = mix(uProcColorB * 0.82, uProcColorB * 1.12, t);
    col = mix(brickCol, uProcColorA, mortar);
    t = mix(t, 0.0, mortar);
  }
  return vec4(mix(base, col, strength), t);
}

vec3 fresnelSchlick(float c, vec3 f0){ float x = clamp(1.0 - c, 0.0, 1.0); float x2 = x * x; return f0 + (1.0 - f0) * (x2 * x2 * x); }
float distributionGGX(float ndoth, float a){
  float a2 = a * a;
  float d = ndoth * ndoth * (a2 - 1.0) + 1.0;
  return a2 / (3.14159265 * d * d + 1e-7);
}
float geometrySmith(float ndotv, float ndotl, float rough){
  float k = (rough + 1.0) * (rough + 1.0) / 8.0;
  return (ndotv / (ndotv * (1.0 - k) + k)) * (ndotl / (ndotl * (1.0 - k) + k));
}
// Extended surface parameters, resolved once in main(). With all weights 0
// and specular/ior at defaults this reduces to the legacy GGX BRDF exactly.
struct Surf {
  vec3 albedo;
  float metallic;
  float rough;
  vec3 f0;              // dielectric F0 from specular level + IOR, metal-tinted
  float clearcoat;
  float ccRough;
  float sheen;
  float sheenRough;
  vec3 sheenColor;
  float subsurface;
  vec3 sssColor;
  float anisotropy;
  vec3 tangent;
};
float distributionAniso(vec3 N, vec3 H, vec3 T, float rough, float aniso){
  float a = max(rough * rough, 0.0025);
  if(aniso < 0.001) return distributionGGX(max(dot(N, H), 0.0), a);
  vec3 B = normalize(cross(N, T));
  float at = max(a * (1.0 + aniso * 1.6), 0.0025);
  float ab = max(a * (1.0 - aniso * 0.55), 0.0025);
  float th = dot(T, H);
  float bh = dot(B, H);
  float nh = max(dot(N, H), 0.0);
  float d = (th * th) / (at * at) + (bh * bh) / (ab * ab) + nh * nh;
  return 1.0 / (3.14159265 * at * ab * d * d + 1e-7);
}
vec3 brdf(vec3 N, vec3 V, vec3 L, Surf s){
  vec3 H = normalize(L + V);
  float ndlRaw = dot(N, L);
  float ndotl = max(ndlRaw, 0.0);
  float ndotv = max(dot(N, V), 0.001);
  float ndoth = max(dot(N, H), 0.0);
  float vdoth = max(dot(V, H), 0.0);
  float D = distributionAniso(N, H, s.tangent, s.rough, s.anisotropy);
  float G = geometrySmith(ndotv, ndotl, s.rough);
  vec3 F = fresnelSchlick(vdoth, s.f0);
  vec3 spec = D * G * F / (4.0 * ndotv * ndotl + 0.001);
  vec3 kd = (1.0 - F) * (1.0 - s.metallic);
  // Subsurface: wrap the diffuse terminator and tint it toward the
  // subsurface color, plus a backlight translucency term (leaves, skin, wax).
  float wrap = s.subsurface * 0.65;
  float diffWrap = clamp((ndlRaw + wrap) / (1.0 + wrap), 0.0, 1.0);
  float diffAmt = mix(ndotl, diffWrap * diffWrap, s.subsurface);
  vec3 diffAlbedo = mix(s.albedo, s.sssColor * max(s.albedo, vec3(0.25)), s.subsurface * 0.55);
  vec3 result = kd * diffAlbedo / 3.14159265 * diffAmt + spec * ndotl;
  if(s.subsurface > 0.001){
    float back = pow(clamp(dot(V, -L) * 0.5 + 0.5, 0.0, 1.0), 4.0);
    result += s.sssColor * s.subsurface * back * 0.35 * (1.0 - s.metallic);
  }
  // Clearcoat: a second, tighter GGX lobe (f0 0.04) over the base layer.
  if(s.clearcoat > 0.001){
    float ccA = max(s.ccRough * s.ccRough, 0.001);
    float ccD = distributionGGX(ndoth, ccA);
    float ccG = geometrySmith(ndotv, ndotl, s.ccRough);
    vec3 ccF = fresnelSchlick(vdoth, vec3(0.04));
    result = result * (1.0 - s.clearcoat * 0.22)
           + ccD * ccG * ccF / (4.0 * ndotv * ndotl + 0.001) * s.clearcoat * ndotl;
  }
  // Sheen: grazing retroreflective fuzz for cloth / velvet / foliage.
  if(s.sheen > 0.001){
    float sheenPow = mix(1.5, 6.0, 1.0 - s.sheenRough);
    float sheenTerm = pow(clamp(1.0 - ndoth, 0.0, 1.0), sheenPow)
                    * pow(clamp(1.0 - ndotv, 0.0, 1.0), 1.5);
    result += s.sheenColor * s.sheen * sheenTerm * ndotl * 0.6;
  }
  return result;
}
void main(){
  vec3 albedo = uMatColor;
  float texAlpha = 1.0;
  if(uTexEnabled > 0.5){
    vec4 baseTex = texture(uTex, vUV);
    albedo *= baseTex.rgb;
    texAlpha = baseTex.a;
  }
  if(uAlphaMask > 0.5 && texAlpha < uAlphaCutoff) discard;
  vec4 proc = proceduralAlbedo(albedo);
  albedo = proc.rgb;
  float metallic = clamp(uMetallic, 0.0, 1.0);
  float roughSample = clamp(uRoughness, 0.04, 1.0);
  if(uMetalRoughEnabled > 0.5){
    vec3 mr = texture(uMetalRoughMap, vUV).rgb;
    roughSample = clamp(uRoughness * mr.g, 0.04, 1.0);
    metallic = clamp(uMetallic * mr.b, 0.0, 1.0);
  } else {
    if(uRoughnessMapEnabled > 0.5) roughSample = clamp(uRoughness * texture(uRoughnessMap, vUV).g, 0.04, 1.0);
    if(uMetallicMapEnabled > 0.5) metallic = clamp(uMetallic * texture(uMetallicMap, vUV).b, 0.0, 1.0);
  }
  vec3 N = normalize(vNormal);
  if(uNormalEnabled > 0.5){
    vec3 dpdx = dFdx(vWorld), dpdy = dFdy(vWorld);
    vec2 duvdx = dFdx(vUV), duvdy = dFdy(vUV);
    vec3 T = dpdx * duvdy.y - dpdy * duvdx.y;
    vec3 B = dpdy * duvdx.x - dpdx * duvdy.x;
    float tl = length(T), bl = length(B);
    T = tl > 1e-5 ? T / tl : vec3(1.0, 0.0, 0.0);
    B = bl > 1e-5 ? B / bl : vec3(0.0, 0.0, 1.0);
    vec3 nm = texture(uNormalMap, vUV).xyz * 2.0 - 1.0;
    nm.xy *= uNormalScale;
    N = normalize(mat3(T, B, N) * nm);
  }
  if(uProcFlat > 0.001){
    vec3 fn = cross(dFdx(vWorld), dFdy(vWorld));
    float fl = length(fn);
    if(fl > 1e-7){
      fn /= fl;
      if(dot(fn, N) < 0.0) fn = -fn;
      N = normalize(mix(N, fn, clamp(uProcFlat, 0.0, 1.0)));
    }
  }
  float waveAmt = 0.0;
  if(uProcWave > 0.001){
    // Four directional waves, analytic gradient: cheap animated normals
    // so a sea/pool breaks into sun glitter instead of one flat mirror.
    // Time coefficients are multiples of 0.05 so the renderer's 400*pi
    // shader-time wrap is phase-continuous for every wave.
    vec2 wp = vWorld.xz;
    float wt = uTime;
    vec2 grad = vec2(0.0);
    float crest = 0.0;
    grad += vec2(0.80, 0.60) * cos(dot(wp, vec2(0.80, 0.60)) * 0.85 + wt * 1.15) * 0.11;
    crest += sin(dot(wp, vec2(0.80, 0.60)) * 0.85 + wt * 1.15);
    grad += vec2(-0.45, 0.89) * cos(dot(wp, vec2(-0.45, 0.89)) * 1.65 - wt * 1.5) * 0.075;
    crest += sin(dot(wp, vec2(-0.45, 0.89)) * 1.65 - wt * 1.5) * 0.7;
    grad += vec2(0.97, -0.24) * cos(dot(wp, vec2(0.97, -0.24)) * 3.1 + wt * 2.2) * 0.045;
    crest += sin(dot(wp, vec2(0.97, -0.24)) * 3.1 + wt * 2.2) * 0.45;
    grad += vec2(-0.71, -0.70) * cos(dot(wp, vec2(-0.71, -0.70)) * 5.2 + wt * 2.85) * 0.02;
    crest += sin(dot(wp, vec2(-0.71, -0.70)) * 5.2 + wt * 2.85) * 0.3;
    waveAmt = clamp(uProcWave, 0.0, 2.0);
    // Fade with distance, but keep a floor: fading to a smooth mirror
    // made distant sea one uniform env-reflection slab (pale pink at
    // sunset). The floor keeps reflection broken up to the horizon.
    float wFade = 1.0 - smoothstep(20.0, 70.0, length(uCamPos - vWorld));
    N = normalize(N + vec3(grad.x, 0.0, grad.y) * waveAmt * 0.9 * (0.45 + 0.55 * wFade));
    // Crest foam + trough deepening give the surface readable structure
    // even where the sun glitter path misses the camera.
    albedo += vec3(0.9, 0.85, 0.78) * smoothstep(1.35, 2.2, crest) * 0.05 * waveAmt * (0.35 + 0.65 * wFade);
    albedo *= 1.0 - (1.0 - smoothstep(-2.0, -0.8, crest)) * 0.18 * clamp(waveAmt, 0.0, 1.0);
  }
  if(uProcHorizon > 0.001){
    // Ground planes melt into haze with distance instead of ending as a
    // saturated slab against the sky.
    float dist = length(uCamPos - vWorld);
    float fade = smoothstep(13.0, 52.0, dist) * clamp(uProcHorizon, 0.0, 1.0);
    float lum = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
    vec3 haze = mix(albedo, vec3(lum), 0.35) * 1.15 + uGroundCol * 0.18 + uSkyCol * 0.12;
    albedo = mix(albedo, haze, fade);
  }
  vec3 V = normalize(uCamPos - vWorld);
  float rough = roughSample;
  // Specular anti-aliasing: widen the GGX lobe where the normal field varies
  // fast across a pixel (distant / grazing geometry) instead of sparkling.
  float nVar = length(fwidth(N));
  rough = clamp(sqrt(rough * rough + min(nVar * nVar * 0.25, 0.12)), 0.04, 1.0);
  // Procedural pattern also breaks up roughness so surfaces don't read flat.
  if(uProcType != 0) rough = clamp(rough + (proc.a - 0.5) * 0.22 * clamp(uProcParams.y, 0.0, 1.0), 0.04, 1.0);
  // Resolve extended surface (unset uniforms -> legacy defaults, see above).
  float specLevel = uSpecular <= 0.0 ? 0.5 : clamp(uSpecular, 0.0, 1.0);
  float ior = uIOR < 1.01 ? 1.5 : clamp(uIOR, 1.0, 2.5);
  float f0d = pow((ior - 1.0) / (ior + 1.0), 2.0) * (specLevel / 0.5);
  Surf surf;
  surf.albedo = albedo;
  surf.metallic = metallic;
  surf.rough = rough;
  surf.f0 = mix(vec3(clamp(f0d, 0.0, 1.0)), albedo, surf.metallic);
  surf.clearcoat = clamp(uClearcoat, 0.0, 1.0);
  surf.ccRough = clamp(uClearcoatRoughness, 0.03, 1.0);
  surf.sheen = clamp(uSheen, 0.0, 1.0);
  surf.sheenRough = clamp(uSheenRoughness, 0.02, 1.0);
  surf.sheenColor = uSheenColor;
  surf.subsurface = clamp(uSubsurface, 0.0, 1.0);
  surf.sssColor = uSubsurfaceColor;
  surf.anisotropy = clamp(uAnisotropy, 0.0, 1.0);
  surf.tangent = vec3(1.0, 0.0, 0.0);
  if(surf.anisotropy > 0.001){
    // UV-derivative tangent (same frame as the normal-map path), with a
    // stable fallback when UVs are degenerate.
    vec3 dpdx = dFdx(vWorld), dpdy = dFdy(vWorld);
    vec2 duvdx = dFdx(vUV), duvdy = dFdy(vUV);
    vec3 t = dpdx * duvdy.y - dpdy * duvdx.y;
    t -= N * dot(N, t);
    float tl = length(t);
    vec3 fallback = abs(N.y) < 0.9 ? normalize(cross(vec3(0.0, 1.0, 0.0), N))
                                   : normalize(cross(vec3(1.0, 0.0, 0.0), N));
    surf.tangent = tl > 1e-5 ? t / tl : fallback;
  }
  float transmission = clamp(uTransmission, 0.0, 1.0);
  float sh = shadowFactor(N);
  vec3 color = brdf(N, V, normalize(uSunDir), surf) * uSunColor * uSunIntensity * sh;

  for(int i = 0; i < 8; i++){
    if(i >= uNumPoints) break;
    vec3 ld = uPointPos[i] - vWorld;
    float dist = max(length(ld), 0.001);
    vec3 ldn = ld / dist;
    float range = max(uPointParam[i].y, 0.001);
    float fall = clamp(1.0 - dist / range, 0.0, 1.0);
    float att = fall * fall * (uPointParam[i].x / max(dist * dist, 0.05));
    // Out-of-range lights contribute exactly 0 — skip the full BRDF.
    if(att > 0.0001) color += brdf(N, V, ldn, surf) * uPointColor[i] * att;
  }
  // Lumen-style indirect bounce from irradiance probes (low frequency, diffuse only)
  vec3 gi = vec3(0.0);
  for(int i = 0; i < 8; i++){
    if(i >= uNumProbes) break;
    vec3 pd = uProbePos[i] - vWorld;
    float dist = max(length(pd), 0.001);
    float fall = clamp(1.0 - dist / max(uProbeRadius[i], 0.01), 0.0, 1.0);
    float att = fall * fall;
    if(att > 0.0001) gi += uProbeColor[i] * att * max(dot(N, pd / dist), 0.0);
  }
  // Contact grounding: hemisphere/GI are sky light, so a sun-shadowed
  // crevice must lose part of them too — otherwise shadows read as pale
  // blue-grey decals and objects float. sh is 1 when shadows are off or
  // outside the map, so this is inert there.
  float skyOcc = mix(0.58, 1.0, sh);
  float occlusion = 1.0;
  if(uOcclusionEnabled > 0.5){
    occlusion = mix(1.0, texture(uOcclusionMap, vUV).r, clamp(uOcclusionStrength, 0.0, 1.0));
  }
  color += gi * albedo * (1.0 - metallic) * uGIStrength * skyOcc * occlusion;
  vec3 envDiffuse = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5);
  if(uIBLEnabled > 0.5){
    envDiffuse = texture(uIrradiance, environmentUV(N)).rgb * uEnvironmentIntensity;
  } else if(uEnvironmentEnabled > 0.5){
    vec3 sampledDiffuse = textureLod(uEnvironment, environmentUV(N), uEnvironmentMaxLod).rgb;
    envDiffuse = mix(envDiffuse, sampledDiffuse * uEnvironmentIntensity, 0.78);
  }
  color += envDiffuse * albedo * (1.0 - metallic * 0.75) * (uIBLEnabled > 0.5 ? 0.62 : 0.36) * skyOcc * occlusion;
  // Environment reflection with roughness-aware Schlick fresnel (Lagarde):
  // grazing angles pick up the sky/ground gradient, metals tint it by albedo.
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fresX = 1.0 - ndotv; float fresX2 = fresX * fresX; float fres = fresX2 * fresX2 * fresX;
  vec3 refl = reflect(-V, N);
  vec3 envCol = mix(uGroundCol, uSkyCol, pow(refl.y * 0.5 + 0.5, 1.35));
  if(uEnvironmentEnabled > 0.5){
    vec3 sampledSpecular = textureLod(uEnvironment, environmentUV(refl), rough * uEnvironmentMaxLod).rgb;
    envCol = mix(envCol, sampledSpecular * uEnvironmentIntensity, 0.92);
  }
  if(uShadeQuality < 0.5){
    if(uIBLEnabled > 0.5){
      vec2 brdf = texture(uBrdfLUT, vec2(ndotv, rough)).rg;
      color += envCol * (surf.f0 * brdf.x + brdf.y) * mix(0.72, 1.0, sh) * occlusion
             * mix(1.0, 0.55, clamp(waveAmt, 0.0, 1.0));
    } else {
      vec3 envF = surf.f0 + (max(vec3(1.0 - rough), surf.f0) - surf.f0) * fres;
      color += envCol * envF * (1.0 - rough * 0.75) * 0.3 * mix(0.72, 1.0, sh)
             * mix(1.0, 0.55, clamp(waveAmt, 0.0, 1.0));
    }
  }
  // Clearcoat picks up its own sharp sky reflection.
  if(surf.clearcoat > 0.001){
    float ccFres = 0.04 + 0.96 * fres;
    color += envCol * ccFres * surf.clearcoat * (1.0 - surf.ccRough * 0.8) * 0.3
           * mix(1.0, 0.6, clamp(waveAmt, 0.0, 1.0));
  }
  // Transmission (glass-ish fake, no refraction pass): face-on the surface
  // mostly shows tinted environment through it, grazing angles reflect.
  if(transmission > 0.001){
    vec3 through = envCol * mix(vec3(1.0), albedo, 0.55) * (0.4 + 0.6 * fres)
                 + color * 0.22;
    color = mix(color, through, transmission * 0.85);
  }
  // Soft sun rim: wrap-lit fresnel edge so silhouettes read against the sky.
  if(uShadeQuality < 0.5){
    float rimX = 1.0 - ndotv;
    float rimY = clamp(dot(N, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
    float rim = rimX * rimX * rimX * rimY * rimY;
    color += uSunColor * mix(albedo, vec3(1.0), uMetallic) * rim * sh
           * (0.10 + 0.25 * uMetallic) * (1.0 - rough * 0.5);
  }
  // Barely-there emissive breathing so glowing materials feel alive, not flat.
  vec3 emissive = uEmissive;
  if(uEmissiveMapEnabled > 0.5) emissive *= texture(uEmissiveMap, vUV).rgb;
  color += emissive * uEmissiveI * (0.95 + 0.05 * sin(uTime * 2.4));
  // Real alpha for the transparent pass (blend is SRC_ALPHA; post passes
  // read scene rgb only). Unset uOpacity (0) keeps the exact legacy alpha
  // (metallic) so nothing changes until the renderer forwards opacity.
  // Transmission thins face-on alpha; grazing angles stay reflective.
  float opacity = uOpacity <= 0.0 ? clamp(uMetallic, 0.0, 1.0)
                                  : clamp(uOpacity, 0.0, 1.0);
  opacity *= texAlpha;
  float alpha = clamp(opacity - transmission * 0.45 * (1.0 - fres), 0.04, 1.0);
  outColor = vec4(max(color, vec3(0.0)), alpha);
  vec3 vn = normalize(mat3(uView) * N);
  outNormal = vec4(vn * 0.5 + 0.5, clamp(rough, 0.0, 1.0));
}`;

export const VS_INST = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
layout(location=3) in vec4 iM0;
layout(location=4) in vec4 iM1;
layout(location=5) in vec4 iM2;
layout(location=6) in vec4 iM3;
layout(location=7) in vec3 iColor;
uniform mat4 uView, uProj;
out vec3 vWorld; out vec3 vNormal; out vec2 vUV; out vec3 vColor;
void main(){
  mat4 model = mat4(iM0, iM1, iM2, iM3);
  mat3 nm = mat3(iM0.xyz, iM1.xyz, iM2.xyz);
  vec4 w = model * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNormal = nm * aNormal;
  vUV = aUV;
  vColor = iColor;
  gl_Position = uProj * uView * w;
}`;

export const FS_INST = `#version 300 es
precision highp float;
in vec3 vWorld; in vec3 vNormal; in vec2 vUV; in vec3 vColor;
layout(location=0) out vec4 outColor;
layout(location=1) out vec4 outNormal;
uniform vec3 uCamPos;
uniform mat4 uView;
uniform float uMetallic, uRoughness;
uniform vec3 uEmissive;
uniform float uEmissiveI;
uniform vec3 uSunDir, uSunColor;
uniform float uSunIntensity;
uniform float uShadowEnabled;
uniform sampler2D uShadowMap;
uniform mat4 uShadowVP;
uniform float uShadowTexel;
uniform float uShadowQuality;
uniform int uNumPoints;
uniform vec3 uPointPos[8];
uniform vec3 uPointColor[8];
uniform vec2 uPointParam[8];
uniform int uNumProbes;
uniform vec3 uProbePos[8];
uniform vec3 uProbeColor[8];
uniform float uProbeRadius[8];
uniform vec3 uSkyCol, uGroundCol;
uniform sampler2D uEnvironment;
uniform float uEnvironmentEnabled, uEnvironmentIntensity, uEnvironmentMaxLod;
uniform sampler2D uIrradiance;
uniform sampler2D uBrdfLUT;
uniform float uIBLEnabled;
uniform float uGIStrength;
uniform float uShadeQuality; // 1 = shed (skip env/rim), 0/unset = full
vec2 environmentUV(vec3 d){
  d = normalize(d);
  return vec2(atan(d.z, d.x) * 0.15915494 + 0.5,
              asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
}
${SHADOW_GLSL}
vec3 fresnelSchlick(float c, vec3 f0){ float x = clamp(1.0 - c, 0.0, 1.0); float x2 = x * x; return f0 + (1.0 - f0) * (x2 * x2 * x); }
float distributionGGX(float ndoth, float a){
  float a2 = a * a;
  float d = ndoth * ndoth * (a2 - 1.0) + 1.0;
  return a2 / (3.14159265 * d * d + 1e-7);
}
float geometrySmith(float ndotv, float ndotl, float rough){
  float k = (rough + 1.0) * (rough + 1.0) / 8.0;
  return (ndotv / (ndotv * (1.0 - k) + k)) * (ndotl / (ndotl * (1.0 - k) + k));
}
vec3 brdf(vec3 N, vec3 V, vec3 L, vec3 albedo, float metallic, float rough){
  vec3 H = normalize(L + V);
  float ndotl = max(dot(N, L), 0.0);
  float ndotv = max(dot(N, V), 0.001);
  float ndoth = max(dot(N, H), 0.0);
  float vdoth = max(dot(V, H), 0.0);
  float a = max(rough * rough, 0.0025);
  vec3 f0 = mix(vec3(0.04), albedo, metallic);
  vec3 F = fresnelSchlick(vdoth, f0);
  vec3 kd = (1.0 - F) * (1.0 - metallic);
  return (kd * albedo / 3.14159265 + distributionGGX(ndoth, a) * geometrySmith(ndotv, ndotl, rough) * F / (4.0 * ndotv * ndotl + 0.001)) * ndotl;
}
void main(){
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorld);
  vec3 albedo = vColor;
  float rough = clamp(uRoughness, 0.04, 1.0);
  // Specular anti-aliasing, matching FS_MESH so batched and unbatched
  // copies of a material don't sparkle differently at distance.
  float nVar = length(fwidth(N));
  rough = clamp(sqrt(rough * rough + min(nVar * nVar * 0.25, 0.12)), 0.04, 1.0);
  float sh = shadowFactor(N);
  vec3 color = brdf(N, V, normalize(uSunDir), albedo, uMetallic, rough) * uSunColor * uSunIntensity * sh;
  for(int i = 0; i < 8; i++){
    if(i >= uNumPoints) break;
    vec3 ld = uPointPos[i] - vWorld;
    float dist = max(length(ld), 0.001);
    float range = max(uPointParam[i].y, 0.001);
    float fall = clamp(1.0 - dist / range, 0.0, 1.0);
    float att = fall * fall * (uPointParam[i].x / max(dist * dist, 0.05));
    if(att > 0.0001) color += brdf(N, V, ld / dist, albedo, uMetallic, rough) * uPointColor[i] * att;
  }
  vec3 gi = vec3(0.0);
  for(int i = 0; i < 8; i++){
    if(i >= uNumProbes) break;
    vec3 pd = uProbePos[i] - vWorld;
    float dist = max(length(pd), 0.001);
    float fall = clamp(1.0 - dist / max(uProbeRadius[i], 0.01), 0.0, 1.0);
    float att = fall * fall;
    if(att > 0.0001) gi += uProbeColor[i] * att * max(dot(N, pd / dist), 0.0);
  }
  float skyOcc = mix(0.58, 1.0, sh); // contact grounding, as FS_MESH
  color += gi * albedo * (1.0 - uMetallic) * uGIStrength * skyOcc;
  vec3 envDiffuse = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5);
  if(uIBLEnabled > 0.5){
    envDiffuse = texture(uIrradiance, environmentUV(N)).rgb * uEnvironmentIntensity;
  } else if(uEnvironmentEnabled > 0.5){
    vec3 sampledDiffuse = textureLod(uEnvironment, environmentUV(N), uEnvironmentMaxLod).rgb;
    envDiffuse = mix(envDiffuse, sampledDiffuse * uEnvironmentIntensity, 0.78);
  }
  color += envDiffuse * albedo * (1.0 - uMetallic * 0.75) * (uIBLEnabled > 0.5 ? 0.62 : 0.36) * skyOcc;
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fresX = 1.0 - ndotv; float fresX2 = fresX * fresX; float fres = fresX2 * fresX2 * fresX;
  vec3 refl = reflect(-V, N);
  if(uShadeQuality < 0.5){
    vec3 envCol = mix(uGroundCol, uSkyCol, pow(refl.y * 0.5 + 0.5, 1.35));
  if(uEnvironmentEnabled > 0.5){
    vec3 sampledSpecular = textureLod(uEnvironment, environmentUV(refl), rough * uEnvironmentMaxLod).rgb;
    envCol = mix(envCol, sampledSpecular * uEnvironmentIntensity, 0.92);
  }
    vec3 f0 = mix(vec3(0.04), albedo, uMetallic);
    if(uIBLEnabled > 0.5){
      vec2 brdf = texture(uBrdfLUT, vec2(ndotv, rough)).rg;
      color += envCol * (f0 * brdf.x + brdf.y) * mix(0.72, 1.0, sh);
    } else {
      vec3 envF = f0 + (max(vec3(1.0 - rough), f0) - f0) * fres;
      color += envCol * envF * (1.0 - rough * 0.75) * 0.3 * mix(0.72, 1.0, sh);
    }
  }
  if(uShadeQuality < 0.5){
    float rimX = 1.0 - ndotv;
    float rimY = clamp(dot(N, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
    float rim = rimX * rimX * rimX * rimY * rimY;
    color += uSunColor * mix(albedo, vec3(1.0), uMetallic) * rim * sh
           * (0.10 + 0.25 * uMetallic) * (1.0 - rough * 0.5);
  }
  color += uEmissive * uEmissiveI;
  outColor = vec4(max(color, vec3(0.0)), clamp(uMetallic, 0.0, 1.0));
  outNormal = vec4(normalize(mat3(uView) * N) * 0.5 + 0.5, clamp(uRoughness, 0.0, 1.0));
}`;

// Fast mesh fragment for simple materials (no texture / normal map /
// procedural / extended Principled fields): the FS_INST shading model with
// a uniform base colour, real opacity alpha and the emissive pulse, so a
// simple material shades the same as FS_MESH (whose extra features are all
// at their defaults for such materials — dielectric F0 is exactly 0.04)
// at a fraction of the fragment cost. Null if the FS_INST anchors drift;
// the renderer then keeps every entity on FS_MESH.
export const FS_FAST = (() => {
  const decl = 'in vec3 vWorld; in vec3 vNormal; in vec2 vUV; in vec3 vColor;';
  const albedo = 'vec3 albedo = vColor;';
  const emissive = 'color += uEmissive * uEmissiveI;';
  const alpha = 'outColor = vec4(max(color, vec3(0.0)), clamp(uMetallic, 0.0, 1.0));';
  if (!FS_INST.includes(decl) || !FS_INST.includes(albedo)
    || !FS_INST.includes(emissive) || !FS_INST.includes(alpha)) return null;
  return FS_INST
    .replace(decl, 'in vec3 vWorld; in vec3 vNormal; in vec2 vUV;\nuniform vec3 uMatColor;\nuniform float uOpacity, uTime;')
    .replace(albedo, 'vec3 albedo = uMatColor;')
    .replace(emissive, 'color += uEmissive * uEmissiveI * (0.95 + 0.05 * sin(uTime * 2.4));')
    .replace(alpha, 'outColor = vec4(max(color, vec3(0.0)), clamp(uOpacity, 0.0, 1.0));');
})();

export const VS_DEPTH = `#version 300 es
layout(location=0) in vec3 aPos;
${SKIN_GLSL}
uniform mat4 uModel, uLightVP;
void main(){
  vec3 pos = aPos;
  if(uSkinEnabled > 0.5) pos = (skinMatrix() * vec4(aPos, 1.0)).xyz;
  gl_Position = uLightVP * uModel * vec4(pos, 1.0);
}`;
export const FS_DEPTH = `#version 300 es
precision highp float;
void main(){}`;

export const VS_PART = `#version 300 es
layout(location=0) in vec3 aCorner;
layout(location=1) in vec3 iPos;
layout(location=2) in vec4 iColor;
layout(location=3) in float iSize;
uniform mat4 uView, uProj;
uniform vec3 uRight, uUp;
out vec2 vUV; out vec4 vColor;
void main(){
  vec2 c = aCorner.xy;
  vec3 w = iPos + (uRight * c.x + uUp * c.y) * iSize;
  vUV = c * 0.5 + 0.5;
  vColor = iColor;
  gl_Position = uProj * uView * vec4(w, 1.0);
}`;
export const FS_PART = `#version 300 es
precision highp float;
in vec2 vUV; in vec4 vColor;
out vec4 frag;
void main(){
  float d = length(vUV - 0.5) * 2.0;
  float a = 1.0 - smoothstep(0.1, 1.0, d);
  a *= a;
  frag = vec4(vColor.rgb * vColor.a * a, vColor.a * a);
}`;

export const VS_SKY = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 vUV;
void main(){ vUV = P[gl_VertexID] * 0.5 + 0.5; gl_Position = vec4(P[gl_VertexID], 0.9999, 1.0); }`;
export const FS_SKY = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 frag;
uniform vec3 uSkyTop, uSkyBot, uSunColor, uSunDir;
uniform float uSunI, uStars, uTime;
uniform float uSkyQuality; // 1 = shed (skip stars/wide scatter), 0/unset = full
uniform mat4 uInvVP;
float hash13(vec3 p){
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
// One-octave value noise for nebula/cloud structure (8 hashes; the sky
// is fullscreen, so this is the whole budget — shed path skips it).
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x),
        mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
        mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
void main(){
  vec4 nearp = uInvVP * vec4(vUV * 2.0 - 1.0, 0.999, 1.0);
  vec4 farp = uInvVP * vec4(vUV * 2.0 - 1.0, 0.9999, 1.0);
  vec3 rd = normalize(farp.xyz / farp.w - nearp.xyz / nearp.w);
  // Horizon-anchored gradient: uSkyBot IS the horizon color, uSkyTop the
  // zenith. The horizon band is concentrated (x2.2) so a camera pitched
  // down at a scene still sees the falloff to zenith at the top of frame
  // instead of one flat horizon-color slab filling the whole sky (the
  // flat-magenta arena sky). Below the horizon the sky falls off toward
  // a darkened ground haze instead of mirroring.
  vec3 above = mix(uSkyBot, uSkyTop, pow(clamp(rd.y * 2.2, 0.0, 1.0), 0.55));
  vec3 below = mix(uSkyBot, uSkyBot * 0.34 + uSkyTop * 0.3,
                   pow(clamp(-rd.y * 2.4, 0.0, 1.0), 0.6));
  vec3 c = mix(below, above, smoothstep(-0.04, 0.04, rd.y));
  if(uSkyQuality < 0.5 && rd.y > -0.02){
    // Nebula/cloud structure: vertically squashed noise bands tinted by
    // the horizon color, strongest low, gone by mid-sky. Breaks up the
    // gradient so the sky reads as atmosphere, not a color fill.
    float neb = vnoise(rd * vec3(3.1, 7.5, 3.1) + vec3(0.0, 0.0, sin(uTime * 0.005) * 1.5));
    neb = smoothstep(0.42, 0.92, neb);
    float band = smoothstep(-0.02, 0.14, rd.y) * (1.0 - smoothstep(0.28, 0.72, rd.y));
    c += neb * band * (uSkyBot * 0.85 + uSunColor * uSunI * 0.012);
    // Faint counter-band darkening keeps the noise from only adding up.
    c *= 1.0 - (1.0 - neb) * band * 0.16;
  }
  float sd = max(dot(rd, normalize(uSunDir)), 0.0);
  // Thin warm haze band hugging the horizon, strongest toward the sun.
  c += uSunColor * uSunI * 0.035 * pow(1.0 - abs(rd.y), 6.0) * (0.35 + 0.65 * sd);
  if(uSkyQuality > 0.5){
    // Shed: smoothstep disc/glow instead of two pow() per pixel.
    c += uSunColor * uSunI * smoothstep(0.99925, 0.99965, sd) * 7.0;
    float glow = smoothstep(0.965, 1.0, sd);
    c += uSunColor * uSunI * glow * glow * 0.35;
  } else {
    c += uSunColor * uSunI * pow(sd, 1600.0) * 7.0;   // disc (blooms)
    c += uSunColor * uSunI * pow(sd, 220.0) * 0.35;    // inner glow
  }
  if(uSkyQuality < 0.5){
    float sd2 = sd * sd;
    c += uSunColor * uSunI * sd2 * sd2 * sd2 * sd2 * sd * 0.07; // wide scatter
  }
  if(uSkyQuality < 0.5 && uStars > 0.01 && rd.y > 0.02){
    vec3 g = rd * 130.0;
    vec3 id = floor(g);
    float hh = hash13(id);
    vec3 lp = fract(g) - 0.5;
    float star = (1.0 - smoothstep(0.0, 0.16, length(lp))) * step(1.0 - uStars * 0.014, hh);
    float tw = 0.55 + 0.45 * sin(uTime * 2.0 + hh * 40.0);
    c += vec3(star * tw * 3.0) * smoothstep(0.02, 0.25, rd.y);
  }
  frag = vec4(c, 1.0);
}`;

export const VS_POST = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 vUV;
void main(){ vUV = P[gl_VertexID] * 0.5 + 0.5; gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`;

export const FS_BRIGHT = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uTex; uniform float uThreshold;
void main(){
  vec3 c = texture(uTex, vUV).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // Soft-knee excess extraction: only luminance ABOVE the threshold blooms
  // (scaled back into color), so sunlit sand/sky near threshold adds a
  // whisper while emissive neon/sun disc keep their full HDR glow. The old
  // smoothstep multiplied whole pixels, washing every bright surface.
  float knee = max(uThreshold * 0.5, 0.001);
  float soft = clamp((l - uThreshold + knee) / (2.0 * knee), 0.0, 1.0);
  float k = max(max(l - uThreshold, 0.0), soft * soft * knee) / max(l, 1e-4);
  frag = vec4(c * k, 1.0);
}`;

export const FS_BLUR = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uTex; uniform vec2 uDir;
void main(){
  float w0 = 0.227027, w1 = 0.194594, w2 = 0.121621, w3 = 0.054054, w4 = 0.016216;
  vec3 c = texture(uTex, vUV).rgb * w0;
  c += (texture(uTex, vUV + uDir).rgb + texture(uTex, vUV - uDir).rgb) * w1;
  c += (texture(uTex, vUV + uDir * 2.0).rgb + texture(uTex, vUV - uDir * 2.0).rgb) * w2;
  c += (texture(uTex, vUV + uDir * 3.0).rgb + texture(uTex, vUV - uDir * 3.0).rgb) * w3;
  c += (texture(uTex, vUV + uDir * 4.0).rgb + texture(uTex, vUV - uDir * 4.0).rgb) * w4;
  frag = vec4(c, 1.0);
}`;

export const FS_SSAO = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uDepth;
uniform sampler2D uNormal;
uniform mat4 uInvProj;
uniform vec2 uTexel;
uniform vec3 uKernel[16];
uniform float uRadius;
float viewZ(vec2 uv){
  float d = texture(uDepth, uv).x * 2.0 - 1.0;
  vec4 clip = vec4(uv * 2.0 - 1.0, d, 1.0);
  vec4 v = uInvProj * clip;
  return v.z / v.w;
}
void main(){
  float z = viewZ(vUV);
  if(z >= -0.5){ frag = vec4(1.0); return; }
  vec3 nrm = texture(uNormal, vUV).xyz * 2.0 - 1.0;
  float occ = 0.0;
  float ang = fract(sin(dot(vUV * 913.7, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
  float cs = cos(ang), sn = sin(ang);
  // Screen radius grows slightly with distance so contact AO keeps a
  // roughly constant world size instead of vanishing on far geometry.
  float radiusScale = clamp(-z * 0.055, 0.55, 1.9);
  for(int i = 0; i < 16; i++){
    vec3 k = uKernel[i];
    vec3 rot = vec3(k.x * cs - k.y * sn, k.x * sn + k.y * cs, k.z);
    // Bias the sample disc along the surface normal (it was read but
    // unused): occluders in front of the surface count, the surface's own
    // plane behind the normal does not — fewer halos on flat ground.
    vec2 off = (rot.xy + nrm.xy * 0.4) * uRadius * uTexel * 4.6 * radiusScale;
    float zs = viewZ(vUV + off);
    float dz = zs - z;
    float range = uRadius * 1.4 * radiusScale;
    if(dz > 0.02 && dz < range) occ += rot.z * clamp(1.0 - dz / range, 0.0, 1.0);
  }
  float ao = clamp(1.0 - occ * 0.4, 0.3, 1.0);
  ao = pow(ao, 1.25);
  frag = vec4(ao, ao, ao, 1.0);
}`;

export const FS_SSAO_BLUR = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uTex; uniform vec2 uTexel;
void main(){
  float s = 0.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) s += texture(uTex, vUV + vec2(float(x),float(y)) * uTexel).r;
  frag = vec4(vec3(s / 9.0), 1.0);
}`;

export const FS_SSR = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uScene;
uniform sampler2D uDepth;
uniform sampler2D uNormal;
uniform mat4 uProj, uInvProj;
uniform vec3 uCamPos;
uniform float uMaxDist, uTime;
float viewZ(vec2 uv){
  float d = texture(uDepth, uv).x * 2.0 - 1.0;
  vec4 clip = vec4(uv * 2.0 - 1.0, d, 1.0);
  vec4 v = uInvProj * clip;
  return v.z / v.w;
}
void main(){
  float z0 = viewZ(vUV);
  if(z0 >= -0.5){ frag = vec4(0.0); return; }
  vec4 clip = vec4(vUV * 2.0 - 1.0, texture(uDepth, vUV).x * 2.0 - 1.0, 1.0);
  vec4 vp = uInvProj * clip;
  vec3 pos = vp.xyz / vp.w;
  vec4 nrmSample = texture(uNormal, vUV);
  vec3 nrm = nrmSample.xyz * 2.0 - 1.0;
  float rough = nrmSample.a;
  vec3 viewDir = normalize(pos);
  vec3 refl = reflect(viewDir, normalize(nrm));
  // skip reflections pointing at the camera
  if(refl.z > 0.2){ frag = vec4(0.0); return; }
  float stepLen = uMaxDist / 20.0;
  vec3 cur = pos + refl * stepLen;
  vec3 hit = vec3(0.0);
  float hitFade = 0.0;
  for(int i = 0; i < 20; i++){
    vec4 cp = uProj * vec4(cur, 1.0);
    vec2 suv = cp.xy / cp.w * 0.5 + 0.5;
    if(suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) break;
    float sz = viewZ(suv);
    float diff = cur.z - sz;
    if(diff > 0.005 && diff < stepLen * 1.6){
      hit = texture(uScene, suv).rgb;
      // Fade hits near the screen border (reflected content there is
      // missing/clamped) and with march distance — kills edge streaks
      // and far speckle without extra steps.
      vec2 ef = smoothstep(vec2(0.0), vec2(0.12), suv)
              * smoothstep(vec2(0.0), vec2(0.12), 1.0 - suv);
      hitFade = ef.x * ef.y * (1.0 - float(i) / 26.0);
      break;
    }
    cur += refl * stepLen;
  }
  float fres = pow(1.0 - clamp(dot(-viewDir, normalize(nrm)), 0.0, 1.0), 3.0);
  float roughFade = 1.0 - rough * 0.92;
  frag = vec4(hit * fres * roughFade * roughFade * hitFade, 1.0);
}`;

export const FS_COMPOSITE = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uScene, uDepth, uBloom, uSSAO, uSSR;
uniform mat4 uInvVP;
uniform vec3 uCamPos, uSunDir, uSunColor, uFogColor;
uniform float uBloomStrength, uSSAOStrength, uSSRStrength, uVolumetric;
uniform float uFogDensity, uVignette, uGrain, uTime, uExposure, uChromatic;
uniform float uCompositeQuality; // 1 = shed, 0/unset = full
uniform float uSaturation, uContrast, uTemperature;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec2 uv = vUV;
  vec3 c;
  if(uChromatic > 0.0001 && uCompositeQuality < 0.5){
    vec2 dir = (uv - vec2(0.5)) * uChromatic;
    c.r = texture(uScene, uv + dir).r;
    c.g = texture(uScene, uv).g;
    c.b = texture(uScene, uv - dir).b;
  } else {
    c = texture(uScene, uv).rgb;
  }
  // AO darkens the scene itself, not the bloom/SSR added on top of it.
  // Disabled passes (strength 0) are not sampled at all — on software /
  // weak GPUs three full-screen HDR taps for a zero contribution is the
  // difference between playable and a slideshow.
  if(uSSAOStrength > 0.0) c *= mix(1.0, texture(uSSAO, uv).r, uSSAOStrength);
  if(uBloomStrength > 0.0) c += texture(uBloom, uv).rgb * uBloomStrength;
  if(uSSRStrength > 0.0) c += texture(uSSR, uv).rgb * uSSRStrength;

  if(uVolumetric > 0.001){
    float d = texture(uDepth, uv).x;
    vec4 wc = uInvVP * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    wc /= wc.w;
    float dist = length(wc.xyz - uCamPos);
    vec3 vd = normalize(wc.xyz - uCamPos);
    float height = exp(-max(wc.y, 0.0) * 0.04);
    float sunAmt = pow(max(dot(vd, uSunDir), 0.0), 7.0) * height;
    vec3 fogCol = uFogColor * (0.82 + 0.3 * height) + uSunColor * sunAmt * 0.8;
    // Sky pixels (depth == clear value; the sky pass writes no depth)
    // must NOT take distance fog — at far-plane distance fogF saturates
    // and repainted the whole sky flat fog color, erasing every authored
    // gradient/sunset. Sky gets only a thin horizon haze so distant
    // geometry still melts into it.
    float isSky = step(0.9999, d);
    float fogF = 1.0 - exp(-dist * uFogDensity * (0.35 + 0.65 * height));
    float haze = pow(1.0 - abs(vd.y), 5.0) * 0.2;
    float amt = mix(clamp(fogF * uVolumetric, 0.0, 0.96),
                    clamp(haze * uVolumetric, 0.0, 0.5), isSky);
    c = mix(c, fogCol, amt);
  }
  c *= uExposure;
  // Color grade in linear HDR: temperature shifts warm/cool, saturation
  // defaults to the previous 1.1 lift, contrast defaults to the previous
  // 0.32 S-curve so existing scenes keep their look.
  float temp = clamp(uTemperature, -1.0, 1.0);
  c.r *= 1.0 + temp * 0.12;
  c.b *= 1.0 - temp * 0.12;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float sat = uSaturation <= 0.0 ? 1.1 : uSaturation;
  c = max(mix(vec3(lum), c, sat), vec3(0.0));
  c = aces(c);
  // Gentle filmic contrast: blend toward a smoothstep S-curve so midtones
  // keep detail while blacks/whites gain a little punch (pre-gamma).
  float contrast = uContrast <= 0.0 ? 0.32 : uContrast;
  c = clamp(mix(c, c * c * (3.0 - 2.0 * c), contrast), 0.0, 1.0);
  // A second, milder toe keeps blacks from lifting into the fogged grey
  // that made outdoor scenes read as haze rather than shade.
  c = mix(c, c * (c * 0.35 + 0.65), 0.18);
  c = pow(c, vec3(1.0 / 2.2));
  float dd = distance(uv, vec2(0.5));
  c *= 1.0 - uVignette * smoothstep(0.42, 0.98, dd);
  float n = uCompositeQuality > 0.5
    ? fract(dot(gl_FragCoord.xy + uTime * 60.0, vec2(0.1031, 0.1030)) * 43758.5453)
    : fract(sin(dot(uv * (uTime + 13.37), vec2(12.9898, 78.233))) * 43758.5453);
  // Animated grain plus a static interleaved-gradient 1-LSB dither floor:
  // kills gradient banding even at grain 0, without temporal shimmer.
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  c += (n - 0.5) * uGrain + (ign - 0.5) / 255.0;
  frag = vec4(c, 1.0);
}`;

export const FS_FXAA = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uTex; uniform vec2 uTexel;
void main(){
  vec3 rgbNW = texture(uTex, vUV + vec2(-1.0,-1.0) * uTexel).rgb;
  vec3 rgbNE = texture(uTex, vUV + vec2( 1.0,-1.0) * uTexel).rgb;
  vec3 rgbSW = texture(uTex, vUV + vec2(-1.0, 1.0) * uTexel).rgb;
  vec3 rgbSE = texture(uTex, vUV + vec2( 1.0, 1.0) * uTexel).rgb;
  vec3 rgbM  = texture(uTex, vUV).rgb;
  vec3 l = vec3(0.299, 0.587, 0.114);
  float lNW = dot(rgbNW, l), lNE = dot(rgbNE, l), lSW = dot(rgbSW, l), lSE = dot(rgbSE, l), lM = dot(rgbM, l);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec2 dir = vec2(-((lNW+lNE-lSW-lSE)), ((lNW+lSW-lNE-lSE)));
  float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((lNW+lNE+lSW+lSE) * 0.25 * 0.0875, 1e-4));
  dir = clamp(dir * rcpDirMin, vec2(-8.0), vec2(8.0)) * uTexel;
  vec3 a = 0.5 * (texture(uTex, vUV + dir*(1.0/3.0-0.5)).rgb + texture(uTex, vUV + dir*(2.0/3.0-0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture(uTex, vUV - dir*0.5).rgb + texture(uTex, vUV + dir*0.5).rgb);
  float lB = dot(b, l);
  frag = vec4((lB < lMin || lB > lMax) ? a : b, 1.0);
}`;

export const FS_FALLBACK = `#version 300 es
precision highp float;
in vec3 vWorld; in vec3 vNormal; in vec2 vUV;
out vec4 frag;
uniform vec3 uMatColor;
uniform vec3 uSunDir, uSunColor;
uniform float uSunIntensity;
uniform vec3 uSkyCol, uGroundCol;
void main(){
  vec3 N = length(vNormal) > 1e-6 ? normalize(vNormal) : vec3(0.0, 1.0, 0.0);
  // uSunDir points TO the sun in every other shader; the negated form
  // lit fallback materials from the opposite side.
  float ndl = max(dot(N, normalize(uSunDir)), 0.0);
  vec3 c = uMatColor * (uSkyCol * 0.55 + uGroundCol * 0.25 + uSunColor * uSunIntensity * ndl * 0.35);
  frag = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0/2.2)), 1.0);
}`;

export const VS_LINES = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aColor;
uniform mat4 uView, uProj;
out vec4 vColor;
void main(){ vColor = aColor; gl_Position = uProj * uView * vec4(aPos, 1.0); }`;
export const FS_LINES = `#version 300 es
precision highp float;
in vec4 vColor; out vec4 frag;
void main(){ frag = vColor; }`;
