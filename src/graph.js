// Four.js — Godot-style scene graph: Signal, Node, Component.
// Every gameplay object is a Node that carries Components with a start /
// update(dt) lifecycle, and Nodes talk through Signals instead of tangled
// callback soup. Pure data structures: no canvas, no WebGL — testable in Node.

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const finite = (v, d) => (Number.isFinite(v) ? v : d);

let NODE_SEQ = 1;

/** Godot-style signal: connect slots, emit events, auto-dispose on node destroy. */
export class Signal {
  constructor(name = 'signal') {
    this.name = name;
    this._slots = [];
    this._emitDepth = 0;
    this._dead = false;
  }
  connect(fn, opts = {}) {
    if (typeof fn !== 'function') throw new TypeError('Four.js Signal.connect: a function is required.');
    const slot = { fn, once: !!opts.once, order: finite(opts.order, 0), node: opts.node || null };
    this._slots.push(slot);
    this._slots.sort((a, b) => a.order - b.order);
    return () => this.disconnect(fn);
  }
  disconnect(fn) {
    this._slots = this._slots.filter((s) => s.fn !== fn);
  }
  emit(...args) {
    if (this._dead || this._slots.length === 0) return 0;
    this._emitDepth++;
    let calls = 0;
    try {
      for (const slot of [...this._slots]) {
        try { slot.fn(...args); } catch (err) {
          console.error(`Four.js Signal "${this.name}" slot error: ${err?.message || err}`);
        }
        calls++;
        if (slot.once) this.disconnect(slot.fn);
        if (this._dead) break; // a slot destroyed the owning node mid-emit
      }
    } finally { this._emitDepth--; }
    return calls;
  }
  get count() { return this._slots.length; }
  dispose() { this._dead = true; this._slots.length = 0; }
}

/** Unity/Godot-style behaviour: attach to a Node, get start()/update(dt)/destroy(). */
export class Component {
  constructor(name = 'Component') {
    this.name = name;
    this.node = null;
    this.enabled = true;
    this._started = false;
    this._dead = false;
  }
  get tree() { return this.node?.tree || null; }
  start() {}
  update(dt) { void dt; }
  destroy() {}
}

let TREE_SEQ = 1;

/**
 * Node — a named, parented unit of gameplay. Attach meshes via the engine,
 * attach behaviour via Components, communicate via Signals.
 * Lifecycle: on first tree update a node is "ready" (children first, bottom-up),
 * exactly like Godot's _ready order.
 */
export class Node {
  constructor(name = 'Node') {
    this.id = NODE_SEQ++;
    this.name = String(name || 'Node');
    this.parent = null;
    this.children = [];
    this.tree = null;
    this.enabled = true;
    this._components = [];
    this._signals = new Map();
    this._ready = false;
    this._dead = false;
  }

  // ----- hierarchy -----
  add(child) {
    if (!(child instanceof Node)) throw new TypeError('Four.js Node.add: a Node is required.');
    if (child._dead || this._dead) throw new Error('Four.js Node.add: cannot add to or from a destroyed node.');
    if (child === this) throw new Error('Four.js Node.add: cannot add a node to itself.');
    let p = this;
    while (p) { if (p === child) throw new Error('Four.js Node.add: cannot add an ancestor (cycle).'); p = p.parent; }
    if (child.parent) child.parent.remove(child);
    child.parent = this;
    child.tree = this.tree;
    this.children.push(child);
    for (const n of child.walkSelf()) { n.tree = this.tree; }
    return child;
  }
  remove(child) {
    const i = this.children.indexOf(child);
    if (i < 0) return false;
    this.children.splice(i, 1);
    child.parent = null;
    return true;
  }
  removeFromParent() { return this.parent ? this.parent.remove(this) : false; }

  /** Depth-first traversal, children before parents when bottomUp. */
  *walkSelf(bottomUp = false) {
    if (this._dead) return;
    if (!bottomUp) yield this;
    for (const c of [...this.children]) yield* c.walkSelf(bottomUp);
    if (bottomUp) yield this;
  }
  find(pred) { for (const n of this.walkSelf()) if (pred(n)) return n; return null; }
  findByName(name) { return this.find((n) => n.name === name); }
  path() {
    const parts = [];
    let p = this;
    while (p) { parts.unshift(p.name); p = p.parent; }
    return parts.join('/');
  }

  // ----- signals -----
  signal(name) {
    let s = this._signals.get(name);
    if (!s) { s = new Signal(`${this.path()}::${name}`); this._signals.set(name, s); }
    return s;
  }
  on(name, fn, opts) { return this.signal(name).connect(fn, { ...opts, node: this }); }
  emit(name, ...args) { return this.signal(name).emit(...args); }

  // ----- components -----
  addComponent(component) {
    if (!(component instanceof Component)) throw new TypeError('Four.js Node.addComponent: a Component is required.');
    if (component._dead) throw new Error('Four.js Node.addComponent: component was destroyed.');
    if (component.node && component.node !== this) component.node.removeComponent(component);
    component.node = this;
    this._components.push(component);
    if (this._ready && !component._started) startComponent(component);
    return component;
  }
  removeComponent(component) {
    const i = this._components.indexOf(component);
    if (i < 0) return false;
    this._components.splice(i, 1);
    if (component._started && !component._dead) destroyComponent(component);
    component.node = null;
    return true;
  }
  getComponent(Type) {
    return this._components.find((c) => c instanceof Type) || null;
  }
  get components() { return [...this._components]; }

  // ----- lifecycle (driven by updateTree) -----
  _makeReady() {
    if (this._ready || this._dead) return;
    this._ready = true;
    for (const c of this._components) if (!c._started) startComponent(c);
    this.emit('ready', this);
  }
  destroy() {
    if (this._dead) return;
    this._dead = true;
    this.emit('destroy', this); // listeners may clean up
    for (const c of [...this._components]) {
      if (c._started && !c._dead) destroyComponent(c);
      c.node = null;
    }
    this._components.length = 0;
    for (const s of this._signals.values()) s.dispose();
    this._signals.clear();
    for (const child of [...this.children]) child.destroy();
    this.children.length = 0;
    if (this.parent) this.parent.remove(this);
    this.tree = null;
  }
}

function startComponent(c) {
  c._started = true;
  try { c.start(); } catch (err) { console.error(`Four.js Component "${c.name}" start error: ${err?.message || err}`); }
}
function destroyComponent(c) {
  c._dead = true;
  try { c.destroy(); } catch (err) { console.error(`Four.js Component "${c.name}" destroy error: ${err?.message || err}`); }
}

/**
 * updateTree(root, dt) — the single place the game loop touches the graph.
 * Lazily makes new nodes ready in Godot order (children first, bottom-up),
 * then runs enabled nodes' components top-down with dt.
 */
export function updateTree(root, dt) {
  const step = Math.max(0.0001, finite(dt, 1 / 60));
  for (const n of root.walkSelf(true)) if (!n._ready && !n._dead) n._makeReady();
  for (const n of root.walkSelf()) {
    if (n._dead) continue;
    if (!n.enabled) continue;
    for (const c of [...n._components]) {
      if (c._dead || !c.enabled || !c._started) continue;
      try { c.update(step); } catch (err) { console.error(`Four.js Component "${c.name}" update error: ${err?.message || err}`); }
    }
  }
}

/** Build a detached root you can attach gameplay under. */
export function createRoot(name = 'Root') {
  const root = new Node(name);
  root._makeReady();
  return root;
}

/** Clamp helper re-exported for gameplay code. */
export const graphClamp01 = clamp01;
