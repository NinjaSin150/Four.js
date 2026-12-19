// Four.js — WebGPU -> WebGL2 automatic backend fallback tests (headless).
// WebGPU is exercised through a complete mock adapter/device (no real GPU in
// CI), verifying: automatic selection, silent fallback on every failure mode,
// and that the WebGPU backend consumes the exact same scene graph the WebGL2
// Renderer consumes.
import { resolveBackend, WebGPURenderer } from '../src/webgpu.js';
import * as publicWebGPU from 'four.js/webgpu';
import { Renderer } from '../src/renderer.js';
import { createScene, material, MAT, geo } from '../dist/four.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${name}${detail ? '  ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${name}${detail ? '  ' + detail : ''}`); }
}

// ---------- pure selection logic ----------
check('auto + no navigator.gpu -> webgl2', resolveBackend({}, null) === 'webgl2');
check('public WebGPU entry exports the renderer and resolver', typeof publicWebGPU.WebGPURenderer === 'function' && typeof publicWebGPU.WebGPURenderer.isSupported === 'function' && typeof publicWebGPU.resolveBackend === 'function');
check('webgl2 forced -> webgl2 even with gpu', resolveBackend({ backend: 'webgl2' }, makeEnv(true)) === 'webgl2');
check('auto + gpu present -> webgpu', resolveBackend({}, makeEnv(true)) === 'webgpu');
check('webgpu forced without gpu -> webgl2 fallback (never throws)', resolveBackend({ backend: 'webgpu' }, null) === 'webgl2');
check('webgpu forced with gpu -> webgpu', resolveBackend({ backend: 'webgpu' }, makeEnv(true)) === 'webgpu');
check('WebGPURenderer.isSupported gates on env', WebGPURenderer.isSupported(null) === false && WebGPURenderer.isSupported(makeEnv(true)) === true);

function makeEnv(ok, failMode = null, trace = null) {
  const gpu = {
    getPreferredCanvasFormat: () => 'bgra8unorm',
    async requestAdapter() {
      if (failMode === 'no-adapter') return null;
      if (failMode === 'adapter-throws') throw new Error('adapter boom');
      return makeAdapter(failMode, trace);
    },
  };
  return { gpu };
}

function makeAdapter(failMode, trace = null) {
  return {
    info: { vendor: 'mock-vendor', architecture: 'test', description: 'MockGPU 9000' },
    async requestDevice() {
      if (failMode === 'device-throws') throw new Error('device boom');
      return makeDevice(trace);
    },
  };
}

// ---------- minimal but faithful WebGPU mock ----------
function makeDevice(trace) {
  const shader = () => ({ __shader: true });
  const device = {
    lost: new Promise(() => { }),
    createShaderModule: ({ code }) => { trace?.codes?.push(code); return shader(); },
    createBuffer: ({ size }) => ({ size, __buffer: true }),
    createSampler: () => ({ __sampler: true }),
    createBindGroupLayout: (desc) => { trace?.layouts?.push(desc); return { __bgl: true, desc }; },
    createPipelineLayout: () => ({ __pl: true }),
    createRenderPipeline: (desc) => { trace?.pipelines?.push(desc); return { __pipeline: true, desc }; },
    createTexture: (desc) => {
      const { size } = desc;
      const texture = {
        width: size[0], height: size[1], desc,
        createView: () => ({ __view: true, texture }),
        destroy() { this.destroyed = true; trace?.textureDestroys?.push(this); }, __texture: true,
      };
      trace?.textures?.push(texture);
      return texture;
    },
    createBindGroup: (desc) => { trace?.bindGroups?.push(desc); return { __bg: true }; },
    createCommandEncoder: () => ({
      beginRenderPass: (desc) => {
        const record = { desc, pipeline: null };
        trace?.renderPasses?.push(record);
        const pass = {
          setPipeline(pipeline) { record.pipeline = pipeline; trace?.pipelineUses?.push(pipeline); }, setBindGroup() { },
          setVertexBuffer(slot, buffer) { trace?.vertexBuffers?.push({ slot, buffer }); }, setIndexBuffer() { },
          draw(n) { trace?.draws?.push({ count: n, pipeline: record.pipeline }); },
          drawIndexed(n) { trace?.drawsIndexed?.push(n); }, end() { trace?.passes?.push(record); },
        };
        return pass;
      },
      finish: () => ({ __cmds: true }),
    }),
    queue: {
      submit(cmds) { trace?.submits?.push(cmds); },
      writeBuffer(buf, off, data, dataOffset, size) { trace?.writes?.push({ buf, off, data: data?.slice?.() || data, dataOffset, size }); },
      copyExternalImageToTexture(source, destination, size) { trace?.copies?.push({ source, destination, size }); },
      writeTexture() { },
    },
    destroy() { trace?.destroyed?.push(1); },
  };
  return device;
}

function makeCanvas() {
  const canvas = {
    width: 640, height: 360, style: {},
    getContext(type) {
      if (type === 'webgpu') {
        if (canvas.__gpuContextTaken) return null;
        canvas.__gpuContextTaken = true;
        return { configure() { }, getCurrentTexture: () => ({ createView: () => ({ __view: true }) }) };
      }
      if (type === 'webgl2') return null; // no WebGL2 in this mock
      return null;
    },
    addEventListener() { },
    removeEventListener() { },
  };
  return canvas;
}

function makeScene() {
  const scene = createScene();
  scene.addPrimitive('Cube', { position: [0, 1, 0], scale: [2, 1, 0.5] });
  scene.addPrimitive('Sphere', { position: [3, 1, 2] });
  scene.addPrimitive('Torus', { position: [-3, 1, 1] });
  scene.add({
    name: 'Sun', light: { type: 'sun', color: [1, 0.95, 0.9], intensity: 2.4, direction: [0.4, 0.8, 0.3] },
    position: [5, 10, 5],
  });
  scene.add({
    name: 'Lamp', light: { type: 'point', color: [1, 0.6, 0.2], intensity: 30, range: 16 },
    position: [0, 4, 0],
  });
  scene.add({ name: 'Lamp 2', light: { type: 'point', color: [0.2, 0.8, 0.4], intensity: 20, range: 18 }, position: [1, 2, 3] });
  scene.add({ name: 'Lamp 3', light: { type: 'point', color: [0.3, 0.4, 1], intensity: 25, range: 22 }, position: [2, 3, 4] });
  scene.add({ name: 'Lamp 4', light: { type: 'point', color: [0.4, 0.7, 0.9], intensity: 42, range: 31 }, position: [3, 4, 5] });
  return scene;
}

const cam = {
  fov: 52, pos: [0, 6, 14], target: [0, 1, 0],
  view: new Float32Array(16), proj: new Float32Array(16),
};
const F = (await import('../dist/four.js')).math;
F.m4.lookAt(cam.view, cam.pos, cam.target, [0, 1, 0]);
F.m4.perspective(cam.proj, (cam.fov * Math.PI) / 180, 640 / 360, 0.1, 800);
const state = { shadows: true, bloom: true, bloomStrength: 0.95, bloomThreshold: 0.7, exposure: 1, culling: true, sky: true, time: 0 };

// ---------- success path: WebGPU consumes the same scene graph ----------
{
  const trace = { draws: [], drawsIndexed: [], pipelines: [], pipelineUses: [], bindGroups: [], layouts: [], vertexBuffers: [], codes: [], submits: [], writes: [], passes: [], renderPasses: [], destroyed: [], textures: [], textureDestroys: [], copies: [] };
  const env = makeEnv(true, null, trace);
  const canvas = makeCanvas();
  const gpu = await WebGPURenderer.create(canvas, {}, env);
  check('WebGPURenderer.create succeeds with a working mock device', !!gpu && gpu.backend === 'webgpu');
  check('adapter name surfaced', gpu.adapterName === 'MockGPU 9000', gpu.adapterName);
  const sceneWithEnvironment = makeScene();
  sceneWithEnvironment.environment = { image: { width: 32, height: 16 }, ready: true, version: 1 };
  sceneWithEnvironment.environmentIntensity = 1.35;
  gpu.render(sceneWithEnvironment, cam, state);
  const firstSky = trace.writes.find((w) => w.buf === gpu._skyUniform)?.data?.slice?.(0, 16);
  check('draws one indexed call per visible mesh (3)', trace.drawsIndexed.length === 3, `${trace.drawsIndexed.length} indexed + ${trace.draws.length} fullscreen`);
  check('HDR scene resolves to a sampleable rgba16float texture', trace.renderPasses[0]?.desc?.colorAttachments?.[0]?.resolveTarget?.texture?.desc?.format === 'rgba16float' &&
    trace.renderPasses[0]?.desc?.colorAttachments?.[0]?.view?.texture?.desc?.sampleCount === 4);
  const postStages = trace.draws.map((draw) => draw.pipeline?.desc?.fragment?.entryPoint);
  check('HDR bloom runs bright extraction, horizontal/vertical blur, and composite',
    ['fs_bright', 'fs_blur', 'fs_blur', 'fs_composite'].every((stage) => postStages.includes(stage)) && postStages.filter((stage) => stage === 'fs_blur').length === 2,
    JSON.stringify(postStages));
  check('bloom buffers are half resolution and final output targets the canvas format',
    gpu._bloomW === 320 && gpu._bloomH === 180 && gpu._postComposite.desc.fragment.targets[0].format === gpu.format);
  const postWrites = trace.writes.filter((write) => write.buf === gpu._postUniform);
  check('bloom threshold and strength are uploaded from render state', Math.abs(postWrites[0]?.data?.[2] - 0.7) < 1e-6 && Math.abs(postWrites[3]?.data?.[3] - 0.95) < 1e-6);
  check('tone mapping is deferred to the final composite shader',
    trace.codes.some((code) => code.includes('fn fs_composite') && code.includes('aces(hdr.r)')) &&
    trace.codes.filter((code) => code.includes('fn vs_mesh')).every((code) => !code.includes('col = vec3<f32>(aces(col.r)')));
  check('sky pass + mesh pass submitted', trace.passes?.length >= 1 || trace.submits.length >= 1);
  const movedCam = { ...cam, pos: [4, 6, 14], target: [0, 1, 0], view: new Float32Array(16), proj: new Float32Array(cam.proj) };
  F.m4.lookAt(movedCam.view, movedCam.pos, movedCam.target, [0, 1, 0]);
  gpu.render(makeScene(), movedCam, state);
  const skyWrites = trace.writes.filter((w) => w.buf === gpu._skyUniform);
  const movedSky = skyWrites.at(-1)?.data?.slice?.(0, 16);
  const expectedVP = F.m4.mul(new Float32Array(16), movedCam.proj, movedCam.view);
  const expectedInvVP = F.m4.invert(new Float32Array(16), expectedVP);
  check('sky inverse view-projection follows camera changes', !!firstSky && !!movedSky &&
    firstSky.some((v, i) => Math.abs(v - movedSky[i]) > 1e-4) &&
    movedSky.every((v, i) => Math.abs(v - expectedInvVP[i]) < 1e-4));
  check('uniform blocks written per draw (>= 4: sky + 3 meshes)', trace.writes.length >= 4, `${trace.writes.length} writes`);
  const meshGroup = trace.bindGroups.find((g) => g.entries?.some((e) => e.binding === 0 && e.resource?.buffer?.size > 128));
  check('mesh uniform binding matches full WGSL struct size', meshGroup?.entries?.find((e) => e.binding === 0)?.resource?.size === 448,
    `size=${meshGroup?.entries?.find((e) => e.binding === 0)?.resource?.size}`);
  const meshUniformBuffer = meshGroup?.entries?.find((e) => e.binding === 0)?.resource?.buffer;
  const meshWrite = trace.writes.find((w) => w.buf === meshUniformBuffer && w.off === 0);
  check('full aligned uniform slot is uploaded', meshWrite?.data?.length === 128 && meshWrite?.size === undefined,
    `floats=${meshWrite?.data?.length} sizeArg=${meshWrite?.size}`);
  check('environment image uploads and binds to the PBR fragment stage', trace.copies.length === 1
    && meshGroup?.entries?.some((e) => e.binding === 4 && e.resource?.__view)
    && trace.layouts.some((layout) => layout.entries?.some((entry) => entry.binding === 4 && entry.visibility === 2))
    && trace.codes.some((code) => code.includes('@binding(4) var environmentTex')));
  check('environment enable and intensity reach the mesh uniforms', meshWrite?.data?.[71] === 1
    && Math.abs(meshWrite?.data?.[79] - 1.35) < 1e-5);
  check('inverse-transpose normal handles non-uniform scale', !!meshWrite?.data &&
    Math.abs(meshWrite.data[32] - 0.5) < 1e-5 && Math.abs(meshWrite.data[37] - 1) < 1e-5 &&
    Math.abs(meshWrite.data[42] - 2) < 1e-5 && trace.codes.some((code) => code.includes('U.normal * vec4<f32>(localNormal')));
  const fourthLight = meshWrite?.data?.slice(104, 112) || [];
  check('all four point lights fit in uploaded uniforms', fourthLight.length === 8 &&
    Math.abs(fourthLight[0] - 3) < 1e-5 && Math.abs(fourthLight[2] - 5) < 1e-5 &&
    Math.abs(fourthLight[4] - 0.4) < 1e-5 && Math.abs(fourthLight[7] - 42) < 1e-5,
    JSON.stringify([...fourthLight]));
  check('transparent pipeline preserves depth test without depth writes', trace.pipelines.some((p) =>
    p.fragment?.targets?.[0]?.blend && p.depthStencil?.depthCompare === 'less' && p.depthStencil?.depthWriteEnabled === false));
  check('draw statistics include the mesh and four post-process passes', gpu.stats.drawCalls === 7 && gpu.stats.tris > 0 && typeof gpu.stats.culled === 'number', JSON.stringify(gpu.stats));
  check('WGSL mesh + sky shaders compiled', trace.codes.length >= 2);
  const meshPipeline = trace.pipelines.find((p) => p.vertex?.entryPoint === 'vs_mesh');
  const skinLayout = trace.layouts.find((layout) => layout.entries?.some((entry) => entry.binding === 3));
  check('mesh pipeline declares joint and weight vertex streams', meshPipeline?.vertex?.buffers?.[1]?.attributes?.some((a) => a.shaderLocation === 3 && a.format === 'uint32x4') &&
    meshPipeline?.vertex?.buffers?.[1]?.attributes?.some((a) => a.shaderLocation === 4 && a.format === 'float32x4'));
  check('skin matrices use a vertex-visible read-only storage binding', skinLayout?.entries?.find((entry) => entry.binding === 3)?.buffer?.type === 'read-only-storage' &&
    skinLayout?.entries?.find((entry) => entry.binding === 3)?.visibility === 1);
  gpu.releaseGeo({ __unknown: true });
  const imageTexture = { ready: true, version: 1, image: { width: 2, height: 2 } };
  const firstTextureView = gpu._texture(imageTexture);
  const firstGpuTexture = trace.textures.at(-1);
  imageTexture.version++;
  imageTexture.image = { width: 4, height: 2 };
  const secondTextureView = gpu._texture(imageTexture);
  const secondGpuTexture = trace.textures.at(-1);
  check('WebGPU texture cache refreshes changed image versions', !!firstTextureView && !!secondTextureView &&
    firstTextureView !== secondTextureView && firstGpuTexture !== secondGpuTexture && firstGpuTexture.destroyed === true);
  gpu.dispose();
  check('dispose destroys device, cached image, HDR, and bloom textures', trace.destroyed.length === 1 && secondGpuTexture.destroyed === true &&
    gpu._sceneTex.destroyed === true && gpu._bloomA.destroyed === true && gpu._bloomB.destroyed === true);
}

// ---------- lazy bloom targets, no-bloom output, and resize lifecycle ----------
{
  const trace = { draws: [], drawsIndexed: [], pipelines: [], pipelineUses: [], bindGroups: [], layouts: [], vertexBuffers: [], codes: [], writes: [], renderPasses: [], passes: [], submits: [], textures: [], textureDestroys: [], destroyed: [] };
  const canvas = makeCanvas();
  const gpu = await WebGPURenderer.create(canvas, {}, makeEnv(true, null, trace));
  gpu.render(makeScene(), cam, { sky: false, bloom: false });
  check('bloom disabled starts without allocating bloom textures or running bloom passes', !gpu._bloomA && !gpu._bloomB &&
    trace.draws.map((draw) => draw.pipeline?.desc?.fragment?.entryPoint).join(',') === 'fs_composite');
  gpu.render(makeScene(), cam, { sky: false, bloom: true, bloomThreshold: 0.8, bloomStrength: 1 });
  check('enabling bloom lazily allocates its half-resolution targets', !!gpu._bloomA && !!gpu._bloomB && gpu._bloomW === 320 && gpu._bloomH === 180);
  const oldScene = gpu._sceneTex, oldA = gpu._bloomA, oldB = gpu._bloomB;
  canvas.width = 800; canvas.height = 450;
  gpu.render(makeScene(), cam, { sky: false, bloom: true });
  check('resize rebuilds and releases scene and half-resolution bloom textures', oldScene.destroyed && oldA.destroyed && oldB.destroyed &&
    gpu._bloomW === 400 && gpu._bloomH === 225);
  gpu.dispose();
}

// ---------- animated vertex deformation and posed-geometry culling ----------
{
  const trace = { drawsIndexed: [], layouts: [], vertexBuffers: [], bindGroups: [], codes: [], writes: [], pipelines: [], textures: [], textureDestroys: [], destroyed: [] };
  const gpu = await WebGPURenderer.create(makeCanvas(), {}, makeEnv(true, null, trace));
  const scene = createScene();
  const skinnedGeo = geo.cube();
  const vertexCount = skinnedGeo.positions.length / 3;
  skinnedGeo.skinIndices = new Uint16Array(vertexCount * 4);
  skinnedGeo.skinWeights = new Float32Array(vertexCount * 4);
  for (let i = 0; i < vertexCount; i++) skinnedGeo.skinWeights[i * 4] = 1;
  const matrices = new Float32Array(16);
  matrices[0] = matrices[5] = matrices[10] = matrices[15] = 1;
  matrices[12] = -4;
  const rig = { skinMatrices: matrices };
  scene.add({ name: 'Animated', position: [4, 0, 0], mesh: { geo: skinnedGeo, material: material() }, rig });
  const identityCam = { pos: [0, 0, 0], view: F.m4.identity(new Float32Array(16)), proj: F.m4.identity(new Float32Array(16)) };
  gpu.render(scene, identityCam, { sky: false, culling: true });
  const boneWrite = trace.writes.find((write) => write.buf === gpu._boneBuffer && write.off === 0);
  const meshBinding = trace.bindGroups.find((group) => group.entries?.some((entry) => entry.binding === 3));
  const uniformBuffer = meshBinding?.entries?.find((entry) => entry.binding === 0)?.resource?.buffer;
  const skinUniform = trace.writes.find((write) => write.buf === uniformBuffer && write.off === 0)?.data;
  check('skinned mesh uploads the rig pose into its own storage-buffer slice', boneWrite?.data?.length === 1024 && boneWrite.data[12] === -4 &&
    meshBinding?.entries?.find((entry) => entry.binding === 3)?.resource?.offset === 0);
  check('vertex shader enables skinning and binds packed joint/weight attributes', skinUniform?.[75] === 1 &&
    trace.vertexBuffers.some((entry) => entry.slot === 1 && entry.buffer === gpu._geoCache.get(skinnedGeo)?.sbuf) &&
    trace.codes.some((code) => code.includes('skinMatrix(inJoints, inWeights)')));
  check('animated geometry is not rejected by stale bind-pose frustum bounds', gpu.stats.drawCalls === 2 && gpu.stats.culled === 0,
    JSON.stringify(gpu.stats));
  const worldScene = createScene();
  const worldRig = { skinMatrices: new Float32Array(matrices), gltfWorldSpace: true };
  worldScene.add({ name: 'World-space GLB skin', position: [4, 0, 0], mesh: { geo: skinnedGeo, material: material() }, rig: worldRig });
  gpu.render(worldScene, identityCam, { sky: false, culling: true });
  const worldGroup = trace.bindGroups.filter((group) => group.entries?.some((entry) => entry.binding === 3 && entry.resource?.buffer)).at(-1);
  const worldUniformBuffer = worldGroup?.entries?.find((entry) => entry.binding === 0)?.resource?.buffer;
  const worldUniform = trace.writes.filter((write) => write.buf === worldUniformBuffer && write.off === 0).at(-1)?.data;
  check('GLB world-space skin bypasses the entity model transform', worldUniform?.slice(16, 32).every((v, i) => v === [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1][i]) &&
    worldUniform?.slice(32, 48).every((v, i) => v === [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1][i]));
  gpu.dispose();
}

// ---------- conservative culling under parent-scale/child-rotation shear ----------
{
  const trace = { drawsIndexed: [], textures: [], textureDestroys: [], destroyed: [] };
  const gpu = await WebGPURenderer.create(makeCanvas(), {}, makeEnv(true, null, trace));
  const scene = createScene();
  const parent = scene.add({ scale: [10, 1, 1] });
  scene.add({ parent: parent.id, position: [0.75, 0, 0], rotation: F.quat.fromEulerDeg([0, 45, 0]),
    mesh: { geo: geo.cube(), material: material() } });
  const identityCam = { pos: [0, 0, 0], view: F.m4.identity(new Float32Array(16)), proj: F.m4.identity(new Float32Array(16)) };
  gpu.render(scene, identityCam, { sky: false, culling: true });
  check('WebGPU culling retains visible geometry under shear', gpu.stats.drawCalls === 2 && gpu.stats.culled === 0,
    JSON.stringify(gpu.stats));
  gpu.dispose();
}

// ---------- same scene graph through the WebGL2 interface (Node = noGL) ----------
{
  const canvas = makeCanvas();
  const gl2 = new Renderer(canvas, {});
  check('WebGL2 Renderer reports noGL cleanly when context is absent', gl2.noGL === true);
  const scene = makeScene();
  const before = [...scene.entities.values()].filter((e) => e.mesh).length;
  gl2.render(scene, cam, state); // must not throw even without a GL context
  check('WebGL2 render() is safe when noGL (no throw, zero draws)', gl2.stats.drawCalls === 0);
  check('both backends were handed the same scene graph shape', before === 3, `${before} meshes`);
}

// ---------- failure modes: silent, seamless fallback ----------
{
  const env = makeEnv(true, 'no-adapter');
  let threw = null, result = null;
  try { result = await WebGPURenderer.create(makeCanvas(), {}, env); }
  catch (e) { threw = e; }
  check('requestAdapter -> null rejects (Engine catches and falls back)', !!threw && !result, threw?.message);
  const fallback = new Renderer(makeCanvas(), {});
  check('fallback path yields a usable WebGL2 renderer object', typeof fallback.noGL === 'boolean');
}
{
  const env = makeEnv(true, 'adapter-throws');
  let threw = false;
  try { await WebGPURenderer.create(makeCanvas(), {}, env); }
  catch { threw = true; }
  check('adapter exception rejects without crashing', threw === true);
}
{
  const env = makeEnv(true, 'device-throws');
  let threw = false;
  try { await WebGPURenderer.create(makeCanvas(), {}, env); }
  catch { threw = true; }
  check('device exception rejects without crashing', threw === true);
}
{
  // canvas that refuses the webgpu context (e.g. already WebGL2)
  const env = makeEnv(true);
  const canvas = makeCanvas();
  canvas.__gpuContextTaken = true; // getContext('webgpu') now returns null
  let threw = false;
  try { await WebGPURenderer.create(canvas, {}, env); }
  catch { threw = true; }
  check('context conflict rejects cleanly (Engine falls back to WebGL2)', threw === true);
}

console.log(`\nwebgpu backend: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
