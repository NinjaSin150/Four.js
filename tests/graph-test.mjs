// Four.js — Node/Signal/Component graph + cinematic defaults checks (no browser).
import { Signal, Node, Component, updateTree, createRoot, cinematicDefaults, createScene, VERSION } from '../dist/four.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${name}${detail ? '  ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${name}${detail ? '  ' + detail : ''}`); }
}

check('VERSION is 1.3.0', VERSION === '1.3.0', VERSION);

// ----- Signal -----
{
  const s = new Signal('ping');
  let hits = 0;
  const off = s.connect(() => hits++);
  s.emit(); s.emit();
  check('signal emits to slots', hits === 2, `hits=${hits}`);
  off(); s.emit();
  check('disconnect handle works', hits === 2);
  let onceHits = 0;
  s.connect(() => onceHits++, { once: true });
  s.emit(); s.emit();
  check('once slot fires exactly once', onceHits === 1, `hits=${onceHits}`);
  check('signal.count tracks slots', s.count === 0);
  const order = [];
  const s2 = new Signal('ord');
  s2.connect(() => order.push('late'), { order: 5 });
  s2.connect(() => order.push('early'), { order: 1 });
  s2.emit();
  check('signal order respected', order.join(',') === 'early,late', order.join(','));
  let errCaught = 0;
  const s3 = new Signal('safe');
  s3.connect(() => { throw new Error('boom'); });
  s3.connect(() => errCaught++);
  s3.emit();
  check('slot errors do not break siblings', errCaught === 1);
}

// ----- Node hierarchy -----
{
  const root = createRoot('Game');
  const child = root.add(new Node('Turret'));
  const grand = child.add(new Node('Barrel'));
  check('hierarchy links', child.parent === root && grand.parent === child);
  check('node.path()', grand.path() === 'Game/Turret/Barrel', grand.path());
  check('findByName', root.findByName('Barrel') === grand);
  const moved = new Node('Moved');
  root.add(moved);
  child.add(moved);
  check('reparent moves node', moved.parent === child && root.children.indexOf(moved) === -1);
  let cycleThrew = false;
  try { moved.add(child); } catch { cycleThrew = true; }
  check('ancestor add rejected', cycleThrew);
}

// ----- lifecycle -----
{
  const log = [];
  class Recorder extends Component {
    constructor(tag) { super('Recorder'); this.tag = tag; }
    start() { log.push(`start:${this.tag}`); }
    update(dt) { log.push(`update:${this.tag}:${Math.round(dt * 1000)}`); }
    destroy() { log.push(`destroy:${this.tag}`); }
  }
  const root = createRoot('Root');
  const parent = root.add(new Node('Parent'));
  const child = parent.add(new Node('Child'));
  parent.addComponent(new Recorder('parent'));
  child.addComponent(new Recorder('child'));
  // Not yet ready — first updateTree call makes nodes ready children-first.
  updateTree(root, 0.05);
  updateTree(root, 0.05);
  const starts = log.filter((l) => l.startsWith('start:'));
  check('ready is bottom-up (children first)', starts.join('|') === 'start:child|start:parent', starts.join('|'));
  check('update ran on components', log.some((l) => l.startsWith('update:child:50')));
  parent.enabled = false;
  const parentUpdatesBefore = log.filter((l) => l.startsWith('update:parent')).length;
  updateTree(root, 0.05);
  const parentUpdatesAfter = log.filter((l) => l.startsWith('update:parent')).length;
  check('disabled node skips its updates', parentUpdatesAfter === parentUpdatesBefore);
  parent.enabled = true;
  child.destroy();
  updateTree(root, 0.05);
  check('destroy runs component destroy', log.includes('destroy:child'));
  check('destroy detaches node', child.parent === null && parent.children.length === 0);
}

// ----- signals on nodes + dynamic mid-run nodes -----
{
  const root = createRoot('Root');
  const node = root.add(new Node('Emitter'));
  let fired = 0;
  const off = node.on('exploded', (power) => { fired += power; });
  node.emit('exploded', 3);
  check('node signals emit', fired === 3);
  off();
  node.emit('exploded', 3);
  check('node signal unsubscribe', fired === 3);
  class Late extends Component { start() { lateNode.readyOrder = 'late-started'; } }
  const lateNode = root.add(new Node('Late'));
  lateNode.addComponent(new Late());
  check('node added before first update is not ready yet', lateNode.readyOrder === undefined);
  updateTree(root, 0.05);
  check('late component started by updateTree', lateNode.readyOrder === 'late-started');
}

// ----- cinematic defaults (duck-typed app, headless) -----
{
  const scene = createScene();
  const calls = [];
  const app = { scene, addLight: (t, o) => calls.push([t, o]), exposure: 1, bloom: false, shadows: false, gi: false, log: () => {} };
  const handles = cinematicDefaults(app, { look: 'day' });
  check('cinematic sets sky', Array.isArray(scene.sky?.top), JSON.stringify(scene.sky?.top || []));
  check('cinematic sets fog density', scene.fog?.density > 0, String(scene.fog?.density));
  check('cinematic adds sun+hemi+ambient', calls.length === 3, calls.map((c) => c[0]).join(','));
  check('cinematic sun casts shadows', calls[0][1].castShadow === true);
  check('cinematic flips engine flags', app.exposure > 1 && app.bloom === true && app.shadows === true && app.gi === true);
  check('cinematic returns dispose fn', typeof handles.dispose === 'function');
  handles.dispose();
  const app2 = { scene: createScene(), log: () => {} }; // minimal app: no flags
  cinematicDefaults(app2, {});
  check('cinematic safe on minimal app', app2.scene.background !== undefined);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
