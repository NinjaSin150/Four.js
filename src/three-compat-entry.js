// Four.js — Three.js drop-in compatibility shim bundle entry (v1.3.0).
// Built as `dist/three-compat.js` (npm subpath `@ninjasin150/four.js/three-compat`):
//   import { createThreeShim } from '@ninjasin150/four.js/three-compat';
//   const THREE = createThreeShim();
// Re-exports a few four.js escape hatches alongside the shim namespace.

import { createThreeShim } from './three-shim.js';
import { create, VERSION } from './index.js';
import { WasmCore, loadWasmCore, wasmStatus } from './wasm.js';

const THREE = createThreeShim();
THREE.__four.create = create;
THREE.__four.VERSION = VERSION;
THREE.__four.WasmCore = WasmCore;
THREE.__four.loadWasmCore = loadWasmCore;
THREE.__four.wasmStatus = wasmStatus;

export { createThreeShim, THREE };
export default THREE;
