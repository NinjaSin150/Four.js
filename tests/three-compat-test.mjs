// Four.js — Three.js migration tests (headless, REAL three.js 0.187).
// Builds a live THREE scene graph (nested groups, meshes with standard/physics/
// basic/phong materials, InstancedMesh, lights, fog, background, cameras) and
// verifies the importer, live-sync, the drop-in shim and the CLI migrator.
import * as THREE from 'three';
import {
  importThreeScene, fromThree, syncThreeScene,
  createThreeShim, math, Scene as FourScene,
} from '../dist/four.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${name}${detail ? '  ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${name}${detail ? '  ' + detail : ''}`); }
}
const near = (a, b, eps = 1e-4) => Math.abs(a - b) <= eps;

// ---------- build a real THREE scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x112233);
scene.fog = new THREE.FogExp2(0x8090a0, 0.02);

const group = new THREE.Group();
group.name = 'OuterGroup';
group.position.set(2, 0, -1);
group.rotation.set(0.2, 0.4, 0); // radians — quaternion auto-syncs in three
scene.add(group);

const stdMat = new THREE.MeshStandardMaterial({ color: 0x3366ff, metalness: 0.7, roughness: 0.25, emissive: 0x102030, emissiveIntensity: 2 });
const box = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 3), stdMat);
box.name = 'Box';
box.position.set(1, 2, 3);
group.add(box);

const physMat = new THREE.MeshPhysicalMaterial({ color: 0xdddddd, metalness: 1, roughness: 0.1 });
const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.4, 0.12, 64, 8), physMat);
knot.name = 'Knot';
knot.position.set(-3, 1, 0);
scene.add(knot);

const basicMat = new THREE.MeshBasicMaterial({ color: 0xff00ff });
const basicMesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), basicMat);
basicMesh.name = 'UnlitBall';
basicMesh.position.set(0, 3, -5);
scene.add(basicMesh);

const phongMat = new THREE.MeshPhongMaterial({ color: 0x00ff00, shininess: 90 });
const phongMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.2, 20), phongMat);
phongMesh.name = 'ShinyPillar';
phongMesh.position.set(5, 0.6, 2);
scene.add(phongMesh);

const instMat = new THREE.MeshStandardMaterial({ color: 0xffaa00, metalness: 0.4, roughness: 0.5 });
const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), instMat, 12);
inst.name = 'InstancedCubes';
const m4tmp = new THREE.Matrix4();
for (let i = 0; i < 12; i++) {
  m4tmp.makeRotationY(i * 0.4);
  m4tmp.setPosition(i * 0.7 - 4, 4 + (i % 3) * 0.6, -2);
  inst.setMatrixAt(i, m4tmp);
}
scene.add(inst);

const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial());
line.name = 'SkippedLine';
scene.add(line);

const sun = new THREE.DirectionalLight(0xffffff, 2.4);
sun.name = 'KeyLight';
sun.position.set(6, 10, 4);
sun.castShadow = true;
scene.add(sun);
const amb = new THREE.AmbientLight(0x404060, 1.2);
scene.add(amb);
const lamp = new THREE.PointLight(0xffaa33, 40, 20);
lamp.position.set(-4, 5, 3);
scene.add(lamp);
const hemi = new THREE.HemisphereLight(0x88aaff, 0x302010, 0.6);
scene.add(hemi);

const cam3 = new THREE.PerspectiveCamera(60, 1.7, 0.2, 500);
cam3.name = 'MainCam';
cam3.position.set(0, 5, 12);
cam3.lookAt(0, 0, 0);
scene.add(cam3);

// ---------- import ----------
const { scene: fourScene, map, report } = importThreeScene(scene);
check('import returns a four Scene', fourScene instanceof FourScene);
check('meshes counted', report.meshes === 4, `${report.meshes}`);
check('instanced mesh counted + exploded', report.instanced === 1);
check('lights counted (sun + ambient + point + hemisphere)', report.lights === 4, `${report.lights}`);
check('cameras counted', report.cameras === 1, `${report.cameras}`);
check('unsupported objects reported, not dropped silently', report.skipped.some((s) => s.name === 'SkippedLine'), JSON.stringify(report.skipped));
check('all 4 instance children created', [...fourScene.entities.values()].filter((e) => e.name?.startsWith('InstancedCubes.')).length === 12);
check('map maps every supported source object', map.size === 4 + 1 + 1 + 4 + 1, `${map.size}`);

// transforms (nested: group rotation + box local position)
const boxEntity = map.get(box);
const groupEntity = map.get(group);
check('box entity exists', !!boxEntity);
check('local transform preserved', near(boxEntity.position[0], 1) && near(boxEntity.position[1], 2) && near(boxEntity.position[2], 3));
check('quaternion preserved (three synced euler -> quat)', near(boxEntity.rotation[3], 1) && Math.abs(boxEntity.rotation[0]) < 1e-6);
check('group rotation quaternion preserved', Math.abs(groupEntity.rotation[1]) > 0.1);
check('parent links preserved', boxEntity.parent === groupEntity.id);
fourScene.evaluate();
check('nested world matrix composes group + box transforms', (() => {
  // group at (2,0,-1) with yaw 0.4 applied to local (1,2,3)
  const c = Math.cos(0.4), s = Math.sin(0.4);
  const wx = 2 + c * 1 + s * 3;
  return near(boxEntity.world[12], wx, 1e-3);
})(), `wx=${boxEntity.world[12].toFixed(3)}`);

// geometry conversion
const geoC = boxEntity.mesh.geo;
const srcPos = box.geometry.attributes.position;
check('geometry positions length matches source', geoC.positions.length === srcPos.array.length, `${geoC.positions.length}`);
check('geometry indices preserved', geoC.indices.length === box.geometry.index.array.length);
let posOk = true;
for (let i = 0; i < srcPos.array.length; i++) if (!near(geoC.positions[i], srcPos.array[i], 1e-5)) posOk = false;
check('geometry vertex data identical', posOk);

// materials
{
  const c = boxEntity.mesh.material.color;
  const expected = stdMat.color.toArray(); // three stores linear RGB
  check('standard material: color (linear) + metalness + roughness',
    near(c[0], expected[0], 1e-3) && near(c[1], expected[1], 1e-3) && near(c[2], expected[2], 1e-3)
    && boxEntity.mesh.material.metallic === 0.7 && boxEntity.mesh.material.roughness === 0.25,
    `[${c.map((v) => v.toFixed(3))}] vs [${expected.map((v) => v.toFixed(3))}]`);
}
check('physical material converted', map.get(knot).mesh.material.metallic === 1);
check('basic material -> unlit', map.get(basicMesh).mesh.material.unlit === true);
check('phong shininess -> roughness approximation', map.get(phongMesh).mesh.material.roughness < 0.4);

// lights
const sunEntity = [...fourScene.entities.values()].find((e) => e.light?.type === 'sun');
{
  // four convention: direction points TOWARD the light = normalize(position - target)
  const p = sun.position.toArray(), t = [0, 0, 0];
  const d = [p[0] - t[0], p[1] - t[1], p[2] - t[2]];
  const l = Math.hypot(...d);
  const exp = d.map((v) => v / l);
  check('directional light -> sun, direction toward the light',
    !!sunEntity && sunEntity.light.castShadow === true
    && near(sunEntity.light.direction[0], exp[0], 1e-4) && near(sunEntity.light.direction[1], exp[1], 1e-4) && near(sunEntity.light.direction[2], exp[2], 1e-4),
    JSON.stringify(sunEntity?.light?.direction));
}
check('point light range preserved', [...fourScene.entities.values()].some((e) => e.light?.type === 'point' && e.light.range === 20));

// fog + background (three colors are linear — compare against source)
check('FogExp2 converted', fourScene.fog && fourScene.fog.density > 0 && fourScene.fog.density < 0.2, JSON.stringify(fourScene.fog?.density));
check('background color converted', (() => {
  const exp = scene.background.toArray();
  return fourScene.background.every((c, i) => near(c, exp[i], 1e-3));
})(), JSON.stringify(fourScene.background));

// cameras imported as entities with camera data in userData
const camEntity = [...fourScene.entities.values()].find((e) => e.userData?.camera);
check('camera imported with fov/near/far', !!camEntity && camEntity.userData.camera.fov === 60 && camEntity.userData.camera.near === 0.2 && camEntity.userData.camera.far === 500);

// ---------- alias ----------
{
  const alt = fromThree(scene);
  check('fromThree alias works', alt.scene instanceof FourScene && alt.map.get(box) !== undefined);
}

// ---------- import into an existing scene ----------
{
  const target = new FourScene();
  const r2 = importThreeScene(scene, { scene: target });
  check('opts.scene merges into an existing four Scene',
    r2.scene === target && r2.map.get(box) !== undefined && target.entities.size >= r2.map.size,
    `entities=${target.entities.size} map=${r2.map.size}`);
}

// ---------- live sync ----------
const knotEntity = map.get(knot);
knot.position.set(9, 8, 7);
knot.rotation.set(0, 1.2, 0);
const extra = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stdMat);
extra.name = 'LateAddition';
extra.position.set(4, 4, 4);
scene.add(extra);
scene.remove(phongMesh);
syncThreeScene(scene, { scene: fourScene, map, report });
check('sync pushes transforms', near(knotEntity.position[0], 9) && near(knotEntity.position[1], 8) && near(knotEntity.position[2], 7));
check('sync converts newly added children', [...fourScene.entities.values()].some((e) => e.name === 'LateAddition'));
check('sync removes deleted children', ![...fourScene.entities.values()].some((e) => e.name === 'ShinyPillar'));
check('sync kept untouched entities', map.get(box) === boxEntity);

// ---------- the shim namespace ----------
const T = createThreeShim();
check('shim exposes the core three surface',
  !!(T.WebGLRenderer && T.Scene && T.PerspectiveCamera && T.OrthographicCamera && T.Group && T.Mesh
    && T.InstancedMesh && T.OrbitControls && T.Clock && T.Vector2 && T.Vector3 && T.Vector4
    && T.Quaternion && T.Euler && T.Color && T.Matrix4 && T.TextureLoader && T.GLTFLoader
    && T.Fog && T.FogExp2 && T.REVISION.startsWith('four-')));

// shim math: Vector3 method surface
{
  const v = new T.Vector3(1, 2, 3);
  const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2);
  const r = v.clone().applyQuaternion(q);
  check('Vector3.applyQuaternion', near(r.x, 3, 1e-5) && near(r.z, -1, 1e-5), `${r.x.toFixed(3)},${r.y},${r.z.toFixed(3)}`);
  const m = new T.Matrix4().compose(new T.Vector3(1, 2, 3), new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 0.3), new T.Vector3(2, 2, 2));
  check('Matrix4.compose', near(m.elements[12], 1) && near(m.elements[13], 2) && near(m.elements[14], 3) && m.elements[0] > 1.9);
}
// shim Object3D: euler <-> quaternion stay in sync both directions (no infinite recursion)
{
  const obj = new T.Object3D();
  obj.rotation.set(0.5, 0.6, 0.7);
  const q = new T.Quaternion().setFromEuler(new T.Euler(0.5, 0.6, 0.7));
  check('euler set syncs quaternion', near(obj.quaternion.x, q.x, 1e-9) && near(obj.quaternion.w, q.w, 1e-9));
  obj.quaternion.set(0, 0, 0, 1);
  check('quaternion set syncs euler (no recursion)', obj.rotation.x === 0 && obj.rotation.y === 0 && obj.rotation.z === 0);
  obj.lookAt(new T.Vector3(10, 0, 0));
  // forward (-Z) rotated onto +X => yaw of -90deg => quaternion (0, -sqrt(2)/2, 0, sqrt(2)/2)
  check('lookAt rotates -Z onto the target direction', near(obj.quaternion.w, Math.SQRT1_2, 1e-6) && near(obj.quaternion.y, -Math.SQRT1_2, 1e-6), `w=${obj.quaternion.w.toFixed(4)} y=${obj.quaternion.y.toFixed(4)}`);
}
// shim camera: updateProjectionMatrix + updateMatrixWorld + render() camera sync path
{
  const cam = new T.PerspectiveCamera(70, 1.5, 0.25, 300);
  cam.position.set(0, 3, 9);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const m = cam.projectionMatrix.elements;
  check('PerspectiveCamera.updateProjectionMatrix', Number.isFinite(m[0]) && m[0] !== 0 && m[11] === -1);
  check('updateMatrixWorld places translation', near(cam.matrixWorld.elements[12], 0) && near(cam.matrixWorld.elements[13], 3) && near(cam.matrixWorld.elements[14], 9));
  const fwd = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  check('camera forward aims at target', fwd.x < 0.05 && fwd.y < -0.2 && fwd.z < 0, `${fwd.x.toFixed(3)},${fwd.y.toFixed(3)},${fwd.z.toFixed(3)}`);
}
// shim scene graph + renderer render() (noGL in Node — silent, API intact)
{
  const s = new T.Scene();
  s.background = new T.Color(0x101820);
  s.fog = new T.Fog(0x445566, 10, 100);
  const cam = new T.PerspectiveCamera(60, 1.7, 0.1, 100);
  cam.position.set(0, 2, 8);
  const mesh = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: 0x00ff88, metalness: 0.3, roughness: 0.4 }));
  mesh.position.set(0, 1, 0);
  s.add(mesh);
  s.add(new T.AmbientLight(0xffffff, 0.5));
  const dir = new T.DirectionalLight(0xffffff, 2);
  dir.position.set(5, 8, 3);
  s.add(dir);
  const renderer = new T.WebGLRenderer({ canvas: makeFakeCanvas() });
  renderer.setSize(800, 600, false);
  renderer.setPixelRatio(1);
  check('renderer.setSize/setPixelRatio/getSize', renderer.getSize(new T.Vector2()).x === 800 && renderer.getPixelRatio() === 1);
  renderer.render(s, cam); // must not throw even without a GPU context
  check('shim render() completes silently without a context (noGL)', renderer.info.render.calls === 0);
  // geometry factories produce real four.js consumable geometry
  const g = new T.TorusKnotGeometry(0.4, 0.12, 48, 6);
  check('shim geometries are four-geo-backed', !!g.__fourGeo && g.attributes.position.count === g.__fourGeo.positions.length / 3);
  renderer.dispose();
}

// OrbitControls math
{
  const cam = new T.PerspectiveCamera();
  const controls = new T.OrbitControls(cam, makeFakeDom());
  controls.target.set(0, 1, 0);
  cam.position.set(0, 1, 10);
  controls.update();
  check('OrbitControls.update keeps radius around target', near(cam.position.distanceTo(controls.target), 10, 0.01), cam.position.distanceTo(controls.target).toFixed(3));
  controls._dSph.theta = 0.5;
  controls._dSph.phi = -0.2;
  controls.update();
  check('OrbitControls orbit deltas rotate the camera', cam.position.x > 0.1 && near(cam.position.distanceTo(controls.target), 10, 0.01), `x=${cam.position.x.toFixed(3)} dist=${cam.position.distanceTo(controls.target).toFixed(3)}`);
  controls.minDistance = 2; controls.maxDistance = 5;
  controls._dSph.radius = -20;
  controls.update();
  check('OrbitControls distance clamped', cam.position.distanceTo(controls.target) <= 5.01, cam.position.distanceTo(controls.target).toFixed(3));
  controls.dispose();
}

// GLTFLoader bridge with a minimal embedded-buffer .gltf (mocked fetch)
{
  const tri = { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0] };
  const bytes = new Float32Array(tri.positions);
  const b64 = Buffer.from(new Uint8Array(bytes.buffer)).toString('base64');
  const gltf = {
    asset: { version: '2.0' },
    scenes: [{ nodes: [0] }],
    scene: 0,
    nodes: [{ name: 'TriNode', mesh: 0, translation: [1, 0, 0] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.2, 0.8, 1, 1], metallicFactor: 0.5, roughnessFactor: 0.3 } }],
    buffers: [{ uri: `data:application/octet-stream;base64,${b64}` }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: bytes.byteLength }, { buffer: 0, byteOffset: bytes.byteLength, byteLength: 6 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
    ],
  };
  // indices as uint16
  const idxBytes = new Uint16Array([0, 1, 2]);
  gltf.bufferViews[1].byteLength = idxBytes.byteLength;
  const all = new Uint8Array(bytes.byteLength + idxBytes.byteLength);
  all.set(new Uint8Array(bytes.buffer), 0);
  all.set(new Uint8Array(idxBytes.buffer), bytes.byteLength);
  gltf.buffers[0].uri = `data:application/octet-stream;base64,${Buffer.from(all).toString('base64')}`;

  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, text: async () => JSON.stringify(gltf) });
  try {
    const loader = new T.GLTFLoader();
    const result = await new Promise((resolve, reject) => loader.load('mock.gltf', resolve, undefined, reject));
    const node = result.scene.children[0];
    check('GLTFLoader builds a shim tree from embedded-buffer glTF', !!node && node.isMesh && node.name === 'TriNode' && node.geometry.attributes.position.count === 3);
    check('GLTF node translation applied', near(node.position.x, 1));
    const imported = importThreeScene(result.scene);
    const mat = [...imported.map.values()].find((e) => e.mesh)?.mesh?.material;
    check('GLTF material imports into four.js (color + metallic + roughness)', !!mat && mat.metallic === 0.5 && mat.roughness === 0.3, JSON.stringify(mat?.color));
  } finally {
    globalThis.fetch = realFetch;
  }
}

// CLI migrator end-to-end
{
  const { execFileSync } = await import('node:child_process');
  const { mkdtempSync, writeFileSync, readFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'four-migrate-'));
  const fixture = join(dir, 'app.js');
  writeFileSync(fixture, [
    "import * as THREE from 'three';",
    "import { OrbitControls } from 'three/addons/controls/OrbitControls.js';",
    'export function boot(canvas) {',
    '  const renderer = new THREE.WebGLRenderer({ canvas });',
    '  const scene = new THREE.Scene();',
    '  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100);',
    '  new OrbitControls(cam, canvas);',
    '  return { renderer, scene, cam };',
    '}',
  ].join('\n'));
  execFileSync(process.execPath, ['scripts/four-migrate.mjs', fixture, '-o', dir], { cwd: new URL('..', import.meta.url).pathname, stdio: 'pipe' });
  const out = readFileSync(join(dir, 'app.four.js'), 'utf8');
  check('CLI rewrites namespace + addons imports to the shim', out.includes("from '@ninjasin150/four.js/three-compat'") && out.includes('const THREE = createThreeShim()') && out.includes('const { OrbitControls } = THREE;'));
  check('CLI never touches the source file', !readFileSync(fixture, 'utf8').includes('four.js'));
}

function makeFakeCanvas() {
  return {
    width: 0, height: 0, style: {},
    getContext(type) {
      if (type === 'webgl2') return null; // headless test: no real GL
      return null;
    },
    addEventListener() { }, removeEventListener() { },
  };
}
function makeFakeDom() {
  return {
    clientHeight: 600, clientWidth: 800,
    addEventListener() { }, removeEventListener() { },
  };
}

console.log(`\nthree migration: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
