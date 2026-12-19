"""Synthesize seamless-looping ambience/music beds for FaithCom (all original, no samples).
Usage: python synth_beds.py <outdir>   -> writes rain.wav wind.wav fire.wav birds.wav piano.wav pad.wav
"""
import sys, wave
import numpy as np

SR = 44100
rng = np.random.default_rng(7)
OUT = sys.argv[1]


def _filt(x, g):
    X = np.fft.rfft(x, axis=0)
    return np.fft.irfft(X * (g[:, None] if x.ndim > 1 else g), n=len(x), axis=0)


def lp(x, cutoff):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return _filt(x, 1 / np.sqrt(1 + (f / cutoff) ** 4))


def hp(x, cutoff):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return _filt(x, 1 / np.sqrt(1 + (cutoff / np.maximum(f, 1e-3)) ** 4))


def loopify(x, L, X):
    """x has length >= L+X. Return a seamless loop of length L (tail crossfaded into head)."""
    out = x[:L].copy()
    t = np.linspace(0, 1, X)[:, None]
    out[:X] = x[:X] * np.sqrt(t) + x[L:L + X] * np.sqrt(1 - t)
    return out


def smooth_env(n, rate_hz, lo, hi):
    pts = int(n / SR * rate_hz) + 3
    v = rng.uniform(lo, hi, pts)
    xs = np.linspace(0, pts - 1, n)
    i = xs.astype(int)
    fr = xs - i
    fr = fr * fr * (3 - 2 * fr)
    return v[i] * (1 - fr) + v[np.minimum(i + 1, pts - 1)] * fr


def norm(x, peak=0.7):
    return x / (np.max(np.abs(x)) + 1e-9) * peak


def save(name, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(f"{OUT}/{name}.wav", 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print(name, f"{len(x) / SR:.1f}s")


def rain(L=30.0, X=2.0):
    n = int((L + X) * SR)
    hiss = hp(lp(rng.standard_normal((n, 2)), 7000), 800) * 0.5
    body = lp(rng.standard_normal((n, 2)), 1200) * 0.6
    drops = np.zeros((n, 2))
    for p in rng.integers(0, n - 2000, int(n / SR * 60)):
        d = int(rng.uniform(200, 900))
        t = np.arange(d) / SR
        s = np.sin(2 * np.pi * rng.uniform(2500, 6000) * t) * np.exp(-t * rng.uniform(150, 400)) * rng.uniform(0.05, 0.25)
        pan = rng.uniform(0, 1)
        drops[p:p + d, 0] += s * (1 - pan); drops[p:p + d, 1] += s * pan
    x = (hiss + body) * smooth_env(n, 0.2, 0.8, 1.0)[:, None] + drops
    return norm(loopify(x, int(L * SR), int(X * SR)), 0.6)


def wind(L=40.0, X=4.0):
    n = int((L + X) * SR)
    w = rng.standard_normal((n, 2))
    env = smooth_env(n, 0.15, 0.25, 1.0)[:, None]
    x = (lp(w, 350) + hp(lp(w, 1100), 500) * 0.35 * env) * env
    return norm(loopify(x, int(L * SR), int(X * SR)), 0.6)


def fire(L=30.0, X=2.0):
    n = int((L + X) * SR)
    rumble = lp(rng.standard_normal((n, 2)), 180) * smooth_env(n, 0.5, 0.6, 1.0)[:, None]
    hiss = hp(lp(rng.standard_normal((n, 2)), 5000), 1500) * 0.08
    cr = np.zeros((n, 2))
    for p in rng.integers(0, n - 3000, int(n / SR * 9)):
        d = int(rng.uniform(80, 600))
        burst = rng.standard_normal(d) * np.exp(-np.arange(d) / (d / 5)) * rng.uniform(0.1, 1.0) ** 2
        pan = rng.uniform(0.2, 0.8)
        cr[p:p + d, 0] += burst * (1 - pan); cr[p:p + d, 1] += burst * pan
    x = rumble + hiss + hp(cr, 1200) * 1.6
    return norm(loopify(x, int(L * SR), int(X * SR)), 0.6)


def birds(L=36.0, X=2.0):
    n = int((L + X) * SR)
    x = hp(lp(rng.standard_normal((n, 2)), 3000), 300) * 0.04
    tc = 0.5
    while tc < L + X - 2:
        base = [3200, 4200, 2600][rng.integers(0, 3)]
        pan, amp, tt = rng.uniform(0.15, 0.85), rng.uniform(0.15, 0.5), tc
        for _ in range(int(rng.integers(2, 7))):
            d = rng.uniform(0.05, 0.16)
            t = np.arange(int(d * SR)) / SR
            sweep = base * (1 + rng.uniform(-0.15, 0.25) * t / d) + 300 * np.sin(2 * np.pi * rng.uniform(20, 45) * t)
            s = np.sin(2 * np.pi * np.cumsum(sweep) / SR) * np.sin(np.pi * t / d) ** 2 * amp
            p = int(tt * SR)
            x[p:p + len(s), 0] += s * (1 - pan); x[p:p + len(s), 1] += s * pan
            tt += d + rng.uniform(0.03, 0.12)
        tc = tt + rng.uniform(0.8, 3.5)
    return norm(loopify(x, int(L * SR), int(X * SR)), 0.6)


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


NOTE = {'D4': 62, 'E4': 64, 'G4': 67, 'A4': 69, 'B4': 71, 'D5': 74,
        'B2': 47, 'C3': 48, 'D3': 50, 'E3': 52, 'G3': 55, 'A3': 57}


def piano_note(freq, dur, amp):
    t = np.arange(int(dur * SR)) / SR
    s = sum(a * np.sin(2 * np.pi * freq * h * t) * np.exp(-t * (1.2 + 0.9 * h))
            for h, a in [(1, 1.0), (2, 0.45), (3, 0.2), (4, 0.1), (5, 0.05)])
    return s * np.minimum(1, t / 0.008) * amp


def reverb(x, secs=2.5, mix=0.3):
    m = int(secs * SR)
    ir = lp(rng.standard_normal((m, 2)) * np.exp(-np.arange(m) / SR * 3.0)[:, None], 4000)
    nfft = 1 << int(np.ceil(np.log2(len(x) + m)))
    wet = np.fft.irfft(np.fft.rfft(x, nfft, axis=0) * np.fft.rfft(ir, nfft, axis=0), nfft, axis=0)[:len(x)]
    wet = wet / (np.max(np.abs(wet)) + 1e-9) * np.max(np.abs(x))
    return x * (1 - mix) + wet * mix


def piano():
    """New Britain (1829, public domain; the tune of 'Amazing Grace'), soft piano, 3/4, 60 bpm."""
    beat = 1.0
    mel = [('D4', 1),
           ('G4', 2), ('B4', .5), ('G4', .5), ('B4', 2), ('A4', 1), ('G4', 2), ('E4', 1), ('D4', 2), ('D4', 1),
           ('G4', 2), ('B4', .5), ('G4', .5), ('B4', 2), ('A4', 1), ('D5', 3), ('D5', 2), ('B4', 1),
           ('D5', 1.5), ('B4', .5), ('D5', .5), ('B4', .5), ('G4', 2), ('D4', 1), ('E4', 1.5), ('G4', .5), ('G4', .5), ('E4', .5), ('D4', 2), ('D4', 1),
           ('G4', 2), ('B4', .5), ('G4', .5), ('B4', 2), ('A4', 1), ('G4', 3), ('G4', 2)]
    chords = ['G', 'G', 'C', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'G', 'G', 'D', 'G', 'G']
    voic = {'G': ['G3', 'B2', 'D3'], 'C': ['C3', 'E3', 'G3'], 'D': ['D3', 'A3', 'D4']}
    Ls = int(sum(d for _, d in mel) * beat * SR)
    x = np.zeros((Ls + 5 * SR, 2))

    def add(sig, t0, pan):
        p = int(t0 * SR) % Ls
        e = min(len(x), p + len(sig))
        x[p:e, 0] += sig[:e - p] * (1 - pan); x[p:e, 1] += sig[:e - p] * pan

    t = 0.0
    for name, d in mel:
        add(piano_note(midi(NOTE[name]), d * beat + 1.5, 0.35), t, 0.55)
        t += d * beat
    for bar, ch in enumerate(chords):
        for k, nm in enumerate(voic[ch]):
            add(piano_note(midi(NOTE[nm]), 3.5, 0.14), (1 + bar * 3) * beat + k * 0.08, 0.4)
    x = reverb(x, 2.5, 0.35)
    out = x[:Ls].copy()
    out[:len(x) - Ls] += x[Ls:]  # wrap decays into the loop start -> seamless
    return norm(out, 0.6)


def pad(L=32.0, X=4.0):
    """Slow G - Em - C - D pad of soft detuned sines."""
    n = int((L + X) * SR)
    t = np.arange(n) / SR
    prog = [[55, 59, 62, 67], [52, 55, 59, 64], [48, 55, 60, 64], [50, 57, 62, 66]]
    seg = L / 4
    x = np.zeros((n, 2))
    for i in range(-1, 6):
        env = np.clip(1 - np.abs((t - (i * seg + seg / 2)) / (seg * 0.75)), 0, 1) ** 1.5
        for nn in prog[i % 4]:
            for det, pan in [(-0.12, 0.3), (0.12, 0.7)]:
                f = midi(nn) + det
                s = (np.sin(2 * np.pi * f * t) + 0.15 * np.sin(4 * np.pi * f * t)) * env
                x[:, 0] += s * (1 - pan); x[:, 1] += s * pan
    return norm(loopify(lp(x, 1500), int(L * SR), int(X * SR)), 0.6)


if __name__ == '__main__':
    only = sys.argv[2:] or ['rain', 'wind', 'fire', 'birds', 'piano', 'pad']
    for name in only:
        save(name, globals()[name]())
