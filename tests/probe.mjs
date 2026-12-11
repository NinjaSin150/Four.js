// Four.js — Three.js migration tests (headless, REAL three.js 0.187).
// Builds a live THREE scene graph (nested groups, meshes with standard/physics/
// basic/phong materials, InstancedMesh, lights, fog, background, cameras) and
// verifies the importer, live-sync, the drop-in shim and the CLI migrator.
// (Full suite lives in the repo — this probe confirms contents-API writes.)
import * as THREE from 'three';
console.log('probe ok', THREE.REVISION);
