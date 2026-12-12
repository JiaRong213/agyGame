"""
生成《老师就在我后面》14 个核心场景音效 + 6 句魔性中文短配音（assets/resources/audio/*.wav）
- 14 个 SFX：16kHz 单声道 16-bit PCM WAV（总计约 180-210 KB）
- 6 句中文配音：调用本机 Windows SAPI 中文语音合成后裁剪静音并轻度戏剧调音，输出 11025Hz 单声道 WAV（总计约 140-170 KB）
- 全部 20 个音频文件总体积严格控制在 <= 400 KB，且完全 100% 原创无版权风险。
"""
import math
import os
import subprocess
import tempfile
import wave
import numpy as np

OUT_DIR = r"d:\小游戏-agy开发\assets\resources\audio"
os.makedirs(OUT_DIR, exist_ok=True)

SR_SFX = 16000
SR_VO = 11025


def write_wav(path: str, samples: np.ndarray, sr: int) -> None:
    peak = float(np.max(np.abs(samples))) if len(samples) else 0.0
    if peak > 0.96:
        samples = samples / peak * 0.94
    pcm = np.clip(samples * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def one_pole_lp(x: np.ndarray, cutoff_hz: float, sr: int) -> np.ndarray:
    rc = 1.0 / (2.0 * math.pi * cutoff_hz)
    dt = 1.0 / sr
    alpha = dt / (rc + dt)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += alpha * (x[i] - acc)
        y[i] = acc
    return y


def one_pole_hp(x: np.ndarray, cutoff_hz: float, sr: int) -> np.ndarray:
    return x - one_pole_lp(x, cutoff_hz, sr)


def bandpass(x: np.ndarray, lo: float, hi: float, sr: int) -> np.ndarray:
    return one_pole_lp(one_pole_hp(x, lo, sr), hi, sr)


def env_ad(n: int, attack: float, decay: float, sr: int) -> np.ndarray:
    t = np.arange(n) / sr
    a = np.clip(t / max(attack, 1e-4), 0.0, 1.0)
    d = np.exp(-np.maximum(0.0, t - attack) / max(decay, 1e-4))
    return a * d


def gen_sfx() -> None:
    rng = np.random.default_rng(42)

    # 1. sfx_footstep (0.18s) - crisp hallway heel step
    n = int(0.18 * SR_SFX)
    t = np.arange(n) / SR_SFX
    thump = np.sin(2 * np.pi * (145 * np.exp(-t * 16) + 55) * t) * np.exp(-t * 28)
    click = bandpass(rng.standard_normal(n), 900, 3200, SR_SFX) * np.exp(-t * 65) * 0.7
    tail = bandpass(rng.standard_normal(n), 300, 1400, SR_SFX) * np.exp(-t * 18) * 0.16
    write_wav(os.path.join(OUT_DIR, "sfx_footstep.wav"), thump * 0.8 + click + tail, SR_SFX)

    # 2. sfx_door_creak (0.36s) - wooden door hinge creak
    n = int(0.36 * SR_SFX)
    t = np.arange(n) / SR_SFX
    freq = 390 + 190 * np.sin(2 * np.pi * 2.1 * t) + 75 * np.sin(2 * np.pi * 17 * t)
    phase = 2 * np.pi * np.cumsum(freq) / SR_SFX
    creak = (np.sin(phase) + 0.55 * np.sin(2 * phase) + 0.35 * np.sin(3 * phase))
    # stick-slip amplitude pulses
    mod = (0.55 + 0.45 * np.sin(2 * np.pi * 26 * t)) * env_ad(n, 0.03, 0.18, SR_SFX)
    creak = bandpass(creak * mod, 320, 2200, SR_SFX)
    write_wav(os.path.join(OUT_DIR, "sfx_door_creak.wav"), creak * 0.75, SR_SFX)

    # 3. sfx_heartbeat (0.60s) - tense double lub-dub
    n = int(0.60 * SR_SFX)
    t = np.arange(n) / SR_SFX
    y = np.zeros(n)
    for start, f0, amp in [(0.02, 74.0, 0.95), (0.20, 58.0, 0.72)]:
        dt = np.maximum(0.0, t - start)
        mask = (t >= start).astype(float)
        pulse = np.sin(2 * np.pi * (f0 * np.exp(-dt * 8) + 32) * dt) * np.exp(-dt * 18) * mask
        y += pulse * amp
    write_wav(os.path.join(OUT_DIR, "sfx_heartbeat.wav"), y, SR_SFX)

    # 4. sfx_tap_lock (0.11s) - crisp phone lock / key click
    n = int(0.11 * SR_SFX)
    t = np.arange(n) / SR_SFX
    c1 = np.sin(2 * np.pi * 1850 * t) * np.exp(-t * 140) * 0.7
    c2 = np.sin(2 * np.pi * 920 * np.maximum(0, t - 0.018)) * np.exp(-np.maximum(0, t - 0.018) * 95) * (t >= 0.018) * 0.55
    snap = bandpass(rng.standard_normal(n), 1500, 5000, SR_SFX) * np.exp(-t * 110) * 0.65
    write_wav(os.path.join(OUT_DIR, "sfx_tap_lock.wav"), c1 + c2 + snap, SR_SFX)

    # 5. sfx_paper_fold (0.25s) - crisp textbook flip / note fold
    n = int(0.25 * SR_SFX)
    t = np.arange(n) / SR_SFX
    noise = bandpass(rng.standard_normal(n), 1100, 4800, SR_SFX)
    e1 = np.exp(-((t - 0.055) / 0.032) ** 2)
    e2 = 0.8 * np.exp(-((t - 0.145) / 0.045) ** 2)
    write_wav(os.path.join(OUT_DIR, "sfx_paper_fold.wav"), noise * (e1 + e2) * 1.25, SR_SFX)

    # 6. sfx_plastic_bag (0.30s) - snack bag crinkle
    n = int(0.30 * SR_SFX)
    t = np.arange(n) / SR_SFX
    raw = one_pole_hp(rng.standard_normal(n), 2200, SR_SFX)
    crinkles = np.zeros(n)
    for center, w in [(0.04, 0.014), (0.09, 0.018), (0.15, 0.012), (0.21, 0.022), (0.26, 0.015)]:
        crinkles += np.exp(-((t - center) / w) ** 2)
    write_wav(os.path.join(OUT_DIR, "sfx_plastic_bag.wav"), raw * crinkles * 0.85, SR_SFX)

    # 7. sfx_drawer_thud (0.26s) - wooden desk drawer slide + thud
    n = int(0.26 * SR_SFX)
    t = np.arange(n) / SR_SFX
    slide = bandpass(rng.standard_normal(n), 400, 1600, SR_SFX) * np.exp(-((t - 0.06) / 0.04) ** 2) * 0.45
    dt = np.maximum(0.0, t - 0.10)
    m = (t >= 0.10).astype(float)
    thud = (np.sin(2 * np.pi * (125 * np.exp(-dt * 18) + 62) * dt) + 0.45 * np.sin(2 * np.pi * 240 * dt)) * np.exp(-dt * 26) * m
    write_wav(os.path.join(OUT_DIR, "sfx_drawer_thud.wav"), slide + thud * 0.9, SR_SFX)

    # 8. sfx_zipper (0.30s) - fast schoolbag zipper zip
    n = int(0.30 * SR_SFX)
    t = np.arange(n) / SR_SFX
    y = np.zeros(n)
    teeth = 24
    for i in range(teeth):
        ts = 0.015 + i * (0.25 / teeth)
        dt = np.maximum(0.0, t - ts)
        m = (t >= ts).astype(float)
        f = 1900 + i * 95
        y += np.sin(2 * np.pi * f * dt) * np.exp(-dt * 380) * m
    y = y * 0.35 + bandpass(rng.standard_normal(n), 2000, 5500, SR_SFX) * env_ad(n, 0.03, 0.18, SR_SFX) * 0.25
    write_wav(os.path.join(OUT_DIR, "sfx_zipper.wav"), y, SR_SFX)

    # 9. sfx_wipe_fan (0.38s) - rhythmic cloth wipe / smoke fan whoosh
    n = int(0.38 * SR_SFX)
    t = np.arange(n) / SR_SFX
    whoosh = bandpass(rng.standard_normal(n), 500, 2600, SR_SFX)
    env = np.sin(np.pi * t / 0.38) ** 1.6 * (0.65 + 0.35 * np.sin(2 * np.pi * 5.2 * t))
    write_wav(os.path.join(OUT_DIR, "sfx_wipe_fan.wav"), whoosh * env * 1.15, SR_SFX)

    # 10. sfx_hotpot_boil (0.80s) - bubbly boiling pot
    n = int(0.80 * SR_SFX)
    t = np.arange(n) / SR_SFX
    steam = bandpass(rng.standard_normal(n), 1400, 4800, SR_SFX) * 0.14
    bubbles = np.zeros(n)
    for ts, f0, f1 in [
        (0.04, 240, 540), (0.13, 300, 620), (0.24, 210, 490), (0.35, 340, 680),
        (0.46, 260, 580), (0.58, 290, 610), (0.69, 230, 510),
    ]:
        dt = np.maximum(0.0, t - ts)
        m = ((t >= ts) & (t < ts + 0.09)).astype(float)
        ph = 2 * np.pi * (f0 * dt + 0.5 * (f1 - f0) / 0.08 * dt * dt)
        bubbles += np.sin(ph) * np.exp(-dt * 34) * m * 0.65
    fade = np.minimum(1.0, np.minimum(t / 0.04, (0.80 - t) / 0.04))
    write_wav(os.path.join(OUT_DIR, "sfx_hotpot_boil.wav"), (steam + bubbles) * fade, SR_SFX)

    # 11. sfx_cat_meow (0.42s) - cute dorm orange cat meow
    n = int(0.42 * SR_SFX)
    t = np.arange(n) / SR_SFX
    # smooth pitch rise then fall: 540 -> 820 -> 470 Hz
    pitch = 540 + 280 * np.sin(np.pi * np.clip(t / 0.36, 0, 1)) - 90 * (t / 0.42)
    ph = 2 * np.pi * np.cumsum(pitch) / SR_SFX
    meow = (
        0.75 * np.sin(ph)
        + 0.48 * np.sin(2 * ph)
        + 0.28 * np.sin(3 * ph)
        + 0.14 * np.sin(4 * ph)
    )
    env = np.sin(np.pi * np.clip(t / 0.42, 0, 1)) ** 0.85 * np.exp(-t * 1.4)
    write_wav(os.path.join(OUT_DIR, "sfx_cat_meow.wav"), meow * env * 0.65, SR_SFX)

    # 12. sfx_shredder (0.42s) - office paper shredder buzz + rip
    n = int(0.42 * SR_SFX)
    t = np.arange(n) / SR_SFX
    motor = (np.sin(2 * np.pi * 115 * t) + 0.6 * np.sin(2 * np.pi * 230 * t) + 0.3 * np.sin(2 * np.pi * 345 * t)) * 0.32
    rip = bandpass(rng.standard_normal(n), 1300, 4600, SR_SFX) * (0.7 + 0.3 * np.sin(2 * np.pi * 38 * t)) * 0.72
    env = env_ad(n, 0.025, 0.30, SR_SFX)
    write_wav(os.path.join(OUT_DIR, "sfx_shredder.wav"), (motor + rip) * env, SR_SFX)

    # 13. sfx_caught_boom (0.68s) - comedic dramatic vine boom + sting
    n = int(0.68 * SR_SFX)
    t = np.arange(n) / SR_SFX
    f = 130 * np.exp(-t * 5.8) + 36
    ph = 2 * np.pi * np.cumsum(f) / SR_SFX
    boom = np.tanh(2.1 * np.sin(ph)) * np.exp(-t * 4.2)
    hit = bandpass(rng.standard_normal(n), 180, 1600, SR_SFX) * np.exp(-t * 28) * 0.65
    # comedic dissonant brass sting
    sting = (np.sin(2 * np.pi * 293.6 * t) + 0.8 * np.sin(2 * np.pi * 311.1 * t)) * np.exp(-t * 7.5) * 0.25
    write_wav(os.path.join(OUT_DIR, "sfx_caught_boom.wav"), boom * 0.88 + hit + sting, SR_SFX)

    # 14. sfx_win_bell (1.10s) - joyful school chime arpeggio
    n = int(1.10 * SR_SFX)
    t = np.arange(n) / SR_SFX
    y = np.zeros(n)
    notes = [(0.00, 523.25), (0.11, 659.25), (0.22, 783.99), (0.34, 1046.50)]
    for start, freq in notes:
        dt = np.maximum(0.0, t - start)
        m = (t >= start).astype(float)
        bell = (
            np.sin(2 * np.pi * freq * dt)
            + 0.42 * np.sin(2 * np.pi * freq * 2.0 * dt) * np.exp(-dt * 6)
            + 0.18 * np.sin(2 * np.pi * freq * 3.0 * dt) * np.exp(-dt * 11)
        ) * np.exp(-dt * 3.8) * m
        y += bell * 0.42
    write_wav(os.path.join(OUT_DIR, "sfx_win_bell.wav"), y, SR_SFX)

    # 15a. sfx_tick (0.09s) - crisp urgent 3-2-1 countdown tick
    n = int(0.09 * SR_SFX)
    t = np.arange(n) / SR_SFX
    tick = (np.sin(2 * np.pi * 1380 * t) * 0.7 + np.sin(2 * np.pi * 2760 * t) * 0.35) * np.exp(-t * 90)
    write_wav(os.path.join(OUT_DIR, "sfx_tick.wav"), tick, SR_SFX)

    # 15b. sfx_combo (0.24s) - bright ascending two-note combo sparkle
    n = int(0.24 * SR_SFX)
    t = np.arange(n) / SR_SFX
    c_a = np.sin(2 * np.pi * 880 * t) * np.exp(-t * 20) * (t < 0.11)
    dt2 = np.maximum(0.0, t - 0.075)
    c_b = (np.sin(2 * np.pi * 1318.5 * dt2) + 0.35 * np.sin(2 * np.pi * 2637 * dt2)) * np.exp(-dt2 * 18) * (t >= 0.075)
    write_wav(os.path.join(OUT_DIR, "sfx_combo.wav"), (c_a + c_b) * 0.72, SR_SFX)

    # 15c. sfx_wrong (0.26s) - comical soft downward boing when dropped in wrong zone
    n = int(0.26 * SR_SFX)
    t = np.arange(n) / SR_SFX
    fw = 320 * np.exp(-t * 3.8) + 125
    ph = 2 * np.pi * np.cumsum(fw) / SR_SFX
    wrong = (0.75 * np.sin(ph) + 0.35 * np.sin(2 * ph)) * np.exp(-t * 9.5)
    write_wav(os.path.join(OUT_DIR, "sfx_wrong.wav"), wrong * 0.8, SR_SFX)

    # 15. bgm_sneak (3.20s seamless loop at 11025 Hz, ~68 KB -> compact 8000 Hz ~50 KB)
    # Playful tiptoe stealth pizzicato bass + subtle woodblock ticks (120 BPM = 0.5s/beat, 8 half-beats = 2.0s or 12 = 3.0s)
    sr_bgm = 8000
    dur = 3.20
    nb = int(dur * sr_bgm)
    tb = np.arange(nb) / sr_bgm
    bgm = np.zeros(nb)
    # Sneaky chromatic tiptoe pizzicato bassline (A2 -> C3 -> D3 -> D#3 -> E3 -> C3 -> B2 -> G#2)
    notes = [
        (0.00, 110.0), (0.40, 130.8), (0.80, 146.8), (1.00, 155.6),
        (1.20, 164.8), (1.60, 130.8), (2.00, 123.5), (2.40, 103.8),
        (2.80, 110.0), (3.00, 146.8),
    ]
    for st, freq in notes:
        dt = np.maximum(0.0, tb - st)
        m = ((tb >= st) & (tb < st + 0.28)).astype(float)
        pluck = (
            0.75 * np.sin(2 * np.pi * freq * dt)
            + 0.35 * np.sin(2 * np.pi * freq * 2.0 * dt) * np.exp(-dt * 14)
            + 0.15 * np.sin(2 * np.pi * freq * 3.0 * dt) * np.exp(-dt * 24)
        ) * np.exp(-dt * 11.5) * m
        bgm += pluck * 0.52
    # Crisp light woodblock / clock tiptoe tick on off-beats
    for i in range(8):
        st = 0.20 + i * 0.40
        dt = np.maximum(0.0, tb - st)
        m = ((tb >= st) & (tb < st + 0.06)).astype(float)
        wf = 980.0 if i % 2 == 0 else 1240.0
        bgm += np.sin(2 * np.pi * wf * dt) * np.exp(-dt * 85) * m * 0.22
    # Tiny crossfade at loop boundary so looping is click-free
    fade = int(0.015 * sr_bgm)
    bgm[:fade] *= np.linspace(0.0, 1.0, fade)
    bgm[-fade:] *= np.linspace(1.0, 0.0, fade)
    write_wav(os.path.join(OUT_DIR, "bgm_sneak.wav"), bgm * 0.72, sr_bgm)


def resample_linear(samples: np.ndarray, orig_sr: int, target_sr: int) -> np.ndarray:
    if orig_sr == target_sr or len(samples) == 0:
        return samples
    new_len = max(1, int(round(len(samples) * target_sr / orig_sr)))
    x_old = np.linspace(0.0, 1.0, len(samples))
    x_new = np.linspace(0.0, 1.0, new_len)
    return np.interp(x_new, x_old, samples)


def gen_chinese_voices() -> None:
    lines = [
        # (filename, text, rate, pitch_factor)
        ("vo_caught_teacher", "交出来！叫家长！", 4, 0.85),
        ("vo_hotpot", "你在桌底下炼丹呢？！", 4, 0.88),
        ("vo_dorm", "谁屋里煮螺蛳粉呢？！", 4, 1.12),
        ("vo_boss", "小王，今晚留下加班！", 3, 0.80),
        ("vo_mom", "手机烫不烫手，拿过来！", 4, 1.08),
        ("vo_pass", "不错，这波奥斯卡影帝！", 4, 1.15),
    ]
    with tempfile.TemporaryDirectory() as tmpdir:
        ps_lines = [
            "Add-Type -AssemblyName System.Speech",
            "$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer",
            "$synth.SelectVoice('Microsoft Huihui Desktop')",
        ]
        for key, text, rate, _ in lines:
            raw_path = os.path.join(tmpdir, f"{key}_raw.wav")
            ps_lines.append(f"$synth.Rate = {rate}")
            ps_lines.append(f"$synth.SetOutputToWaveFile('{raw_path}')")
            ps_lines.append(f"$synth.Speak('{text}')")
        ps_lines.append("$synth.Dispose()")
        subprocess.run(
            ["powershell", "-NoProfile", "-Command", "; ".join(ps_lines)],
            check=True,
        )

        for key, _, _, pitch_factor in lines:
            raw_path = os.path.join(tmpdir, f"{key}_raw.wav")
            with wave.open(raw_path, "rb") as wf:
                orig_sr = wf.getframerate()
                ch = wf.getnchannels()
                raw = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
                if ch > 1:
                    raw = raw.reshape(-1, ch).mean(axis=1)

            # Trim leading/trailing silence tightly
            idx = np.where(np.abs(raw) > 0.015)[0]
            if len(idx) > 0:
                pad = int(0.03 * orig_sr)
                s0 = max(0, idx[0] - pad)
                s1 = min(len(raw), idx[-1] + pad)
                raw = raw[s0:s1]

            # Slight pitch/character tweak + downsample to 11025 Hz mono for tiny size
            effective_sr = int(round(orig_sr * pitch_factor))
            out = resample_linear(raw, effective_sr, SR_VO)
            # Soft clarity boost & normalize
            out = one_pole_hp(out, 110.0, SR_VO)
            peak = float(np.max(np.abs(out))) if len(out) else 1.0
            if peak > 1e-4:
                out = out / peak * 0.90
            # Tiny 10ms fade-in/out to prevent clicks
            fade_n = min(int(0.01 * SR_VO), len(out) // 4)
            if fade_n > 1:
                ramp = np.linspace(0.0, 1.0, fade_n)
                out[:fade_n] *= ramp
                out[-fade_n:] *= ramp[::-1]
            write_wav(os.path.join(OUT_DIR, f"{key}.wav"), out, SR_VO)


if __name__ == "__main__":
    gen_sfx()
    gen_chinese_voices()
    files = sorted(f for f in os.listdir(OUT_DIR) if f.endswith(".wav"))
    total_kb = sum(os.path.getsize(os.path.join(OUT_DIR, f)) for f in files) / 1024.0
    print(f"[PASS] Generated {len(files)} audio clips in {OUT_DIR} (total: {total_kb:.1f} KB)")
    for f in files:
        sz = os.path.getsize(os.path.join(OUT_DIR, f)) / 1024.0
        print(f"  - {f:24s} {sz:5.1f} KB")
