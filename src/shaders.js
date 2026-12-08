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
uniform int uNumPoints;
uniform vec3 uPointPos[8];
uniform vec3 uPointColor[8];
uniform vec2 uPointParam[8];
uniform int uNumProbes;
uniform vec3 uProbePos[8];
uniform vec3 uProbeColor[8];
uniform float uProbeRadius[8];
uniform vec3 uSkyCol, uGroundCol;
uniform float uFogDensity;
uniform vec3 uFogColor;
uniform float uGIStrength;
uniform float uTime;

float shadowFactor(vec3 n){
  if(uShadowEnabled < 0.5) return 1.0;
  vec4 lp = uShadowVP * vec4(vWorld + n * 0.035, 1.0);
  vec3 p = lp.xyz / lp.w * 0.5 + 0.5;
  if(p.z > 1.0 || p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
  float s = 0.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
    float d = texture(uShadowMap, p.xy + vec2(float(x),float(y)) * uShadowTexel).r;
    s += (p.z - 0.0022) > d ? 0.0 : 1.0;
  }
  return s / 9.0;
}
vec3 fresnelSchlick(float c, vec3 f0){ return f0 + (1.0 - f0) * pow(clamp(1.0 - c, 0.0, 1.0), 5.0); }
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
  float D = distributionGGX(ndoth, a);
  float G = geometrySmith(ndotv, ndotl, rough);
  vec3 F = fresnelSchlick(vdoth, f0);
  vec3 spec = D * G * F / (4.0 * ndotv * ndotl + 0.001);
  vec3 kd = (1.0 - F) * (1.0 - metallic);
  return (kd * albedo / 3.14159265 + spec) * ndotl;
}
void main(){
  vec3 albedo = uMatColor;
  if(uTexEnabled > 0.5) albedo *= texture(uTex, vUV).rgb;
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
  vec3 V = normalize(uCamPos - vWorld);
  float rough = clamp(uRoughness, 0.04, 1.0);
  // Specular anti-aliasing: widen the GGX lobe where the normal field varies
  // fast across a pixel (distant / grazing geometry) instead of sparkling.
  float nVar = length(fwidth(N));
  rough = clamp(sqrt(rough * rough + min(nVar * nVar * 0.25, 0.12)), 0.04, 1.0);
  float sh = shadowFactor(N);
  vec3 color = brdf(N, V, normalize(uSunDir), albedo, uMetallic, rough) * uSunColor * uSunIntensity * sh;

  for(int i = 0; i < 8; i++){
    if(i >= uNumPoints) break;
    vec3 ld = uPointPos[i] - vWorld;
    float dist = max(length(ld), 0.001);
    vec3 ldn = ld / dist;
    float range = max(uPointParam[i].y, 0.001);
    float att = pow(clamp(1.0 - dist / range, 0.0, 1.0), 2.0) * (uPointParam[i].x / max(dist * dist, 0.05));
    color += brdf(N, V, ldn, albedo, uMetallic, rough) * uPointColor[i] * att;
  }
  // Lumen-style indirect bounce from irradiance probes (low frequency, diffuse only)
  vec3 gi = vec3(0.0);
  for(int i = 0; i < 8; i++){
    if(i >= uNumProbes) break;
    vec3 pd = uProbePos[i] - vWorld;
    float dist = max(length(pd), 0.001);
    float att = pow(clamp(1.0 - dist / max(uProbeRadius[i], 0.01), 0.0, 1.0), 2.0);
    float ndl = max(dot(N, pd / dist), 0.0);
    gi += uProbeColor[i] * att * ndl;
  }
  color += gi * albedo * (1.0 - uMetallic) * uGIStrength;
  color += mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * albedo * (1.0 - uMetallic * 0.75) * 0.55;
  // Environment reflection with roughness-aware Schlick fresnel (Lagarde):
  // grazing angles pick up the sky/ground gradient, metals tint it by albedo.
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndotv, 5.0);
  vec3 refl = reflect(-V, N);
  vec3 envCol = mix(uGroundCol, uSkyCol, refl.y * 0.5 + 0.5);
  vec3 f0 = mix(vec3(0.04), albedo, uMetallic);
  vec3 envF = f0 + (max(vec3(1.0 - rough), f0) - f0) * fres;
  color += envCol * envF * (1.0 - rough * 0.75) * 0.32;
  // Soft sun rim: wrap-lit fresnel edge so silhouettes read against the sky.
  float rim = pow(1.0 - ndotv, 3.0)
            * pow(clamp(dot(N, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0), 2.0);
  color += uSunColor * mix(albedo, vec3(1.0), uMetallic) * rim * sh
         * (0.10 + 0.25 * uMetallic) * (1.0 - rough * 0.5);
  // Barely-there emissive breathing so glowing materials feel alive, not flat.
  color += uEmissive * uEmissiveI * (0.95 + 0.05 * sin(uTime * 2.4));
  outColor = vec4(max(color, vec3(0.0)), clamp(uMetallic, 0.0, 1.0));
  vec3 vn = normalize(mat3(uView) * N);
  outNormal = vec4(vn * 0.5 + 0.5, clamp(uRoughness, 0.0, 1.0));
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
uniform int uNumPoints;
uniform vec3 uPointPos[8];
uniform vec3 uPointColor[8];
uniform vec2 uPointParam[8];
uniform int uNumProbes;
uniform vec3 uProbePos[8];
uniform vec3 uProbeColor[8];
uniform float uProbeRadius[8];
uniform vec3 uSkyCol, uGroundCol;
uniform float uGIStrength;
float shadowFactor(vec3 n){
  if(uShadowEnabled < 0.5) return 1.0;
  vec4 lp = uShadowVP * vec4(vWorld + n * 0.035, 1.0);
  vec3 p = lp.xyz / lp.w * 0.5 + 0.5;
  if(p.z > 1.0 || p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
  float s = 0.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
    float d = texture(uShadowMap, p.xy + vec2(float(x),float(y)) * uShadowTexel).r;
    s += (p.z - 0.0022) > d ? 0.0 : 1.0;
  }
  return s / 9.0;
}
vec3 fresnelSchlick(float c, vec3 f0){ return f0 + (1.0 - f0) * pow(clamp(1.0 - c, 0.0, 1.0), 5.0); }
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
  float sh = shadowFactor(N);
  vec3 color = brdf(N, V, normalize(uSunDir), albedo, uMetallic, rough) * uSunColor * uSunIntensity * sh;
  for(int i = 0; i < 8; i++){
    if(i >= uNumPoints) break;
    vec3 ld = uPointPos[i] - vWorld;
    float dist = max(length(ld), 0.001);
    float range = max(uPointParam[i].y, 0.001);
    float att = pow(clamp(1.0 - dist / range, 0.0, 1.0), 2.0) * (uPointParam[i].x / max(dist * dist, 0.05));
    color += brdf(N, V, ld / dist, albedo, uMetallic, rough) * uPointColor[i] * att;
  }
  vec3 gi = vec3(0.0);
  for(int i = 0; i < 8; i++){
    if(i >= uNumProbes) break;
    vec3 pd = uProbePos[i] - vWorld;
    float dist = max(length(pd), 0.001);
    float att = pow(clamp(1.0 - dist / max(uProbeRadius[i], 0.01), 0.0, 1.0), 2.0);
    gi += uProbeColor[i] * att * max(dot(N, pd / dist), 0.0);
  }
  color += gi * albedo * (1.0 - uMetallic) * uGIStrength;
  color += mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * albedo * (1.0 - uMetallic * 0.75) * 0.55;
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndotv, 5.0);
  vec3 refl = reflect(-V, N);
  vec3 envCol = mix(uGroundCol, uSkyCol, refl.y * 0.5 + 0.5);
  vec3 f0 = mix(vec3(0.04), albedo, uMetallic);
  vec3 envF = f0 + (max(vec3(1.0 - rough), f0) - f0) * fres;
  color += envCol * envF * (1.0 - rough * 0.75) * 0.32;
  float rim = pow(1.0 - ndotv, 3.0)
            * pow(clamp(dot(N, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0), 2.0);
  color += uSunColor * mix(albedo, vec3(1.0), uMetallic) * rim * sh
         * (0.10 + 0.25 * uMetallic) * (1.0 - rough * 0.5);
  color += uEmissive * uEmissiveI;
  outColor = vec4(max(color, vec3(0.0)), clamp(uMetallic, 0.0, 1.0));
  outNormal = vec4(normalize(mat3(uView) * N) * 0.5 + 0.5, clamp(uRoughness, 0.0, 1.0));
}`;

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
  float a = smoothstep(1.0, 0.1, d);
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
uniform mat4 uInvVP;
float hash13(vec3 p){
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
void main(){
  vec4 nearp = uInvVP * vec4(vUV * 2.0 - 1.0, 0.999, 1.0);
  vec4 farp = uInvVP * vec4(vUV * 2.0 - 1.0, 0.9999, 1.0);
  vec3 rd = normalize(farp.xyz / farp.w - nearp.xyz / nearp.w);
  float h = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 c = mix(uSkyBot, uSkyTop, pow(h, 0.85));
  c += uSunColor * uSunI * 0.035 * pow(1.0 - abs(rd.y), 7.0);
  float sd = max(dot(rd, normalize(uSunDir)), 0.0);
  c += uSunColor * uSunI * pow(sd, 1800.0) * 8.0;
  c += uSunColor * uSunI * pow(sd, 10.0) * 0.22;
  if(uStars > 0.01 && rd.y > 0.02){
    vec3 g = rd * 130.0;
    vec3 id = floor(g);
    float hh = hash13(id);
    vec3 lp = fract(g) - 0.5;
    float star = smoothstep(0.16, 0.0, length(lp)) * step(1.0 - uStars * 0.014, hh);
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
  float k = smoothstep(uThreshold, uThreshold + 0.6, l);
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
  for(int i = 0; i < 16; i++){
    vec3 k = uKernel[i];
    vec3 rot = vec3(k.x * cs - k.y * sn, k.x * sn + k.y * cs, k.z);
    vec2 off = rot.xy * uRadius * uTexel * 3.2;
    float zs = viewZ(vUV + off);
    float dz = zs - z;
    if(dz > 0.02 && dz < uRadius * 1.4) occ += rot.z * clamp(1.0 - dz / (uRadius * 1.4), 0.0, 1.0);
  }
  float ao = clamp(1.0 - occ * 0.30, 0.0, 1.0);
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
  for(int i = 0; i < 20; i++){
    vec4 cp = uProj * vec4(cur, 1.0);
    vec2 suv = cp.xy / cp.w * 0.5 + 0.5;
    if(suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) break;
    float sz = viewZ(suv);
    float diff = cur.z - sz;
    if(diff > 0.005 && diff < stepLen * 2.5){
      hit = texture(uScene, suv).rgb;
      break;
    }
    cur += refl * stepLen;
  }
  float fres = pow(1.0 - clamp(dot(-viewDir, normalize(nrm)), 0.0, 1.0), 3.0);
  frag = vec4(hit * fres * (1.0 - rough * 0.92), 1.0);
}`;

export const FS_COMPOSITE = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uScene, uDepth, uBloom, uSSAO, uSSR;
uniform mat4 uInvVP;
uniform vec3 uCamPos, uSunDir, uSunColor, uFogColor;
uniform float uBloomStrength, uSSAOStrength, uSSRStrength, uVolumetric;
uniform float uFogDensity, uVignette, uGrain, uTime, uExposure, uChromatic;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec2 uv = vUV;
  vec3 c;
  if(uChromatic > 0.0001){
    vec2 dir = (uv - vec2(0.5)) * uChromatic;
    c.r = texture(uScene, uv + dir).r;
    c.g = texture(uScene, uv).g;
    c.b = texture(uScene, uv - dir).b;
  } else {
    c = texture(uScene, uv).rgb;
  }
  c += texture(uBloom, uv).rgb * uBloomStrength;
  vec3 ssr = texture(uSSR, uv).rgb;
  c += ssr * uSSRStrength;
  float ao = texture(uSSAO, uv).r;
  c *= mix(1.0, ao, uSSAOStrength);

  if(uVolumetric > 0.001){
    float d = texture(uDepth, uv).x;
    vec4 wc = uInvVP * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    wc /= wc.w;
    float dist = length(wc.xyz - uCamPos);
    float fogF = 1.0 - exp(-dist * uFogDensity);
    float height = exp(-max(wc.y, 0.0) * 0.025);
    vec3 vd = normalize(wc.xyz - uCamPos);
    float sunAmt = pow(max(dot(vd, uSunDir), 0.0), 6.0) * height;
    vec3 fogCol = uFogColor + uSunColor * sunAmt * 0.65;
    c = mix(c, fogCol, clamp(fogF * uVolumetric, 0.0, 1.0));
  }
  c *= uExposure;
  // Gentle saturation lift in linear HDR so ACES keeps its filmic rolloff
  // without the slightly washed-out look.
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(lum), c, 1.07), vec3(0.0));
  c = aces(c);
  c = pow(c, vec3(1.0 / 2.2));
  float dd = distance(uv, vec2(0.5));
  c *= 1.0 - uVignette * smoothstep(0.38, 0.98, dd);
  float n = fract(sin(dot(uv * (uTime + 13.37), vec2(12.9898, 78.233))) * 43758.5453);
  // Grain plus a 1-LSB dither floor: kills gradient banding even at grain 0.
  c += (n - 0.5) * (uGrain + 1.0 / 255.0);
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
  vec3 N = normalize(vNormal);
  float ndl = max(dot(N, normalize(-uSunDir)), 0.0);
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
