// Web Audio sounds: honk, engine drone, ladder/snake effects, mute button.

let audioCtx = null;
function getAudio() {
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
}

// Two detuned sawtooth tones through a low-pass filter sound like a car horn: honk-honk!
function honk() {
    const ctx = getAudio();
    ctx.resume();
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1800;
    filter.connect(ctx.destination);
    [[0, 0.22], [0.32, 0.55]].forEach(([start, dur]) => {
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, now + start);
        gain.gain.linearRampToValueAtTime(0.25, now + start + 0.02);
        gain.gain.setValueAtTime(0.25, now + start + dur - 0.05);
        gain.gain.linearRampToValueAtTime(0, now + start + dur);
        gain.connect(filter);
        [370, 466].forEach((freq) => {
            const osc = ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.value = freq;
            osc.connect(gain);
            osc.start(now + start);
            osc.stop(now + start + dur + 0.02);
        });
    });
}

/* ---------- Driving sounds ---------- */

// A synthesized engine: two detuned low oscillators, throbbed by a fast LFO (the cylinders)
// and muffled by a low-pass filter. It is silent when parked and fades in while driving.
let engine = null;
let engineMode = 'off';
let revUntil = 0;

function ensureEngine() {
    if (engine) return engine;
    const ctx = getAudio();
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(ctx.destination);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    filter.Q.value = 3;
    filter.connect(out);
    const throb = ctx.createGain();
    throb.gain.value = 0.6;
    throb.connect(filter);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 22;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.4;
    lfo.connect(lfoDepth).connect(throb.gain);
    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = 55;
    o1.connect(throb);
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    o2.frequency.value = 28;
    const g2 = ctx.createGain();
    g2.gain.value = 0.45;
    o2.connect(g2).connect(throb);
    [lfo, o1, o2].forEach((o) => o.start());
    engine = { out, filter, lfo, o1, o2 };
    return engine;
}

function updateEngineSound(driving, now) {
    const mode = state.muted || document.hidden ? 'off' : now < revUntil ? 'rev' : driving ? 'drive' : 'off';
    if (mode === engineMode) return;
    engineMode = mode;
    if (mode === 'off' && !engine) return;
    const e = ensureEngine();
    const t = audioCtx.currentTime;
    const [gain, freq, cutoff] = { off: [0, 50, 400], drive: [0.1, 85, 900], rev: [0.13, 150, 1600] }[mode];
    e.out.gain.setTargetAtTime(gain, t, mode === 'off' ? 0.18 : 0.05);
    e.o1.frequency.setTargetAtTime(freq, t, mode === 'rev' ? 0.2 : 0.12);
    e.o2.frequency.setTargetAtTime(freq / 2 + 1.5, t, 0.12);
    e.lfo.frequency.setTargetAtTime(freq / 3.5, t, 0.12);
    e.filter.frequency.setTargetAtTime(cutoff, t, 0.12);
}

function noiseBuffer(ctx, seconds) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
}

// One-shot effects: ladder "zip" + engine rev, snake hiss, and a falling slide-whistle.
function soundCue(kind, ms = 600) {
    if (state.muted) return;
    const ctx = getAudio();
    ctx.resume();
    const t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.connect(ctx.destination);

    if (kind === 'climb') {
        revUntil = performance.now() + 700;
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(260, t);
        o.frequency.exponentialRampToValueAtTime(900, t + 0.6);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.06, t + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
        o.connect(gain);
        o.start(t);
        o.stop(t + 0.7);
    } else if (kind === 'hiss') {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer(ctx, 0.6);
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 4500;
        band.Q.value = 1.5;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.12, t + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
        src.connect(band).connect(gain);
        src.start(t);
    } else if (kind === 'slide') {
        const secs = ms / 1000;
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(1100, t);
        o.frequency.exponentialRampToValueAtTime(170, t + secs);
        const vib = ctx.createOscillator();
        vib.frequency.value = 7;
        const vibDepth = ctx.createGain();
        vibDepth.gain.value = 18;
        vib.connect(vibDepth).connect(o.frequency);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.06, t + 0.05);
        gain.gain.setValueAtTime(0.06, t + secs - 0.1);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + secs + 0.05);
        o.connect(gain);
        [o, vib].forEach((x) => { x.start(t); x.stop(t + secs + 0.1); });
    }
}

function renderSoundBtn() {
    els.soundBtn.textContent = state.muted ? '🔇' : '🔊';
    els.soundBtn.title = state.muted ? 'Car sounds off (task alerts still honk)' : 'Car sounds on';
}
