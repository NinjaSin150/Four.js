#!/usr/bin/env python3
"""15-second synthwave bed for the Four.js vs three.js comparison video.
128 BPM, Am-F-C-G, kick/hat/bass/pad. Writes /tmp/fourjs-music.wav (stereo 16-bit 44.1 kHz)."""
import numpy as np, wave

SR = 44100
BPM = 128.0
BEAT = 60.0 / BPM               # 0.46875 s
TOTAL = 32 * BEAT               # exactly 15.0 s
N = int(SR * TOTAL)
t_all = np.arange(N) / SR

def lp(x, fc):
    """FFT low-pass — fast and good enough for a music bed."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X[f > fc] = 0
    return np.fft.irfft(X, len(x))

def saw(freq, n):
    ph = (t_all[:n] * freq) % 1.0
    return 2.0 * ph - 1.0

def add(buf, start, sig, gain):
    i0 = int(start * SR)
    i1 = min(i0 + len(sig), N)
    if i0 < N:
        buf[i0:i1] += sig[: i1 - i0] * gain

mix = np.zeros(N)

# --- kick: every beat, pitch sweep 130->45 Hz ---
for b in range(32):
    n = int(0.28 * SR)
    t = np.arange(n) / SR
    f = 45 + 85 * np.exp(-t * 26)
    ph = np.cumsum(f) / SR
    add(mix, b * BEAT, np.sin(2 * np.pi * ph) * np.exp(-t * 18), 0.62)

# --- hats: offbeat 8ths ---
rng = np.random.default_rng(4)
for b in range(64):
    off = b * BEAT / 2 + BEAT / 2
    if off >= TOTAL: break
    n = int(0.05 * SR)
    t = np.arange(n) / SR
    add(mix, off, rng.standard_normal(n) * np.exp(-t * 90), 0.11)

# --- bass: driving 8ths on chord roots ---
CHORDS = [  # (root, chord tones)
    (55.00, (220.00, 261.63, 329.63)),   # Am
    (43.65, (174.61, 220.00, 261.63)),   # F
    (65.41, (261.63, 329.63, 392.00)),   # C
    (49.00, (196.00, 246.94, 293.66)),   # G
]
bass = np.zeros(N)
for ci, (root, _) in enumerate(CHORDS):
    seg = 8 * BEAT
    for k in range(16):  # 16 eighth notes per 2-bar segment
        start = ci * seg + k * BEAT / 2
        if start >= TOTAL: break
        n = int(0.21 * SR)
        t = np.arange(n) / SR
        freq = root * (2 if k % 8 == 7 else 1)
        add(bass, start, saw(freq, n) * np.exp(-t * 9), 1.0)
mix += lp(bass, 260) * 0.34

# --- pad: detuned saw chord tones, low-passed hard ---
pad = np.zeros(N)
for ci, (_, tones) in enumerate(CHORDS):
    start = ci * 8 * BEAT
    n = int(8 * BEAT * SR)
    if start * SR + n > N: n = N - int(start * SR)
    seg = np.zeros(n)
    for f0 in tones:
        for det in (0.997, 1.0, 1.004):
            seg += saw(f0 * det, n)
    env = np.ones(n)
    a = int(0.9 * SR); r = int(0.5 * SR)
    env[:a] = np.linspace(0, 1, a)
    env[-r:] *= np.linspace(1, 0, r)
    add(pad, start, seg * env, 1.0)
mix += lp(pad, 2400) * 0.16

# --- sparkle arp on the last bar (calls back the end card) ---
for k in range(8):
    start = 28 * BEAT + k * BEAT / 2
    n = int(0.18 * SR)
    t = np.arange(n) / SR
    f0 = [880.0, 1046.5, 1318.5, 1568.0, 1318.5, 1046.5, 880.0, 659.3][k]
    add(mix, start, np.sin(2 * np.pi * f0 * t) * np.exp(-t * 14), 0.09)

mix = np.tanh(mix * 1.15) * 0.85
mix[: int(0.05 * SR)] *= np.linspace(0, 1, int(0.05 * SR))
mix[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

# subtle stereo width
right = np.roll(mix, 180)
stereo = np.stack([mix * 0.98, right * 0.9], axis=1)
pcm = (np.clip(stereo, -1, 1) * 32767).astype(np.int16)

with wave.open("/tmp/fourjs-music.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("wrote /tmp/fourjs-music.wav", pcm.shape, f"{TOTAL:.2f}s")
