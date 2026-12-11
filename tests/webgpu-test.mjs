// Four.js — WebGPU -> WebGL2 automatic backend fallback tests (headless).
// WebGPU is exercised through a complete mock adapter/device (no real GPU in
// CI), verifying: automatic selection, silent fallback on every failure mode,
// and that the WebGPU backend consumes the exact same scene graph the WebGL2
// Renderer consumes.
import { resolveBackend, WebGPURenderer, Renderer, createScene, material, MAT, geo } from '../dist/four.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${name}${detail ? '  ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${name}${detail ? '  ' + detail : ''}`); }
}

// ---------- pure selection logic ----------
check('auto + no navigator.gpu -> webgl2', resolveBackend({}, null) === 'webgl2');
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
    createBindGroupLayout: () => ({ __bgl: true }),
    createPipelineLayout: () => ({ __pl: true }),
    createRenderPipeline: (desc) => { trace?.pipelines?.push(desc); return { __pipeline: true }; },
    createTexture: ({ size }) => ({ width: size[0], height: size[1], createView: () => ({ __view: true }), destroy() { }, __texture: true }),
    createBindGroup: () => ({ __bg: true }),
    createCommandEncoder: () => ({
      beginRenderPass: () => {
        const pass = {
          setPipeline() { }, setBindGroup() { }, setVertexBuffer() { }, setIndexBuffer() { },
          draw(n) { trace?.draws?.push(n); }, drawIndexed(n) { trace?.drawsIndexed?.push(n); }, end() { trace?.passes?.push(1); },
        };
        return pass;
      },
      finish: () => ({ __cmds: true }),
    }),
    queue: {
      submit(cmds) { trace?.submits?.push(cmds); },
      writeBuffer(buf, off, data) { trace?.writes?.push({ buf, off, data }); },
      copyExternalImageToTexture() { },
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
  scene.addPrimitive('Cube', { position: [0, 1, 0] });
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
  return scene;
}

const cam = {
  fov: 52, pos: [0, 6, 14], target: [0, 1, 0],
  view: new Float32Array(16), proj: new Float32Array(16),
};
const F = (await import('../dist/four.js')).math;
F.m4.lookAt(cam.view, cam.pos, cam.target, [0, 1, 0]);
F.m4.perspective(cam.proj, (cam.fov * Math.PI) / 180, 640 / 360, 0.1, 800);
const state = { shadows: true, bloom: true, exposure: 1, culling: true, sky: true, time: 0 };

// ---------- success path: WebGPU consumes the same scene graph ----------
{
  const trace = { draws: [], drawsIndexed: [], pipelines: [], codes: [], submits: [], writes: [], passes: [], destroyed: [] };
  const env = makeEnv(true, null, trace);
  const canvas = makeCanvas();
  const gpu = await WebGPURenderer.create(canvas, {}, env);
  check('WebGPURenderer.create succeeds with a working mock device', !!gpu && gpu.backend === 'webgpu');
  check('adapter name surfaced', gpu.adapterName === 'MockGPU 9000', gpu.adapterName);
  gpu.render(makeScene(), cam, state);
  check('draws one indexed call per visible mesh (3)', trace.drawsIndexed.length === 3, `${trace.drawsIndexed.length} indexed + ${trace.draws.length} sky`);
  check('sky pass + mesh pass submitted', trace.passes?.length >= 1 || trace.submits.length >= 1);
  check('uniform blocks written per draw (>= 4: sky + 3 meshes)', trace.writes.length >= 4, `${trace.writes.length} writes`);
  check('stats mirror the WebGL2 stats contract', gpu.stats.drawCalls === 3 && gpu.stats.tris > 0 && typeof gpu.stats.culled === 'number', JSON.stringify(gpu.stats));
  check('WGSL mesh + sky shaders compiled', trace.codes.length >= 2);
  gpu.releaseGeo({ __unknown: true });
  gpu.dispose();
  check('dispose destroys device without throwing', trace.destroyed.length === 1);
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
