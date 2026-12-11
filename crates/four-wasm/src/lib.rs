//! Four.js Wasm speed core (v1.3.0 ABI 1).
//!
//! A zero-dependency `no_std` cdylib. The JS engine instantiates it and takes
//! Float32Array / Float64Array views over the module's exported linear memory:
//! every exported function operates on byte offsets into that ONE shared
//! memory, so there is no marshalling and no copy — just typed views.
//!
//! Exactness contract (this is why it can silently swap in for the JS path):
//! - `four_physics_integrate` runs the same operations, in the same order, in
//!   f64, with `exp` and `hypot` imported from JS (`Math.exp` / `Math.hypot`),
//!   so results are bit-identical to `PhysicsWorld._integrateJs`.
//! - `four_mat4_mul` / `four_transform_points` run the same column-major
//!   operations in f32 (matrices in four.js are Float32Arrays anyway).
//!
//! ABI: version 1. Bump `four_abi` when the export set or memory contract
//! changes; the JS loader refuses to enable a core whose ABI it does not know.

#![no_std]
#![allow(static_mut_refs)]

use core::panic::PanicInfo;

#[panic_handler]
fn panic(_: &PanicInfo) -> ! {
    loop {}
}

extern "C" {
    /// Provided by JS (`env.js_exp = Math.exp`). f64 in, f64 out — exactly what
    /// the JS physics loop calls, so damping is bit-identical. Distinct symbol
    /// names (js_*) keep the linker from silently resolving these against the
    /// compiler-builtins musl math — they MUST stay real env imports.
    fn js_exp(x: f64) -> f64;
    /// Provided by JS (`env.js_hypot = (a, b, c, d) => Math.hypot(a, b, c, d)`).
    /// Used for quaternion normalization so the result matches V8 exactly.
    fn js_hypot(a: f64, b: f64, c: f64, d: f64) -> f64;
    /// Fast-math exp: resolved internally against compiler-builtins' musl exp
    /// (no JS boundary crossing). Used only when the caller passes `exact = 0`;
    /// results are deterministic for a given binary but not bit-equal to
    /// Math.exp, so replays across wasm/no-wasm clients require exact mode.
    fn exp(x: f64) -> f64;
    /// wasm-ld defines this symbol: first byte after the static data section.
    static __heap_base: u8;
}

const ABI: u32 = 1;
const VERSION: u32 = 1300; // 1.3.0

static mut HEAP_PTR: usize = 0;
static mut HEAP_END: usize = 0;

fn heap_base() -> usize {
    unsafe { core::ptr::addr_of!(__heap_base) as usize }
}

#[cfg(target_arch = "wasm32")]
unsafe fn mem_size_bytes() -> usize {
    core::arch::wasm32::memory_size(0) * 65536
}

#[cfg(target_arch = "wasm32")]
fn mem_grow(delta_pages: u32) -> bool {
    unsafe { core::arch::wasm32::memory_grow(0, delta_pages as usize) != usize::MAX }
}

#[cfg(not(target_arch = "wasm32"))]
fn mem_size_bytes() -> usize {
    1 << 20
}
#[cfg(not(target_arch = "wasm32"))]
fn mem_grow(_delta_pages: u32) -> bool {
    false
}

/// 16-byte-aligned bump allocator over wasm linear memory. Returns the byte
/// offset for the requested region, growing memory as needed. Returns 0 on OOM.
/// JS keeps Float32Array/Float64Array/Uint8Array views at these offsets —
/// the same memory the functions below operate on (zero-copy shared buffers).
#[no_mangle]
pub extern "C" fn four_alloc(bytes: u32) -> u32 {
    unsafe {
        if HEAP_PTR == 0 {
            HEAP_PTR = heap_base();
            // absolute end of the CURRENT linear memory (not heap_base + size!)
            HEAP_END = mem_size_bytes();
        }
        let ptr = (HEAP_PTR + 15) & !15usize;
        let end = ptr + bytes as usize;
        if end > HEAP_END {
            let extra = end - HEAP_END;
            let pages = (extra + 65535) / 65536 + 1;
            if !mem_grow(pages as u32) {
                return 0;
            }
            HEAP_END += pages * 65536;
        }
        HEAP_PTR = end;
        ptr as u32
    }
}

/// Reset the bump allocator (e.g. when the engine clears a scene). Existing
/// JS views must be re-created after this — offsets are no longer reserved.
#[no_mangle]
pub extern "C" fn four_heap_reset() {
    unsafe { HEAP_PTR = 0 }
}

/// Bytes currently bump-allocated past the heap base (diagnostics).
#[no_mangle]
pub extern "C" fn four_heap_size() -> u32 {
    unsafe {
        if HEAP_PTR == 0 {
            0
        } else {
            (HEAP_PTR - heap_base()) as u32
        }
    }
}

#[no_mangle]
pub extern "C" fn four_abi() -> u32 {
    ABI
}

#[no_mangle]
pub extern "C" fn four_version() -> u32 {
    VERSION
}

#[inline(always)]
unsafe fn f32r(off: usize) -> f32 {
    core::ptr::read(off as *const f32)
}
#[inline(always)]
unsafe fn f32w(off: usize, v: f32) {
    core::ptr::write(off as *mut f32, v)
}
#[inline(always)]
unsafe fn f64r(off: usize) -> f64 {
    core::ptr::read(off as *const f64)
}
#[inline(always)]
unsafe fn f64w(off: usize, v: f64) {
    core::ptr::write(off as *mut f64, v)
}

/// Batch mat4 multiply, column-major, exactly the operation order of the JS
/// reference (`math.m4.mul`): `out = a * b` for `count` matrix pairs. Layout:
/// `a`, `b`, `out` are f32 offsets; matrix i of an operand starts at
/// `operand + i * 64` bytes. `out` may alias `a` or `b` safely.
#[no_mangle]
pub extern "C" fn four_mat4_mul(out: u32, a: u32, b: u32, count: u32) {
    unsafe {
        for n in 0..count as usize {
            let ao = a as usize + n * 64;
            let bo = b as usize + n * 64;
            let oo = out as usize + n * 64;
            for c in 0..4usize {
                let b0 = f32r(bo + c * 16);
                let b1 = f32r(bo + c * 16 + 4);
                let b2 = f32r(bo + c * 16 + 8);
                let b3 = f32r(bo + c * 16 + 12);
                for r in 0..4usize {
                    // f64 intermediates, rounded once on store — exactly what
                    // the JS reference does when the target is a Float32Array.
                    let v = (f32r(ao + r * 4) as f64) * b0 as f64
                        + (f32r(ao + 16 + r * 4) as f64) * b1 as f64
                        + (f32r(ao + 32 + r * 4) as f64) * b2 as f64
                        + (f32r(ao + 48 + r * 4) as f64) * b3 as f64;
                    f32w(oo + c * 16 + r * 4, v as f32);
                }
            }
        }
    }
}

/// Transform `count` vec3 points by matrix `m` (f32), same semantics as
/// `math.m4.transformPoint` including the `w || 1` guard. Layout: `pts` and
/// `out` hold 3 f32 per point; `m` is 16 f32.
#[no_mangle]
pub extern "C" fn four_transform_points(out: u32, m: u32, pts: u32, count: u32) {
    unsafe {
        let mo = m as usize;
        let m0 = f32r(mo); let m4_ = f32r(mo + 16); let m8 = f32r(mo + 32); let m12 = f32r(mo + 48);
        let m1 = f32r(mo + 4); let m5 = f32r(mo + 20); let m9 = f32r(mo + 36); let m13 = f32r(mo + 52);
        let m2 = f32r(mo + 8); let m6 = f32r(mo + 24); let m10 = f32r(mo + 40); let m14 = f32r(mo + 56);
        let m3 = f32r(mo + 12); let m7 = f32r(mo + 28); let m11 = f32r(mo + 44); let m15 = f32r(mo + 60);
        for i in 0..count as usize {
            let po = pts as usize + i * 12;
            let x = f32r(po);
            let y = f32r(po + 4);
            let z = f32r(po + 8);
            let mut w = m3 * x + m7 * y + m11 * z + m15;
            if w == 0.0 {
                w = 1.0;
            }
            let oo = out as usize + i * 12;
            f32w(oo, (m0 * x + m4_ * y + m8 * z + m12) / w);
            f32w(oo + 4, (m1 * x + m5 * y + m9 * z + m13) / w);
            f32w(oo + 8, (m2 * x + m6 * y + m10 * z + m14) / w);
        }
    }
}

/// Batched physics integration tick — the hot loop of `PhysicsWorld.step`.
///
/// Layout (all Float64Array-view byte offsets, body i indexed from 0):
/// - `pos`    i * 24  : xyz
/// - `vel`    i * 24  : xyz
/// - `quat`   i * 32  : xyzw
/// - `angvel` i * 24  : xyz
/// - `damp`   i * 8   : linearDamping
/// - `adamp`  i * 8   : angularDamping
/// - `live`   i * 1   : u8 flag — 1 = integrate this body
/// - `exact`  1 = use the imported Math.exp / Math.hypot (bit-identical to the
///   JS path — default, required for cross-client replay determinism);
///   0 = use the internal musl exp (no JS boundary crossing, faster, still
///   deterministic for a given binary but not bit-equal to Math.exp).
///
/// Operation order matches `PhysicsWorld._integrateJs` exactly:
/// vel += g*dt; vel *= exp(-linearDamping*dt*60); pos += vel*dt;
/// angVel *= exp(-angularDamping*dt*60); quaternion integration; normalize.
/// Returns the number of live bodies integrated (0 if none).
#[no_mangle]
pub extern "C" fn four_physics_integrate(
    dt: f64,
    gx: f64,
    gy: f64,
    gz: f64,
    pos: u32,
    vel: u32,
    damp: u32,
    quat: u32,
    angvel: u32,
    adamp: u32,
    live: u32,
    count: u32,
    exact: u32,
) -> u32 {
    let mut done = 0u32;
    unsafe {
        for i in 0..count as usize {
            if core::ptr::read((live as usize + i) as *const u8) == 0 {
                continue;
            }
            let p = pos as usize + i * 24;
            let v = vel as usize + i * 24;
            let q = quat as usize + i * 32;
            let w = angvel as usize + i * 24;

            // linear: vel += g * dt, damping, pos += vel * dt
            let mut vx = f64r(v) + gx * dt;
            let mut vy = f64r(v + 8) + gy * dt;
            let mut vz = f64r(v + 16) + gz * dt;
            let ld = if exact != 0 {
                js_exp(-f64r(damp as usize + i * 8) * dt * 60.0)
            } else {
                exp(-f64r(damp as usize + i * 8) * dt * 60.0)
            };
            vx *= ld;
            vy *= ld;
            vz *= ld;
            f64w(v, vx);
            f64w(v + 8, vy);
            f64w(v + 16, vz);
            f64w(p, f64r(p) + vx * dt);
            f64w(p + 8, f64r(p + 8) + vy * dt);
            f64w(p + 16, f64r(p + 16) + vz * dt);

            // angular damping
            let ad = if exact != 0 {
                js_exp(-f64r(adamp as usize + i * 8) * dt * 60.0)
            } else {
                exp(-f64r(adamp as usize + i * 8) * dt * 60.0)
            };
            let wx = f64r(w) * ad;
            let wy = f64r(w + 8) * ad;
            let wz = f64r(w + 16) * ad;
            f64w(w, wx);
            f64w(w + 8, wy);
            f64w(w + 16, wz);

            // quaternion integration (dq = angVel * 0.5 * dt, then q += dq ⊗ style)
            let half = 0.5 * dt;
            let dq0 = wx * half;
            let dq1 = wy * half;
            let dq2 = wz * half;
            let dq3 = 0.0; // JS reference: dq = [w0*half, w1*half, w2*half, 0]
            let q0 = f64r(q);
            let q1 = f64r(q + 8);
            let q2 = f64r(q + 16);
            let q3 = f64r(q + 24);
            let nx = q3 * dq0 + q0 * dq3 + q1 * dq2 - q2 * dq1;
            let ny = q3 * dq1 - q0 * dq2 + q1 * dq3 + q2 * dq0;
            let nz = q3 * dq2 + q0 * dq1 - q1 * dq0 + q2 * dq3;
            let nw = q3 * dq3 - q0 * dq0 - q1 * dq1 - q2 * dq2;
            let mut n0 = q0 + nx;
            let mut n1 = q1 + ny;
            let mut n2 = q2 + nz;
            let mut n3 = q3 + nw;
            let mut l = if exact != 0 {
                js_hypot(n0, n1, n2, n3)
            } else {
                n0 * n0 + n1 * n1 + n2 * n2 + n3 * n3
            };
            if !(l > 0.0) {
                l = 1.0;
            }
            n0 /= l;
            n1 /= l;
            n2 /= l;
            n3 /= l;
            f64w(q, n0);
            f64w(q + 8, n1);
            f64w(q + 16, n2);
            f64w(q + 24, n3);

            done += 1;
        }
    }
    done
}

/// Batch quaternion normalize (f64 view, xyzw at i * 32). Utility export.
#[no_mangle]
pub extern "C" fn four_quat_normalize(quat: u32, count: u32) {
    unsafe {
        for i in 0..count as usize {
            let q = quat as usize + i * 32;
            let mut x = f64r(q);
            let mut y = f64r(q + 8);
            let mut z = f64r(q + 16);
            let mut w = f64r(q + 24);
            let mut l = js_hypot(x, y, z, w);
            if !(l > 0.0) {
                l = 1.0;
            }
            x /= l;
            y /= l;
            z /= l;
            w /= l;
            f64w(q, x);
            f64w(q + 8, y);
            f64w(q + 16, z);
            f64w(q + 24, w);
        }
    }
}