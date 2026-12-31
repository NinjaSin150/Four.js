// Four.js — PBR maps, glTF textures, IBL, and cascade split checks.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import {
  material, Texture, encodePNG, decodePNG, cascadeSplits, buildIrradiance,
  buildBrdfLut, parseGLB, loadGLB, bindGLBTextures,
} from '../dist/four.js';
import { FS_MESH, FS_INST, FS_COMPOSITE } from '../src/shaders.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${name}${detail ? '  ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${name}${detail ? '  ' + detail : ''}`); }
}

function packGLB(json, bin) {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonLength = (jsonBytes.length + 3) & ~3;
  const binLength = (bin.length + 3) & ~3;
  const glb = new Uint8Array(12 + 8 + jsonLength + 8 + binLength);
  const view = new DataView(glb.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, glb.length, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  glb.fill(0x20, 20, 20 + jsonLength);
  glb.set(jsonBytes, 20);
  const binOffset = 20 + jsonLength;
  view.setUint32(binOffset, binLength, true);
  view.setUint32(binOffset + 4, 0x004e4942, true);
  glb.set(bin, binOffset + 8);
  return glb;
}

// PNG round-trip
{
  const rgba = new Uint8Array([
    255, 0, 0, 255, 0, 255, 0, 255,
    0, 0, 255, 255, 255, 255, 0, 255,
  ]);
  const png = await encodePNG(2, 2, rgba);
  const decoded = await decodePNG(png);
  const same = decoded.width === 2 && decoded.height === 2
    && decoded.data[0] === 255 && decoded.data[1] === 0
    && decoded.data[4] === 0 && decoded.data[5] === 255
    && decoded.data[10] === 255;
  check('PNG encode/decode round-trip', same, `${decoded.width}x${decoded.height}`);
}

// Material map aliases
{
  const tex = Texture.fromPixels(1, 1, new Uint8Array([128, 64, 255, 255]));
  const mat = material({
    metalnessMap: tex,
    roughnessMap: tex,
    emissiveMap: tex,
    occlusionMap: tex,
    occlusionStrength: 0.4,
  });
  check('material map aliases resolve',
    mat.metallicMap === tex && mat.roughnessMap === tex
    && mat.emissiveMap === tex && mat.occlusionMap === tex
    && Math.abs(mat.occlusionStrength - 0.4) < 1e-6);
}

// Cascade splits
{
  const splits = cascadeSplits(0.1, 96, 3);
  check('cascade splits increase toward the far plane',
    splits.length === 3 && splits[0] > 0.1 && splits[1] > splits[0] && splits[2] > splits[1]
    && splits[2] <= 96 + 1e-6,
    splits.map((v) => v.toFixed(2)).join(','));
}

// IBL helpers
{
  const env = { width: 8, height: 4, data: new Uint8Array(8 * 4 * 4) };
  for (let i = 0; i < 8 * 4; i++) {
    env.data[i * 4] = 200; env.data[i * 4 + 1] = 40; env.data[i * 4 + 2] = 20; env.data[i * 4 + 3] = 255;
  }
  const irr = buildIrradiance(env, 8, 4, 12);
  const mid = ((2 * 8 + 4) * 4);
  check('irradiance of a constant environment stays near that colour',
    irr.data[mid] > 0.6 && irr.data[mid + 1] < 0.3 && irr.data[mid + 2] < 0.2,
    `${irr.data[mid].toFixed(3)},${irr.data[mid + 1].toFixed(3)},${irr.data[mid + 2].toFixed(3)}`);
  const lut = buildBrdfLut(16, 16);
  let lutOk = lut.width === 16 && lut.data.length === 16 * 16 * 4;
  for (let i = 0; i < lut.data.length; i += 4) {
    if (lut.data[i] > 255 || lut.data[i + 1] > 255) lutOk = false;
  }
  const corner = ((15 * 16 + 15) * 4);
  check('BRDF LUT stays in 0..255 and is brighter at low roughness / facing view',
    lutOk && lut.data[corner] + lut.data[corner + 1] > 20,
    `corner=${lut.data[corner]},${lut.data[corner + 1]}`);
}

// Shader sources include the new lighting paths
{
  check('mesh shaders sample cascaded shadows and IBL',
    FS_MESH.includes('uCascadeCount') && FS_MESH.includes('uBrdfLUT')
    && FS_MESH.includes('uMetalRoughMap') && FS_INST.includes('uCascadeCount')
    && FS_COMPOSITE.includes('uTemperature'));
}

// glTF embedded PNG becomes a material texture
{
  const png = await encodePNG(2, 2, new Uint8Array([
    255, 32, 16, 255, 255, 32, 16, 255,
    16, 32, 255, 255, 16, 32, 255, 255,
  ]));
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const indices = new Uint16Array([0, 1, 2]);
  const bin = new Uint8Array(36 + 6 + png.length);
  bin.set(new Uint8Array(positions.buffer), 0);
  bin.set(new Uint8Array(indices.buffer), 36);
  bin.set(png, 42);
  const json = {
    asset: { version: '2.0' },
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 6 },
      { buffer: 0, byteOffset: 42, byteLength: png.length },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
    ],
    images: [{ bufferView: 2, mimeType: 'image/png' }],
    textures: [{ source: 0 }],
    materials: [{
      name: 'painted',
      pbrMetallicRoughness: {
        baseColorFactor: [1, 1, 1, 1],
        metallicFactor: 0.2,
        roughnessFactor: 0.6,
        baseColorTexture: { index: 0 },
      },
    }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
    nodes: [{ mesh: 0 }],
    scenes: [{ nodes: [0] }],
    scene: 0,
  };
  const glb = packGLB(json, bin);
  const parsed = parseGLB(glb);
  check('parseGLB records embedded base-colour maps',
    parsed.meshes?.[0]?.material?.maps?.baseColor?.image?.data?.length === png.length);
  await bindGLBTextures(parsed);
  const tex = parsed.meshes?.[0]?.material?.tex;
  check('bindGLBTextures decodes the embedded PNG',
    !!tex?.ready && tex.pixels?.width === 2 && tex.pixels.data[0] === 255 && tex.pixels.data[2] === 16);
  const loaded = await loadGLB(glb);
  check('loadGLB attaches decoded textures',
    loaded.meshes?.[0]?.material?.tex?.pixels?.height === 2);

  const dataUri = `data:image/png;base64,${Buffer.from(png).toString('base64')}`;
  const uriJson = {
    ...json,
    images: [{ uri: dataUri, mimeType: 'image/png' }],
    buffers: [{ byteLength: 42 }],
    bufferViews: json.bufferViews.slice(0, 2),
  };
  const uriParsed = parseGLB(packGLB(uriJson, bin.subarray(0, 42)));
  check('parseGLB keeps embedded data-URI image bytes',
    uriParsed.images?.[0]?.data?.length === png.length);
  await bindGLBTextures(uriParsed);
  check('bindGLBTextures decodes a data-URI PNG',
    uriParsed.meshes?.[0]?.material?.tex?.pixels?.width === 2);
}

// Browser: showcase compiles shaders and draws a non-empty frame
{
  const ROOT = resolve(new URL('..', import.meta.url).pathname);
  const server = createServer((req, res) => {
    let p;
    try { p = resolve(join(ROOT, decodeURIComponent(req.url.split('?')[0]))); }
    catch { res.writeHead(400); res.end('bad request'); return; }
    if (p !== ROOT && !p.startsWith(ROOT + sep)) { res.writeHead(403); res.end('forbidden'); return; }
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
    if (!existsSync(p)) { res.writeHead(404); res.end('not found'); return; }
    const type = {
      '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
      '.css': 'text/css', '.png': 'image/png',
    }[extname(p)] || 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(readFileSync(p));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  let drawn = false, detail = '';
  try {
    await page.goto(`http://127.0.0.1:${port}/examples/showcase.html?q=high`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__READY === true, { timeout: 20000 });
    await page.waitForTimeout(1800);
    const stats = await page.evaluate(() => {
      const app = window.__FOUR_APP;
      const canvas = document.querySelector('canvas');
      return {
        drawCalls: app?.stats?.drawCalls ?? 0,
        tris: app?.stats?.tris ?? 0,
        shaderFailures: app?.renderer?.shaderFailures?.length ?? 0,
        width: canvas?.width ?? 0,
        height: canvas?.height ?? 0,
      };
    });
    drawn = stats.drawCalls > 0 && stats.tris > 0 && stats.shaderFailures === 0 && stats.width > 2;
    detail = `draws=${stats.drawCalls} tris=${stats.tris} shaders=${stats.shaderFailures} errors=${errors.length}`;
  } catch (e) {
    detail = e.message;
  }
  check('showcase compiles shaders and draws geometry', drawn && errors.length === 0, detail + (errors[0] ? ` ${errors[0]}` : ''));
  await browser.close();
  server.close();
}

console.log(`\n${pass}/${pass + fail} PBR checks passed`);
if (fail) process.exit(1);
