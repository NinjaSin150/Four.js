//! Four.js core kernels — batched typed-array math compiled to WebAssembly.
//!
//! Design (clean-room, original code; no third-party source):
//! - Raw `wasm32-unknown-unknown` cdylib, hand-written JS glue in
//!   `src/wasm.js`. No wasm-bindgen: every kernel takes raw pointers into
//!   exported linear memory plus a count and a few scalars, so there is no
//!   string/object chatter across the boundary — one call per system per
//!   frame, results in place.
//! - All matrices are column-major `f32[16]`, quaternions `[x, y, z, w]`,
//!   matching `src/math.js` (`m4.fromTRS` / `m4.mul` conventions).
//! - Every kernel has a pure-JS twin in `src/wasm.js` with identical
//!   semantics (verified within epsilon in Node). If WASM is unavailable,
//!   blocked, or slower at a given size, the JS path is used instead.
//!
//! Buffer layouts are documented per kernel and mirrored in `src/wasm.js`.
//! Pointers must be valid for the stated lengths; null pointers are a no-op
//! (defensive: a bad call must never trap the whole engine).

use std::alloc::{alloc, dealloc, Layout};
use std::slice;

/// ABI version. JS refuses a module whose version it does not understand.
#[no_mangle]
pub extern "C" fn four_version() -> u32 {
    1
}

/// Allocate `bytes` (8-byte aligned) in linear memory. Returns null on
/// failure / zero size. Pair with `four_free(ptr, bytes)` (same size).
#[no_mangle]
pub extern "C" fn four_alloc(bytes: u32) -> *mut u8 {
    if bytes == 0 {
        return std::ptr::null_mut();
    }
    match Layout::from_size_align(bytes as usize, 8) {
        Ok(layout) => unsafe { alloc(layout) },
        Err(_) => std::ptr::null_mut(),
    }
}

/// Free a buffer from `four_alloc` with the identical byte size.
#[no_mangle]
pub extern "C" fn four_free(ptr: *mut u8, bytes: u32) {
    if ptr.is_null() || bytes == 0 {
        return;
    }
    if let Ok(layout) = Layout::from_size_align(bytes as usize, 8) {
        unsafe { dealloc(ptr, layout) }
    }
}

#[inline]
unsafe fn f32s<'a>(ptr: *mut f32, len: usize) -> Option<&'a mut [f32]> {
    if ptr.is_null() {
        None
    } else {
        Some(slice::from_raw_parts_mut(ptr, len))
    }
}

// ---------------------------------------------------------------- particles

/// Particle integration step, in place. Mirrors the force model of
/// `src/particles.js` `ParticleSystem.update` (drag semantics, swirl around
/// the Y axis through a per-particle center, seeded sine turbulence) minus
/// color/size curves, compaction and ghost trails, which stay in JS.
///
/// Layouts (n particles): `pos`/`vel`/`center` = 3n, `life`/`grav`/`drag`/
/// `swirl`/`turb`/`seed` = n. `life` is decremented by `dt`; particles with
/// `life <= 0` (or NaN life / non-finite pos/vel) are left untouched so the
/// caller can compact or respawn them. Drag: `< 1` is velocity retention
/// per 60fps frame, `>= 1` is an exponential damping coefficient (same as
/// ParticleSystem). Returns the number of particles still alive.
#[no_mangle]
pub extern "C" fn four_particles_step(
    pos: *mut f32,
    vel: *mut f32,
    life: *mut f32,
    grav: *const f32,
    drag: *const f32,
    swirl: *const f32,
    turb: *const f32,
    seed: *const f32,
    center: *const f32,
    n: u32,
    dt: f32,
    wind_x: f32,
    wind_y: f32,
    wind_z: f32,
    time: f32,
) -> u32 {
    let n = n as usize;
    if n == 0
        || pos.is_null()
        || vel.is_null()
        || life.is_null()
        || grav.is_null()
        || drag.is_null()
        || swirl.is_null()
        || turb.is_null()
        || seed.is_null()
        || center.is_null()
    {
        return 0;
    }
    let pos = unsafe { slice::from_raw_parts_mut(pos, n * 3) };
    let vel = unsafe { slice::from_raw_parts_mut(vel, n * 3) };
    let life = unsafe { slice::from_raw_parts_mut(life, n) };
    let grav = unsafe { slice::from_raw_parts(grav, n) };
    let drag = unsafe { slice::from_raw_parts(drag, n) };
    let swirl = unsafe { slice::from_raw_parts(swirl, n) };
    let turb = unsafe { slice::from_raw_parts(turb, n) };
    let seed = unsafe { slice::from_raw_parts(seed, n) };
    let center = unsafe { slice::from_raw_parts(center, n * 3) };

    let mut alive = 0u32;
    // Drag-factor cache: emitters usually give every particle the same
    // drag, and powf/expf dominate this kernel. Identical results.
    let mut cached_drag = f32::NAN;
    let mut cached_factor = 1.0f32;
    for i in 0..n {
        life[i] -= dt;
        if !(life[i] > 0.0) {
            continue;
        }
        let (px, py, pz) = (pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
        let (vx0, vy0, vz0) = (vel[i * 3], vel[i * 3 + 1], vel[i * 3 + 2]);
        if !px.is_finite()
            || !py.is_finite()
            || !pz.is_finite()
            || !vx0.is_finite()
            || !vy0.is_finite()
            || !vz0.is_finite()
        {
            continue;
        }
        let d = if drag[i] == cached_drag {
            cached_factor
        } else {
            let f = if drag[i] < 1.0 {
                drag[i].max(0.0).powf(dt * 60.0)
            } else {
                (-drag[i] * dt).exp()
            };
            cached_drag = drag[i];
            cached_factor = f;
            f
        };
        let mut vx = vx0 * d + wind_x * dt;
        let mut vy = vy0 * d + (grav[i] + wind_y) * dt;
        let mut vz = vz0 * d + wind_z * dt;
        if swirl[i] != 0.0 {
            let dx = px - center[i * 3];
            let dz = pz - center[i * 3 + 2];
            vx += -dz * swirl[i] * dt;
            vz += dx * swirl[i] * dt;
        }
        if turb[i] != 0.0 {
            let s = seed[i];
            let t = time * 2.1;
            let a = turb[i] * dt;
            vx += (py * 1.7 + t + s).sin() * a;
            vy += (pz * 1.9 + t * 1.3 + s * 1.7).sin() * a * 0.6;
            vz += (px * 1.5 + t * 0.8 + s * 2.3).cos() * a;
        }
        vel[i * 3] = vx;
        vel[i * 3 + 1] = vy;
        vel[i * 3 + 2] = vz;
        pos[i * 3] = px + vx * dt;
        pos[i * 3 + 1] = py + vy * dt;
        pos[i * 3 + 2] = pz + vz * dt;
        alive += 1;
    }
    alive
}

// ------------------------------------------------------------------ physics

/// Sphere rigid-body step: gravity integration, ground-plane contact and
/// pairwise sphere-sphere collision (positional split + restitution
/// impulse, pair order i<j — deterministic and identical to the JS twin).
///
/// Layouts (n bodies): `pos`/`vel` = 3n, `radius`/`inv_mass` = n
/// (`inv_mass = 0` is static). `ground_y` is the floor plane height;
/// `restitution` in [0,1], `friction` in [0,1] (tangential velocity kept
/// factor on ground contact is `1 - friction`).
///
/// Honest scope: the broadphase is O(n^2) pair testing. That is the heavy
/// part WASM accelerates, and it is fine up to roughly 1–2k spheres; a
/// spatial hash is future work, not claimed here. This kernel complements
/// `src/physics.js` (full shapes/joints stay in JS); it is for large
/// sphere crowds (debris, balls, particles-with-collision).
#[no_mangle]
pub extern "C" fn four_physics_spheres(
    pos: *mut f32,
    vel: *mut f32,
    radius: *const f32,
    inv_mass: *const f32,
    n: u32,
    dt: f32,
    grav_x: f32,
    grav_y: f32,
    grav_z: f32,
    ground_y: f32,
    restitution: f32,
    friction: f32,
) {
    let n = n as usize;
    if n == 0 || pos.is_null() || vel.is_null() || radius.is_null() || inv_mass.is_null() {
        return;
    }
    let pos = unsafe { slice::from_raw_parts_mut(pos, n * 3) };
    let vel = unsafe { slice::from_raw_parts_mut(vel, n * 3) };
    let radius = unsafe { slice::from_raw_parts(radius, n) };
    let inv_mass = unsafe { slice::from_raw_parts(inv_mass, n) };
    let rest = restitution.clamp(0.0, 1.0);
    let keep = 1.0 - friction.clamp(0.0, 1.0);

    for i in 0..n {
        if inv_mass[i] <= 0.0 {
            continue;
        }
        vel[i * 3] += grav_x * dt;
        vel[i * 3 + 1] += grav_y * dt;
        vel[i * 3 + 2] += grav_z * dt;
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        let floor = ground_y + radius[i];
        if pos[i * 3 + 1] < floor {
            pos[i * 3 + 1] = floor;
            if vel[i * 3 + 1] < 0.0 {
                vel[i * 3 + 1] = -vel[i * 3 + 1] * rest;
            }
            vel[i * 3] *= keep;
            vel[i * 3 + 2] *= keep;
        }
    }

    for i in 0..n {
        for j in (i + 1)..n {
            let wsum = inv_mass[i] + inv_mass[j];
            if wsum <= 0.0 {
                continue;
            }
            let dx = pos[j * 3] - pos[i * 3];
            let dy = pos[j * 3 + 1] - pos[i * 3 + 1];
            let dz = pos[j * 3 + 2] - pos[i * 3 + 2];
            let rsum = radius[i] + radius[j];
            let dist_sq = dx * dx + dy * dy + dz * dz;
            if dist_sq >= rsum * rsum {
                continue;
            }
            // Coincident centers: deterministic +X separation normal.
            let (nx, ny, nz, dist) = if dist_sq > 1e-12 {
                let dist = dist_sq.sqrt();
                (dx / dist, dy / dist, dz / dist, dist)
            } else {
                (1.0, 0.0, 0.0, 0.0)
            };
            let pen = rsum - dist;
            let ci = pen * (inv_mass[i] / wsum);
            let cj = pen * (inv_mass[j] / wsum);
            pos[i * 3] -= nx * ci;
            pos[i * 3 + 1] -= ny * ci;
            pos[i * 3 + 2] -= nz * ci;
            pos[j * 3] += nx * cj;
            pos[j * 3 + 1] += ny * cj;
            pos[j * 3 + 2] += nz * cj;
            let rvx = vel[j * 3] - vel[i * 3];
            let rvy = vel[j * 3 + 1] - vel[i * 3 + 1];
            let rvz = vel[j * 3 + 2] - vel[i * 3 + 2];
            let vn = rvx * nx + rvy * ny + rvz * nz;
            if vn < 0.0 {
                let impulse = -(1.0 + rest) * vn / wsum;
                vel[i * 3] -= nx * impulse * inv_mass[i];
                vel[i * 3 + 1] -= ny * impulse * inv_mass[i];
                vel[i * 3 + 2] -= nz * impulse * inv_mass[i];
                vel[j * 3] += nx * impulse * inv_mass[j];
                vel[j * 3 + 1] += ny * impulse * inv_mass[j];
                vel[j * 3 + 2] += nz * impulse * inv_mass[j];
            }
        }
    }
}

// ------------------------------------------------------------------ matrices

#[inline]
fn mat_mul(out: &mut [f32], a: &[f32], b: &[f32]) {
    // out = a * b, column-major, alias-safe via locals (mirrors m4.mul).
    let (a0, a1, a2, a3) = (a[0], a[1], a[2], a[3]);
    let (a4, a5, a6, a7) = (a[4], a[5], a[6], a[7]);
    let (a8, a9, a10, a11) = (a[8], a[9], a[10], a[11]);
    let (a12, a13, a14, a15) = (a[12], a[13], a[14], a[15]);
    for c in 0..4 {
        let (b0, b1, b2, b3) = (b[c * 4], b[c * 4 + 1], b[c * 4 + 2], b[c * 4 + 3]);
        out[c * 4] = a0 * b0 + a4 * b1 + a8 * b2 + a12 * b3;
        out[c * 4 + 1] = a1 * b0 + a5 * b1 + a9 * b2 + a13 * b3;
        out[c * 4 + 2] = a2 * b0 + a6 * b1 + a10 * b2 + a14 * b3;
        out[c * 4 + 3] = a3 * b0 + a7 * b1 + a11 * b2 + a15 * b3;
    }
}

#[inline]
fn from_trs(out: &mut [f32], t: &[f32]) {
    // t = [px,py,pz, qx,qy,qz,qw, sx,sy,sz]; mirrors m4.fromTRS exactly,
    // including degenerate-quaternion -> identity rotation.
    let (mut x, mut y, mut z, mut w) = (t[3], t[4], t[5], t[6]);
    let ql = (x * x + y * y + z * z + w * w).sqrt();
    if !(ql >= 1e-6) {
        x = 0.0;
        y = 0.0;
        z = 0.0;
        w = 1.0;
    } else {
        x /= ql;
        y /= ql;
        z /= ql;
        w /= ql;
    }
    let (x2, y2, z2) = (x + x, y + y, z + z);
    let (xx, xy, xz) = (x * x2, x * y2, x * z2);
    let (yy, yz, zz) = (y * y2, y * z2, z * z2);
    let (wx, wy, wz) = (w * x2, w * y2, w * z2);
    out[0] = (1.0 - (yy + zz)) * t[7];
    out[1] = (xy + wz) * t[7];
    out[2] = (xz - wy) * t[7];
    out[3] = 0.0;
    out[4] = (xy - wz) * t[8];
    out[5] = (1.0 - (xx + zz)) * t[8];
    out[6] = (yz + wx) * t[8];
    out[7] = 0.0;
    out[8] = (xz + wy) * t[9];
    out[9] = (yz - wx) * t[9];
    out[10] = (1.0 - (xx + yy)) * t[9];
    out[11] = 0.0;
    out[12] = t[0];
    out[13] = t[1];
    out[14] = t[2];
    out[15] = 1.0;
}

/// Scene world-matrix update for a whole hierarchy in one call.
/// `trs` = 10n ([pos3, quat4, scale3] per node), `parents` = n i32
/// (parent index, or -1 for root; parents must precede children —
/// topological order — an out-of-range / forward parent is treated as
/// root), `world` = 16n output (column-major). world[i] = world[parent] *
/// local[i].
#[no_mangle]
pub extern "C" fn four_world_matrices(
    trs: *const f32,
    parents: *const i32,
    world: *mut f32,
    n: u32,
) {
    let n = n as usize;
    if n == 0 || trs.is_null() || parents.is_null() || world.is_null() {
        return;
    }
    let trs = unsafe { slice::from_raw_parts(trs, n * 10) };
    let parents = unsafe { slice::from_raw_parts(parents, n) };
    let world = unsafe { f32s(world, n * 16) }.unwrap();
    let mut local = [0.0f32; 16];
    for i in 0..n {
        from_trs(&mut local, &trs[i * 10..i * 10 + 10]);
        let p = parents[i];
        if p >= 0 && (p as usize) < i {
            // Copy parent out first so `world` can be written in place.
            let mut parent = [0.0f32; 16];
            parent.copy_from_slice(&world[p as usize * 16..p as usize * 16 + 16]);
            let mut out = [0.0f32; 16];
            mat_mul(&mut out, &parent, &local);
            world[i * 16..i * 16 + 16].copy_from_slice(&out);
        } else {
            world[i * 16..i * 16 + 16].copy_from_slice(&local);
        }
    }
}

/// Skinning palette: `palette[i] = bone_world[i] * inverse_bind[i]`
/// (16b each, column-major). Mirrors `Rig.update`'s skin-matrix step.
/// Small bone counts are usually faster in JS once boundary/copy cost is
/// counted — see docs/wasm-benchmark.json; the win is chaining this with
/// `four_skin_vertices` on buffers already resident in WASM memory.
#[no_mangle]
pub extern "C" fn four_skin_palette(
    bone_world: *const f32,
    inverse_bind: *const f32,
    palette: *mut f32,
    bones: u32,
) {
    let b = bones as usize;
    if b == 0 || bone_world.is_null() || inverse_bind.is_null() || palette.is_null() {
        return;
    }
    let bone_world = unsafe { slice::from_raw_parts(bone_world, b * 16) };
    let inverse_bind = unsafe { slice::from_raw_parts(inverse_bind, b * 16) };
    let palette = unsafe { f32s(palette, b * 16) }.unwrap();
    let mut out = [0.0f32; 16];
    for i in 0..b {
        mat_mul(
            &mut out,
            &bone_world[i * 16..i * 16 + 16],
            &inverse_bind[i * 16..i * 16 + 16],
        );
        palette[i * 16..i * 16 + 16].copy_from_slice(&out);
    }
}

/// CPU skinning of a whole mesh in one call (4 influences per vertex).
/// Layouts (v vertices, b bones): `pos`/`norm`/`out_pos`/`out_norm` = 3v,
/// `indices` = 4v u32, `weights` = 4v, `palette` = 16b. Weights are used
/// as given (normalize upstream, e.g. `normalizeSkinWeights`); a vertex
/// whose weight sum is ~0 is copied through unchanged. Bone indices are
/// clamped into range. Normals use the upper 3x3 and are renormalized
/// (degenerate normals pass through). Affine transforms assumed (the
/// palette bottom row is ignored), matching GPU skinning in the renderer.
#[no_mangle]
pub extern "C" fn four_skin_vertices(
    pos: *const f32,
    norm: *const f32,
    indices: *const u32,
    weights: *const f32,
    palette: *const f32,
    bones: u32,
    out_pos: *mut f32,
    out_norm: *mut f32,
    v: u32,
) {
    let v = v as usize;
    let b = bones as usize;
    if v == 0
        || b == 0
        || pos.is_null()
        || norm.is_null()
        || indices.is_null()
        || weights.is_null()
        || palette.is_null()
        || out_pos.is_null()
        || out_norm.is_null()
    {
        return;
    }
    let pos = unsafe { slice::from_raw_parts(pos, v * 3) };
    let norm = unsafe { slice::from_raw_parts(norm, v * 3) };
    let indices = unsafe { slice::from_raw_parts(indices, v * 4) };
    let weights = unsafe { slice::from_raw_parts(weights, v * 4) };
    let palette = unsafe { slice::from_raw_parts(palette, b * 16) };
    let out_pos = unsafe { f32s(out_pos, v * 3) }.unwrap();
    let out_norm = unsafe { f32s(out_norm, v * 3) }.unwrap();

    for i in 0..v {
        let (px, py, pz) = (pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
        let (nx, ny, nz) = (norm[i * 3], norm[i * 3 + 1], norm[i * 3 + 2]);
        let wsum = weights[i * 4] + weights[i * 4 + 1] + weights[i * 4 + 2] + weights[i * 4 + 3];
        if !(wsum.abs() > 1e-8) {
            out_pos[i * 3] = px;
            out_pos[i * 3 + 1] = py;
            out_pos[i * 3 + 2] = pz;
            out_norm[i * 3] = nx;
            out_norm[i * 3 + 1] = ny;
            out_norm[i * 3 + 2] = nz;
            continue;
        }
        let (mut ox, mut oy, mut oz) = (0.0f32, 0.0f32, 0.0f32);
        let (mut onx, mut ony, mut onz) = (0.0f32, 0.0f32, 0.0f32);
        for k in 0..4 {
            let w = weights[i * 4 + k];
            if w == 0.0 {
                continue;
            }
            let bone = (indices[i * 4 + k] as usize).min(b - 1);
            let m = &palette[bone * 16..bone * 16 + 16];
            ox += w * (m[0] * px + m[4] * py + m[8] * pz + m[12]);
            oy += w * (m[1] * px + m[5] * py + m[9] * pz + m[13]);
            oz += w * (m[2] * px + m[6] * py + m[10] * pz + m[14]);
            onx += w * (m[0] * nx + m[4] * ny + m[8] * nz);
            ony += w * (m[1] * nx + m[5] * ny + m[9] * nz);
            onz += w * (m[2] * nx + m[6] * ny + m[10] * nz);
        }
        out_pos[i * 3] = ox;
        out_pos[i * 3 + 1] = oy;
        out_pos[i * 3 + 2] = oz;
        let nl = (onx * onx + ony * ony + onz * onz).sqrt();
        if nl > 1e-8 {
            out_norm[i * 3] = onx / nl;
            out_norm[i * 3 + 1] = ony / nl;
            out_norm[i * 3 + 2] = onz / nl;
        } else {
            out_norm[i * 3] = nx;
            out_norm[i * 3 + 1] = ny;
            out_norm[i * 3 + 2] = nz;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn version_and_alloc() {
        assert_eq!(four_version(), 1);
        let p = four_alloc(64);
        assert!(!p.is_null());
        four_free(p, 64);
        assert!(four_alloc(0).is_null());
    }

    #[test]
    fn world_matrices_parent_translation() {
        // root at (1,2,3), child local (0,1,0) -> world (1,3,3)
        let trs: [f32; 20] = [
            1.0, 2.0, 3.0, 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, 1.0, //
            0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, 1.0,
        ];
        let parents: [i32; 2] = [-1, 0];
        let mut world = [0.0f32; 32];
        four_world_matrices(trs.as_ptr(), parents.as_ptr(), world.as_mut_ptr(), 2);
        assert_eq!(&world[16 + 12..16 + 15], &[1.0, 3.0, 3.0]);
    }

    #[test]
    fn physics_ground_rest() {
        let mut pos = [0.0f32, 0.4, 0.0];
        let mut vel = [0.0f32, -1.0, 0.0];
        let radius = [0.5f32];
        let inv_mass = [1.0f32];
        four_physics_spheres(
            pos.as_mut_ptr(),
            vel.as_mut_ptr(),
            radius.as_ptr(),
            inv_mass.as_ptr(),
            1,
            1.0 / 60.0,
            0.0,
            -9.81,
            0.0,
            0.0,
            0.0,
            0.0,
        );
        assert_eq!(pos[1], 0.5);
        assert_eq!(vel[1], 0.0);
    }

    #[test]
    fn particles_gravity_and_death() {
        let mut pos = [0.0f32, 10.0, 0.0, 0.0, 0.0, 0.0];
        let mut vel = [0.0f32; 6];
        let mut life = [1.0f32, 0.001];
        let grav = [-10.0f32, -10.0];
        let drag = [1.0f32, 1.0]; // exp(-dt) ~ 0.983 at 60fps... use >=1 branch
        let zeros = [0.0f32; 2];
        let center = [0.0f32; 6];
        let alive = four_particles_step(
            pos.as_mut_ptr(),
            vel.as_mut_ptr(),
            life.as_mut_ptr(),
            grav.as_ptr(),
            drag.as_ptr(),
            zeros.as_ptr(),
            zeros.as_ptr(),
            zeros.as_ptr(),
            center.as_ptr(),
            2,
            1.0 / 60.0,
            0.0,
            0.0,
            0.0,
            0.0,
        );
        assert_eq!(alive, 1);
        assert!(vel[1] < 0.0 && pos[1] < 10.0);
        assert_eq!(pos[4], 0.0); // dead particle untouched
    }
}
