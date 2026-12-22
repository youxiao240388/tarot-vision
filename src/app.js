/* =====================================================================
   TAROT VISION V6.0 · AURUM
   单文件、零运行时框架依赖：Three.js 仅作本地内嵌渲染库。
   核心交互用鼠标/触控即可完成；摄像头手势是可选增强。
   ===================================================================== */

const $ = (id) => document.getElementById(id);
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* =====================================================================
   V7 · AURELIA — 四境场景 / 四款牌面装帧 / 本地曲库的设置基座
   ===================================================================== */
const SCENE_THEMES = {
    temple: {
        name: '星夜神殿', tagline: '紫夜 · 鎏金', glyph: '✦',
        back: { bg0: '#2a184c', bg1: '#141029', bg2: '#06050d', gold: '#e0bc67', pale: '#ffe6a6', silver: '#bcc9f2',
                hub0: '#382561', hub1: '#19112d', hub2: '#090713', moon: '#ffe08c', dark: '#18112c', text: '#e9ca7d', warm: 'rgba(255,211,110,.65)' }
    },
    moonforest: {
        name: '月光森林', tagline: '墨绿 · 月银', glyph: '☾',
        back: { bg0: '#17453d', bg1: '#0a2425', bg2: '#020a0a', gold: '#a9e8cd', pale: '#e6fff4', silver: '#94d4e6',
                hub0: '#1b5349', hub1: '#0c2d2d', hub2: '#041417', moon: '#e7ffcf', dark: '#0b2224', text: '#b9ebd7', warm: 'rgba(158,244,213,.58)' }
    },
    amber: {
        name: '琥珀黄昏', tagline: '暖橙 · 玫瑰金', glyph: '✧',
        back: { bg0: '#55222d', bg1: '#28111c', bg2: '#0d0509', gold: '#f2c587', pale: '#fff0d2', silver: '#f3a681',
                hub0: '#6a2d3d', hub1: '#321522', hub2: '#140812', moon: '#ffe0a1', dark: '#2b111e', text: '#f4cc95', warm: 'rgba(255,180,119,.62)' }
    },
    abyss: {
        name: '深海圣所', tagline: '靛蓝 · 珠光', glyph: '◈',
        back: { bg0: '#124363', bg1: '#092337', bg2: '#020a14', gold: '#a4e5f1', pale: '#e9fbff', silver: '#a8b8ff',
                hub0: '#165578', hub1: '#0a304b', hub2: '#03111f', moon: '#d6f8ff', dark: '#092238', text: '#b7eaf5', warm: 'rgba(166,229,255,.58)' }
    }
};

const CARD_STYLE_DEFS = {
    aurum: {
        label: '星夜鎏金', hint: '午夜蓝丝绒 · 暖金描边',
        filter: 'saturate(1.04) contrast(1.04) brightness(1.02)',
        frame: '#e2b965', bright: '#ffe9a8', deep: '#181027', glow: 'rgba(255,210,112,.34)',
        stock: ['#261a43', '#15102b', '#0a0715'], accent: ['#f9dc91', '#c99b4e', '#fff0bd'], ink: '#f6dfa1', motif: 'stars'
    },
    vellum: {
        label: '羊皮古籍', hint: '暖褐羊皮纸 · 古铜墨线',
        filter: 'sepia(.63) saturate(.78) brightness(1.04) contrast(1.03)',
        frame: '#c7a66b', bright: '#fff0c9', deep: '#51381f', glow: 'rgba(224,181,111,.28)',
        stock: ['#ead8aa', '#d7bc88', '#b59663'], accent: ['#76512d', '#a67c45', '#f6dfaa'], ink: '#4f321c', motif: 'fibers'
    },
    lunar: {
        label: '月银水晶', hint: '冷蓝月辉 · 珠光银边',
        filter: 'sepia(.58) hue-rotate(155deg) saturate(1.12) brightness(1.04) contrast(1.09)',
        frame: '#b9e4f3', bright: '#f0fbff', deep: '#0a2135', glow: 'rgba(144,222,255,.34)',
        stock: ['#143955', '#0b233a', '#061322'], accent: ['#dff7ff', '#86cbe2', '#b8c4ff'], ink: '#cdefff', motif: 'crystals'
    },
    crimson: {
        label: '绯红秘仪', hint: '酒红丝绒 · 玫瑰金边',
        filter: 'sepia(.42) hue-rotate(-27deg) saturate(1.68) contrast(1.07) brightness(1.0)',
        frame: '#efa67e', bright: '#ffe0c0', deep: '#2b0916', glow: 'rgba(244,135,104,.34)',
        stock: ['#4b1429', '#2b0b1a', '#14050d'], accent: ['#ffd0a3', '#d88373', '#ffe8c4'], ink: '#f7c9a7', motif: 'petals'
    }
};

function readVisualSetting(key, fallback, valid) {
    try {
        const value = localStorage.getItem(key);
        return valid.includes(value) ? value : fallback;
    } catch (_) { return fallback; }
}
function writeVisualSetting(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (_) { return false; }
}
let currentScene = readVisualSetting('tarotVision.scene', 'temple', Object.keys(SCENE_THEMES));
let currentCardStyle = readVisualSetting('tarotVision.cardStyle', 'aurum', Object.keys(CARD_STYLE_DEFS));
let lowPowerMode = readVisualSetting('tarotVision.lowPower', '0', ['0', '1']) === '1';
let reducedMotion = readVisualSetting('tarotVision.reducedMotion', '0', ['0', '1']) === '1';

/* =====================================================================
   一、声景引擎 · 全部由 Web Audio 实时合成
   - 生成式氛围乐：D 调式持续垫音 + 竖琴/里拉拨弦 + 玻璃星铃
   - 交互音效：羊皮纸、木质落牌、手拨竖琴、颂钵、风铃、净化篝火
   没有任何 mp3/wav 采样，也不需要向第三方请求音频。
   ===================================================================== */
const AudioEngine = {
    ctx: null, master: null, sfxBus: null, bgmBus: null, reverb: null, reverbGain: null,
    analyser: null, noiseBuffer: null,
    sfxLevel: 0.8, bgmLevel: 0.4,
    bgmMode: 'temple', bgmTimer: null, pad: null, nextBgmTime: 0, phraseIndex: 0,

    init() {
        if (this.ctx) {
            if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
            return this.ctx;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        const ctx = this.ctx = new AC({ latencyHint: 'interactive' });

        this.master = ctx.createGain();
        this.master.gain.value = 0.84;
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 18;
        compressor.ratio.value = 3.5;
        compressor.attack.value = 0.006;
        compressor.release.value = 0.24;
        this.master.connect(compressor);
        compressor.connect(ctx.destination);

        this.sfxBus = ctx.createGain();
        this.sfxBus.gain.value = this.sfxLevel;
        this.bgmBus = ctx.createGain();
        this.bgmBus.gain.value = this.bgmLevel;
        this.sfxBus.connect(this.master);
        this.analyser = ctx.createAnalyser();
        this.analyser.fftSize = 64;
        this.analyser.smoothingTimeConstant = 0.78;
        this.bgmBus.connect(this.analyser);
        this.analyser.connect(this.master);

        // 算法生成的音乐厅脉冲响应：让干涩的振荡器带上空间感。
        this.reverb = ctx.createConvolver();
        this.reverb.buffer = this._makeImpulse(3.4, 2.35);
        this.reverbGain = ctx.createGain();
        this.reverbGain.gain.value = 0.62;
        this.reverb.connect(this.reverbGain);
        this.reverbGain.connect(this.master);

        const noiseLen = Math.floor(ctx.sampleRate * 2);
        this.noiseBuffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
        const noise = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < noiseLen; i++) noise[i] = Math.random() * 2 - 1;

        // 本地曲库共用同一上下文、同一音量总线与频谱分析器，切换时不中断 AudioContext。
        if (!this.customAudio) {
            const audio = new Audio();
            audio.preload = 'metadata';
            audio.playsInline = true;
            this.customAudio = audio;
            this.customSource = ctx.createMediaElementSource(audio);
            this.customGain = ctx.createGain();
            this.customGain.gain.value = 0.86;
            this.customSource.connect(this.customGain);
            this.customGain.connect(this.bgmBus);
            audio.addEventListener('ended', () => window.TarotPlaylist && window.TarotPlaylist.onEnded());
            audio.addEventListener('play', () => window.TarotPlaylist && window.TarotPlaylist.onAudioState());
            audio.addEventListener('pause', () => window.TarotPlaylist && window.TarotPlaylist.onAudioState());
            audio.addEventListener('timeupdate', () => window.TarotPlaylist && window.TarotPlaylist.onTimeUpdate());
            audio.addEventListener('loadedmetadata', () => window.TarotPlaylist && window.TarotPlaylist.onTimeUpdate());
            audio.addEventListener('error', () => window.TarotPlaylist && window.TarotPlaylist.onAudioError());
        }
        return ctx;
    },

    _makeImpulse(duration, decay) {
        const rate = this.ctx.sampleRate;
        const length = Math.floor(rate * duration);
        const buf = this.ctx.createBuffer(2, length, rate);
        for (let ch = 0; ch < 2; ch++) {
            const data = buf.getChannelData(ch);
            let smooth = 0;
            for (let i = 0; i < length; i++) {
                const t = i / length;
                const white = Math.random() * 2 - 1;
                smooth = smooth * 0.84 + white * 0.16;
                data[i] = smooth * Math.pow(1 - t, decay) * (ch ? 0.94 : 1);
            }
        }
        return buf;
    },

    _route(node, bus, reverb, pan) {
        let out = node;
        if (pan && typeof this.ctx.createStereoPanner === 'function') {
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = clamp(pan, -1, 1);
            node.connect(panner);
            out = panner;
        }
        out.connect(bus);
        if (reverb > 0) {
            const send = this.ctx.createGain();
            send.gain.value = reverb;
            out.connect(send);
            send.connect(this.reverb);
        }
    },

    _tone(freq, type, start, dur, peak, { attack = 0.008, bus = this.bgmBus, reverb = 0.2, pan = 0, glideTo = null } = {}) {
        if (!this.ctx || bus === this.sfxBus && this.sfxLevel <= 0.001) return;
        const ctx = this.ctx;
        const vol = peak * (bus === this.sfxBus ? this.sfxLevel : 1);
        if (vol <= 0.00001) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(20, freq), start);
        if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), start + dur * 0.82);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(vol, start + Math.min(attack, dur * 0.45));
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        this._route(gain, bus, reverb, pan);
        osc.start(start);
        osc.stop(start + dur + 0.05);
        osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch (_) {} };
    },

    _noise(start, dur, peak, { type = 'bandpass', from = 1200, to = null, q = 0.9, attack = 0.006,
                                bus = this.sfxBus, reverb = 0.12, pan = 0 } = {}) {
        if (!this.ctx || bus === this.sfxBus && this.sfxLevel <= 0.001) return;
        const ctx = this.ctx;
        const vol = peak * (bus === this.sfxBus ? this.sfxLevel : 1);
        if (vol <= 0.00001) return;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.Q.value = q;
        filter.frequency.setValueAtTime(Math.max(40, from), start);
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, to || from), start + dur);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(vol, start + Math.min(attack, dur * 0.5));
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        src.connect(filter);
        filter.connect(gain);
        this._route(gain, bus, reverb, pan);
        const offset = Math.random() * Math.max(0, this.noiseBuffer.duration - dur - 0.03);
        src.start(start, offset, dur + 0.03);
        src.onended = () => { try { src.disconnect(); filter.disconnect(); gain.disconnect(); } catch (_) {} };
    },

    // 里拉/竖琴式拨弦：基音用三角波，叠入衰减更快的二、三次正弦泛音。
    _pluck(freq, start, { peak = 0.08, dur = 2.6, pan = 0, reverb = 0.55, bus = this.bgmBus } = {}) {
        this._tone(freq, 'triangle', start, dur, peak, { attack: 0.007, bus, reverb, pan });
        this._tone(freq * 2.003, 'sine', start, dur * 0.62, peak * 0.26, { attack: 0.005, bus, reverb: reverb * 0.9, pan });
        this._tone(freq * 3.01, 'sine', start, dur * 0.38, peak * 0.09, { attack: 0.004, bus, reverb, pan });
    },

    // 玻璃星铃/远钟：非整数泛音的加法合成。
    _bell(freq, start, { peak = 0.05, dur = 3.2, pan = 0, reverb = 0.62, bus = this.sfxBus } = {}) {
        const partials = [[1, 1], [2.01, 0.38], [2.71, 0.2], [4.08, 0.11], [5.43, 0.06]];
        partials.forEach(([ratio, weight], i) => {
            this._tone(freq * ratio, 'sine', start, dur * (1 - i * 0.12), peak * weight,
                { attack: 0.004, bus, reverb, pan: pan + (i % 2 ? 0.05 : -0.04) });
        });
    },

    _bowl(freq, start, { dur = 5.2, peak = 0.09, pan = 0, reverb = 0.66, bus = this.sfxBus } = {}) {
        this._tone(freq, 'sine', start, dur, peak, { attack: 0.025, bus, reverb, pan });
        this._tone(freq * 1.003, 'sine', start, dur * 0.96, peak * 0.55, { attack: 0.03, bus, reverb, pan: pan * -1 });
        this._bell(freq, start, { peak: peak * 0.34, dur: dur * 0.82, pan, reverb, bus });
    },

    /* ---------- 交互音效 ---------- */
    playChime() {
        const ctx = this.init();
        if (!ctx) return;
        const t = ctx.currentTime + 0.025;
        [74, 81, 86, 88].forEach((m, i) => {
            this._pluck(midiHz(m), t + i * 0.085, {
                peak: 0.085 - i * 0.009, dur: 2.5, pan: (i - 1.5) * 0.18, reverb: 0.56, bus: this.sfxBus
            });
        });
        this._bell(midiHz(86), t + 0.22, { peak: 0.026, dur: 3.2, pan: 0.15, reverb: 0.64, bus: this.sfxBus });
    },

    playWhisper() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime;
        this._noise(t, 0.13, 0.024, { from: 1900, to: 2900, q: 0.75, attack: 0.022, reverb: 0.08 });
        if (Math.random() < 0.32) {
            const note = [88, 91, 93][Math.floor(Math.random() * 3)];
            this._bell(midiHz(note), t + 0.01, { peak: 0.008, dur: 1.55, pan: Math.random() * 0.8 - 0.4, reverb: 0.6, bus: this.sfxBus });
        }
    },

    // 单击翻开：纸页掠过 + 轻木质回弹 + 三颗竖琴泛音。
    playFlip() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime + 0.008;
        this._noise(t, 0.18, 0.075, { from: 950, to: 2800, q: 0.78, attack: 0.018, reverb: 0.15 });
        this._noise(t + 0.018, 0.07, 0.048, { type: 'highpass', from: 2600, to: 3600, q: 0.55, attack: 0.003, reverb: 0.08 });
        this._tone(175, 'sine', t + 0.012, 0.095, 0.057, { attack: 0.004, glideTo: 82, bus: this.sfxBus, reverb: 0.08 });
        [74, 81, 86].forEach((m, i) => this._pluck(midiHz(m), t + 0.035 + i * 0.056, {
            peak: [0.072, 0.052, 0.037][i], dur: 1.55, pan: [0.12, -0.08, 0.2][i], reverb: 0.48, bus: this.sfxBus
        }));
    },

    // 双击/握拳落定：牌落在丝绒桌上的闷响，接一组温暖的 D 小调和弦。
    playCommit() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime + 0.008;
        this._noise(t, 0.15, 0.045, { from: 1350, to: 480, q: 0.9, attack: 0.006, reverb: 0.18 });
        this._tone(132, 'sine', t, 0.3, 0.085, { attack: 0.004, glideTo: 80, bus: this.sfxBus, reverb: 0.18 });
        [50, 62, 69, 74].forEach((m, i) => this._pluck(midiHz(m), t + 0.018 + i * 0.034, {
            peak: [0.055, 0.06, 0.047, 0.035][i], dur: 2.1 - i * 0.15, pan: [-0.12, 0.1, -0.06, 0.16][i], reverb: 0.55, bus: this.sfxBus
        }));
        this._bell(midiHz(81), t + 0.22, { peak: 0.018, dur: 3.1, pan: -0.18, reverb: 0.62, bus: this.sfxBus });
    },

    // 三牌聚焦：一声颂钵铺底，里拉琴上行琶音像光依次点亮三张牌。
    playFocus() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime + 0.018;
        this._bowl(midiHz(62), t, { dur: 4.8, peak: 0.064, reverb: 0.62, bus: this.sfxBus });
        [62, 69, 74, 77, 81, 86].forEach((m, i) => this._pluck(midiHz(m), t + i * 0.085, {
            peak: 0.059 - i * 0.005, dur: 2.7 - i * 0.14, pan: (i - 2.5) * 0.17, reverb: 0.58, bus: this.sfxBus
        }));
        this._bell(midiHz(86), t + 0.46, { peak: 0.023, dur: 3.4, pan: 0.22, reverb: 0.65, bus: this.sfxBus });
    },

    playFocusClose() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime + 0.01;
        [81, 76, 74, 69].forEach((m, i) => this._pluck(midiHz(m), t + i * 0.062, {
            peak: 0.041 - i * 0.004, dur: 1.55, pan: [0.2, 0.08, -0.06, -0.18][i], reverb: 0.48, bus: this.sfxBus
        }));
        this._noise(t, 0.34, 0.031, { from: 2300, to: 650, q: 0.75, attack: 0.025, reverb: 0.2 });
    },

    // 净化/重新洗牌：暖风声、颂钵低鸣、松香爆裂，最后留一道上升的微光。
    playBurn() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime + 0.018;
        this._tone(midiHz(38), 'sine', t, 4.5, 0.064, { attack: 0.32, reverb: 0.3, bus: this.sfxBus });
        this._tone(midiHz(50), 'sine', t + 0.16, 4.1, 0.036, { attack: 0.46, reverb: 0.36, bus: this.sfxBus });
        this._bowl(midiHz(62), t + 0.08, { dur: 5.1, peak: 0.055, reverb: 0.6, bus: this.sfxBus });
        this._noise(t, 3.85, 0.085, { from: 410, to: 560, q: 0.58, attack: 0.23, reverb: 0.28, pan: -0.08 });
        this._noise(t + 0.12, 3.42, 0.036, { from: 2250, to: 860, q: 0.65, attack: 0.28, reverb: 0.34, pan: 0.12 });
        for (let i = 0; i < 26; i++) {
            const at = t + 0.12 + Math.pow(Math.random(), 1.08) * 3.35;
            const len = 0.018 + Math.random() * 0.062;
            const gain = 0.016 + Math.random() * 0.032;
            this._noise(at, len, gain, { from: 820 + Math.random() * 3000, to: 600 + Math.random() * 2100,
                q: 1.15, attack: 0.003, reverb: 0.12, pan: Math.random() * 0.52 - 0.26 });
        }
        [74, 81, 86, 88].forEach((m, i) => this._bell(midiHz(m), t + 2.7 + i * 0.13, {
            peak: 0.013, dur: 3.5, pan: (i - 1.5) * 0.22, reverb: 0.68, bus: this.sfxBus
        }));
    },

    playRebirth() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime + 0.02;
        this._noise(t, 1.35, 0.04, { from: 620, to: 2900, q: 0.68, attack: 0.38, reverb: 0.35, pan: 0.08 });
        [62, 69, 74, 78, 81, 86].forEach((m, i) => this._pluck(midiHz(m), t + 0.06 + i * 0.084, {
            peak: 0.052 - i * 0.0035, dur: 2.7, pan: (i - 2.5) * 0.14, reverb: 0.6, bus: this.sfxBus
        }));
        this._bowl(midiHz(62), t + 0.42, { dur: 4.6, peak: 0.046, reverb: 0.62, bus: this.sfxBus });
    },

    /* ---------- 生成式氛围乐 ---------- */
    BGM_CONFIGS: {
        temple: {
            label: '星夜神殿 · 竖琴与星铃', interval: 3.55, spacing: 0.165, peak: 0.068, pad: [73.42, 110, 146.83, 174.61], cutoff: 560, padLevel: 0.085,
            phrases: [
                [62, 69, 74, 76, 74, 69], [62, 65, 69, 74, 72, 69], [57, 62, 69, 74, 69, 65],
                [62, 69, 74, 77, 76, 74], [64, 67, 71, 76, 74, 71], [62, 69, 76, 74, 69, 67, 62]
            ],
            bells: [86, 81, 84, 79]
        },
        moon: {
            label: '月影回廊 · 空灵长音', interval: 4.7, spacing: 0.29, peak: 0.058, pad: [73.42, 110, 164.81, 220], cutoff: 455, padLevel: 0.076,
            phrases: [[74, 81, 77, 74], [69, 76, 81, 86], [74, 76, 74, 69], [67, 74, 79, 81, 77], [69, 76, 77, 81]],
            bells: [88, 86, 84, 91]
        },
        dawn: {
            label: '晨曦圣所 · 清亮拨弦', interval: 2.55, spacing: 0.128, peak: 0.06, pad: [110, 146.83, 220, 246.94], cutoff: 740, padLevel: 0.068,
            phrases: [
                [62, 66, 69, 74, 78, 81], [62, 69, 74, 76, 78, 74], [66, 73, 78, 81, 78, 73],
                [74, 78, 81, 83, 81, 78], [62, 69, 74, 78, 81, 86]
            ],
            bells: [86, 90, 88, 93]
        },
        silence: { label: '静夜 · 仅保留交互音效' }
    },

    _makePad(cfg) {
        const ctx = this.ctx;
        const out = ctx.createGain();
        out.gain.value = 0.0001;
        out.connect(this.bgmBus);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = cfg.cutoff;
        filter.Q.value = 0.55;
        filter.connect(out);
        const voices = [];
        cfg.pad.forEach((f, i) => {
            [-1, 1].forEach((side, si) => {
                const osc = ctx.createOscillator();
                osc.type = i === 0 ? 'sine' : (i === 1 ? 'triangle' : 'sine');
                osc.frequency.value = f;
                osc.detune.value = side * (4 + i * 0.7);
                const gain = ctx.createGain();
                const base = cfg.padLevel * (i === 0 ? 0.72 : i === cfg.pad.length - 1 ? 0.42 : 0.58);
                gain.gain.value = base;
                const lfo = ctx.createOscillator();
                lfo.frequency.value = 0.052 + i * 0.018 + si * 0.007;
                const lfoGain = ctx.createGain();
                lfoGain.gain.value = base * 0.32;
                lfo.connect(lfoGain);
                lfoGain.connect(gain.gain);
                osc.connect(gain);
                gain.connect(filter);
                osc.start();
                lfo.start();
                voices.push(osc, lfo);
            });
        });
        const t = ctx.currentTime;
        out.gain.setValueAtTime(0.0001, t);
        out.gain.exponentialRampToValueAtTime(0.72, t + 2.8);
        return { out, voices };
    },

    _stopPads() {
        if (!this.pad || !this.ctx) return;
        const p = this.pad;
        this.pad = null;
        const now = this.ctx.currentTime;
        try {
            p.out.gain.cancelScheduledValues(now);
            p.out.gain.setValueAtTime(Math.max(0.0001, p.out.gain.value), now);
            p.out.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);
        } catch (_) {}
        setTimeout(() => {
            p.voices.forEach(v => { try { v.stop(); } catch (_) {} });
            try { p.out.disconnect(); } catch (_) {}
        }, 1200);
    },

    startBgm(mode) {
        const ctx = this.init();
        if (!ctx) return;
        if (mode === 'library') return;
        const cfg = this.BGM_CONFIGS[mode] || this.BGM_CONFIGS.temple;
        if (this.bgmTimer && this.bgmMode === mode && mode !== 'silence') return;
        this.stopBgm();
        this.bgmMode = mode;
        if (mode === 'silence' || !cfg.phrases) return;
        this.pad = this._makePad(cfg);
        this.phraseIndex = 0;
        this.nextBgmTime = ctx.currentTime + 0.35;
        this._scheduleBgm();
        this.bgmTimer = setInterval(() => this._scheduleBgm(), 180);
    },

    stopBgm() {
        if (this.bgmTimer) { clearInterval(this.bgmTimer); this.bgmTimer = null; }
        this._stopPads();
    },

    _scheduleBgm() {
        if (!this.ctx || this.ctx.state !== 'running' || !this.bgmTimer) return;
        const now = this.ctx.currentTime;
        const cfg = this.BGM_CONFIGS[this.bgmMode];
        if (!cfg || !cfg.phrases) return;
        if (this.nextBgmTime < now - 0.25) this.nextBgmTime = now + 0.08;
        while (this.nextBgmTime < now + 0.86) {
            this._playBgmPhrase(cfg, this.nextBgmTime, this.phraseIndex++);
            this.nextBgmTime += cfg.interval * (0.9 + Math.random() * 0.2);
        }
    },

    _playBgmPhrase(cfg, t, index) {
        const seq = cfg.phrases[index % cfg.phrases.length];
        let offset = 0;
        seq.forEach((m, i) => {
            const accent = i === 0 ? 1 : (i === seq.length - 1 ? 0.78 : 0.83 + 0.12 * Math.sin(i * 1.7));
            this._pluck(midiHz(m), t + offset, {
                peak: cfg.peak * accent, dur: 3.05 - i * 0.1, pan: Math.sin(i * 1.8 + index) * 0.32,
                reverb: 0.56, bus: this.bgmBus
            });
            offset += cfg.spacing * (i > 0 && i % 3 === 0 ? 1.18 : 1);
        });
        if (index % 2 === 0) {
            const bellMidi = cfg.bells[Math.floor(index / 2) % cfg.bells.length];
            this._bell(midiHz(bellMidi), t + offset + 0.62, {
                peak: 0.017, dur: 4.5, pan: (index % 4 - 1.5) * 0.18, reverb: 0.78, bus: this.bgmBus
            });
        }
        if (index % 3 === 1) {
            this._noise(t + 0.4, 2.3, 0.013, { from: 1500, to: 700, q: 0.55, attack: 0.6, reverb: 0.45, pan: 0.15, bus: this.bgmBus });
        }
    },

    setVolumes(bgm, sfx) {
        this.bgmLevel = clamp(Number(bgm) || 0, 0, 1);
        this.sfxLevel = clamp(Number(sfx) || 0, 0, 1);
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        this.bgmBus.gain.setTargetAtTime(this.bgmLevel, now, 0.035);
        this.sfxBus.gain.setTargetAtTime(this.sfxLevel, now, 0.025);
    },

    pause() {
        if (this.bgmTimer) { clearInterval(this.bgmTimer); this.bgmTimer = null; }
        if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    },

    resume() {
        if (!this.ctx) return;
        this.ctx.resume().then(() => {
            const currentConfig = this.BGM_CONFIGS[this.bgmMode];
            if (this.bgmMode !== 'silence' && currentConfig && currentConfig.phrases && !this.bgmTimer) {
                this.nextBgmTime = this.ctx.currentTime + 0.25;
                this._scheduleBgm();
                this.bgmTimer = setInterval(() => this._scheduleBgm(), 180);
            }
        }).catch(() => {});
    }
};
window.AudioEngine = AudioEngine;

let spectrumData = null;
function updateAudioViz() {
    const analyser = AudioEngine.analyser;
    if (!analyser) return 0;
    if (!spectrumData || spectrumData.length !== analyser.frequencyBinCount) spectrumData = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(spectrumData);
    let sum = 0;
    const bars = document.querySelectorAll('.spec-bar');
    for (let i = 0; i < 12; i++) {
        const val = spectrumData[i + 2] || 0;
        sum += val;
        if (bars[i]) bars[i].style.height = Math.max(2, val / 255 * 18) + 'px';
    }
    return sum / 12;
}

window.updateVolumes = () => {
    const bgm = $('vol-bgm').value;
    const sfx = $('vol-sfx').value;
    $('bgm-val').innerText = Math.round(bgm * 100) + '%';
    $('sfx-val').innerText = Math.round(sfx * 100) + '%';
    AudioEngine.setVolumes(bgm, sfx);
    if (typeof isVisionStarted !== 'undefined' && isVisionStarted && AudioEngine.ctx) {
        $('vol-bgm').setAttribute('aria-valuetext', Math.round(bgm * 100) + '%');
        $('vol-sfx').setAttribute('aria-valuetext', Math.round(sfx * 100) + '%');
    }
};

window.changeBGM = (selectEl) => {
    const mode = selectEl.value;
    sessionPaused = false;
    writeVisualSetting('tarotVision.bgmMode', mode);
    AudioEngine.init();
    AudioEngine.setVolumes($('vol-bgm').value, $('vol-sfx').value);
    activateBgmMode(mode);
};

/* =====================================================================
   V7 · 本地音乐库（IndexedDB）— 文件不上传，和生成式声景共用总线
   ===================================================================== */
const AUDIO_DB_NAME = 'TarotVisionV7Audio';
const AUDIO_STORE = 'tracks';
const AUDIO_ACCEPT_RE = /\.(mp3|wav|ogg|oga|flac|m4a|aac|opus|webm)$/i;

function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const s = Math.floor(seconds);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function formatBytes(bytes) {
    if (!Number.isFinite(bytes)) return '';
    if (bytes <= 0) return '0 KB';
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
}
function probeAudioBlob(blob) {
    return new Promise(resolve => {
        let url = '';
        let done = false;
        let timer = null;
        const finish = (ok, duration) => {
            if (done) return;
            done = true; clearTimeout(timer);
            try { URL.revokeObjectURL(url); } catch (_) {}
            resolve({ ok, duration: Number.isFinite(duration) && duration > 0 ? duration : 0 });
        };
        try {
            url = URL.createObjectURL(blob);
            const probe = new Audio();
            probe.preload = 'metadata';
            probe.onloadedmetadata = () => finish(true, probe.duration);
            probe.onerror = () => finish(false, 0);
            timer = setTimeout(() => finish(false, 0), 6500);
            probe.src = url;
        } catch (_) { finish(false, 0); }
    });
}

/* ---------- V7.1 · ID3v2.3/2.4 元数据（标题、歌手、专辑、内嵌封面），纯本地读取 ---------- */
async function readAudioMetadata(file) {
    const fallback = (file.name || '未命名曲目').replace(/\.[^.]+$/, '') || '未命名曲目';
    const meta = { title: fallback, artist: '', album: '', cover: null };
    try {
        const isMp3 = /\.mp3$/i.test(file.name || '') || /mpeg|mp3/i.test(file.type || '');
        if (!isMp3) return meta;
        const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
        if (head.length < 10 || head[0] !== 0x49 || head[1] !== 0x44 || head[2] !== 0x33) return meta; // "ID3"
        const major = head[3];
        if (major !== 3 && major !== 4) return meta;
        const synchsafe = (a, b, c, d) => ((a & 0x7f) << 21) | ((b & 0x7f) << 14) | ((c & 0x7f) << 7) | (d & 0x7f);
        const tagSize = synchsafe(head[6], head[7], head[8], head[9]);
        const total = Math.min(tagSize + 10, 12 * 1024 * 1024);
        const bytes = new Uint8Array(await file.slice(10, total).arrayBuffer());
        const dec = (encoding, arr) => {
            try {
                if (encoding === 0) return new TextDecoder('iso-8859-1').decode(arr).replace(/\0+$/g, '').trim();
                if (encoding === 1) return new TextDecoder('utf-16').decode(arr).replace(/\0+$/g, '').trim();
                if (encoding === 2) return new TextDecoder('utf-16be').decode(arr).replace(/\0+$/g, '').trim();
                if (encoding === 3) return new TextDecoder('utf-8').decode(arr).replace(/\0+$/g, '').trim();
            } catch (_) {}
            return '';
        };
        let p = 0;
        while (p + 10 <= bytes.length) {
            const id = String.fromCharCode(bytes[p], bytes[p + 1], bytes[p + 2], bytes[p + 3]);
            if (!/^[A-Z0-9]{4}$/.test(id)) break;
            let size;
            if (major === 4) size = synchsafe(bytes[p + 4], bytes[p + 5], bytes[p + 6], bytes[p + 7]);
            else size = ((bytes[p + 4] << 24) | (bytes[p + 5] << 16) | (bytes[p + 6] << 8) | bytes[p + 7]) >>> 0;
            if (size <= 0 || p + 10 + size > bytes.length) break;
            const data = bytes.subarray(p + 10, p + 10 + size);
            if (id === 'TIT2' || id === 'TPE1' || id === 'TALB') {
                const value = dec(data[0], data.subarray(1));
                if (value) { if (id === 'TIT2') meta.title = value; else if (id === 'TPE1') meta.artist = value; else meta.album = value; }
            } else if (id === 'APIC' && data.length > 12) {
                try {
                    const encoding = data[0];
                    let q = 1;
                    while (q < data.length && data[q] !== 0) q++;
                    const mime = new TextDecoder('iso-8859-1').decode(data.subarray(1, q)).trim();
                    q++; // NUL after MIME
                    if (q < data.length) {
                        q++; // picture type
                        const wide = encoding === 1 || encoding === 2;
                        if (wide) {
                            while (q + 1 < data.length && !(data[q] === 0 && data[q + 1] === 0)) q += 2;
                            q += 2;
                        } else {
                            while (q < data.length && data[q] !== 0) q++;
                            q++;
                        }
                        const image = data.subarray(q);
                        if (image.length > 100) {
                            const coverType = /png/i.test(mime) ? 'image/png' : 'image/jpeg';
                            meta.cover = new Blob([image.slice()], { type: coverType });
                        }
                    }
                } catch (_) {}
            }
            p += 10 + size;
        }
    } catch (_) { /* metadata is optional */ }
    return meta;
}

const Playlist = {
    db: null, storageAvailable: false, ready: false, _restorePromise: null,
    tracks: [], currentId: null, playing: false, repeat: 'all', shuffle: false,
    objectUrl: '', _resumeAfterHidden: false, _resumeAfterHome: false, _confirmTimer: null, _uiBound: false,
    _coverObjectUrl: '', _coverTrackId: '', _restorePendingId: '', _restorePendingTime: 0, _lastStateSave: 0,

    async ensureReady() {
        if (this.ready) return;
        if (!this._restorePromise) this._restorePromise = this._restore();
        await this._restorePromise;
    },

    _openDb() {
        return new Promise((resolve, reject) => {
            let req;
            try { req = indexedDB.open(AUDIO_DB_NAME, 1); } catch (err) { reject(err); return; }
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(AUDIO_STORE)) db.createObjectStore(AUDIO_STORE, { keyPath: 'id' });
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error || new Error('IndexedDB unavailable'));
            req.onblocked = () => reject(new Error('IndexedDB blocked'));
        });
    },

    _txDone(mode, operation) {
        return new Promise((resolve, reject) => {
            if (!this.db) { reject(new Error('NO_DB')); return; }
            try {
                const tx = this.db.transaction(AUDIO_STORE, mode);
                const store = tx.objectStore(AUDIO_STORE);
                const req = operation(store);
                tx.oncomplete = () => resolve(req ? req.result : undefined);
                tx.onerror = () => reject(tx.error || new Error('IDB transaction failed'));
                tx.onabort = () => reject(tx.error || new Error('IDB transaction aborted'));
            } catch (err) { reject(err); }
        });
    },

    async _restore() {
        try {
            this.db = await this._openDb();
            const rows = await this._txDone('readonly', store => store.getAll());
            this.tracks = (rows || []).filter(t => t && t.blob instanceof Blob).sort((a, b) => a.addedAt - b.addedAt);
            this.storageAvailable = true;
        } catch (err) {
            this.db = null; this.storageAvailable = false;
            console.warn('本地曲库持久化不可用，仅保留本次会话：', err);
        }
        this.ready = true;
        if (!this.tracks.some(t => t.id === this.currentId)) this.currentId = this.tracks[0] ? this.tracks[0].id : null;
        try {
            const saved = JSON.parse(localStorage.getItem('tarotVision.playlistState') || 'null');
            if (saved && this.tracks.some(t => t.id === saved.currentId)) {
                this.currentId = saved.currentId;
                this.repeat = saved.repeat === 'one' ? 'one' : 'all';
                this.shuffle = !!saved.shuffle;
                this._restorePendingId = saved.currentId;
                this._restorePendingTime = clamp(Number(saved.currentTime) || 0, 0, Math.max(0, (Number(saved.duration) || 1e9) - 0.2));
            }
        } catch (_) {}
        this.render();
        this.updateStorageNote();
    },

    saveState(force = false) {
        if (!this.ready) return;
        const now = Date.now();
        if (!force && now - this._lastStateSave < 900) return;
        this._lastStateSave = now;
        try {
            const audio = AudioEngine.customAudio;
            if (!this.currentId) { localStorage.removeItem('tarotVision.playlistState'); return; }
            const tr = this.currentTrack();
            localStorage.setItem('tarotVision.playlistState', JSON.stringify({
                currentId: this.currentId, currentTime: audio ? (Number(audio.currentTime) || 0) : 0,
                duration: tr ? tr.duration || 0 : 0, repeat: this.repeat, shuffle: this.shuffle
            }));
        } catch (_) {}
    },

    bindUi() {
        if (this._uiBound) return;
        this._uiBound = true;
        const input = $('lib-files');
        if (input) input.addEventListener('change', async (e) => {
            await this.addFiles(e.target.files);
            try { e.target.value = ''; } catch (_) {}
        });
        const progress = $('lib-progress');
        if (progress) {
            progress.addEventListener('input', () => {
                const audio = AudioEngine.customAudio;
                if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
                audio.currentTime = (Number(progress.value) / 1000) * audio.duration;
                this.onTimeUpdate();
            });
        }
        const drop = $('lib-dropzone');
        if (drop) {
            ['dragenter', 'dragover'].forEach(type => drop.addEventListener(type, (e) => { e.preventDefault(); e.stopPropagation(); drop.classList.add('dragging'); }));
            ['dragleave', 'dragend'].forEach(type => drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.remove('dragging'); }));
            drop.addEventListener('drop', async (e) => {
                e.preventDefault(); e.stopPropagation(); drop.classList.remove('dragging');
                if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) await this.addFiles(e.dataTransfer.files);
            });
        }
        window.addEventListener('dragover', (e) => { if ($('audio-modal').classList.contains('active')) e.preventDefault(); });
        window.addEventListener('drop', (e) => { if ($('audio-modal').classList.contains('active')) e.preventDefault(); });
    },

    currentTrack() { return this.tracks.find(t => t.id === this.currentId) || null; },

    async addFiles(fileList) {
        await this.ensureReady();
        const files = Array.from(fileList || []);
        if (!files.length) return;
        const rejected = [];
        const added = [];
        for (const file of files) {
            const looksAudio = (file.type && file.type.startsWith('audio/')) || AUDIO_ACCEPT_RE.test(file.name || '');
            if (!looksAudio) { rejected.push(file.name + '（不是支持的音频）'); continue; }
            if (!file.size) { rejected.push(file.name + '（空文件）'); continue; }
            if (file.size > 120 * 1024 * 1024) { rejected.push(file.name + '（超过 120 MB）'); continue; }
            const probe = await probeAudioBlob(file);
            if (!probe.ok) { rejected.push(file.name + '（浏览器无法解码）'); continue; }
            const meta = await readAudioMetadata(file);
            const track = {
                id: 'trk_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
                name: meta.title || (file.name || '未命名曲目').replace(/\.[^.]+$/, '') || '未命名曲目',
                artist: meta.artist || '', album: meta.album || '', cover: meta.cover || null,
                fileName: file.name || '', size: file.size, type: file.type || 'audio/mpeg',
                duration: probe.duration, addedAt: Date.now() + added.length, blob: file
            };
            try { if (this.db) await this._txDone('readwrite', store => store.put(track)); }
            catch (err) { this.storageAvailable = false; }
            this.tracks.push(track);
            added.push(track);
        }
        if (added.length) {
            if (!this.currentId) this.currentId = added[0].id;
            this.ready = true;
            this.render(); this.updateStorageNote();
            AudioEngine.init();
            AudioEngine.setVolumes($('vol-bgm').value, $('vol-sfx').value);
            if (!this.playing || AudioEngine.bgmMode !== 'library') {
                const target = added[0];
                this.currentId = target.id;
                await this.playTrack(target.id);
            }
            showToast(`已加入本地曲库：${added.map(t => t.name).join('、')}`, 3000);
        }
        if (rejected.length) showToast('有文件未加入：' + rejected.join('；'), 5200);
    },

    _releaseObjectUrl() {
        if (this.objectUrl) { try { URL.revokeObjectURL(this.objectUrl); } catch (_) {} this.objectUrl = ''; }
    },

    async playTrack(id) {
        await this.ensureReady();
        const track = this.tracks.find(t => t.id === id);
        if (!track) return false;
        const ctx = AudioEngine.init();
        if (!ctx) { showToast('此浏览器不支持 Web Audio。', 3000); return false; }
        AudioEngine.setVolumes($('vol-bgm').value, $('vol-sfx').value);
        AudioEngine.stopBgm();
        AudioEngine.bgmMode = 'library';
        writeVisualSetting('tarotVision.bgmMode', 'library');
        const sel = $('bgm-select'); if (sel.value !== 'library') sel.value = 'library';
        this.currentId = track.id;
        const resumeAt = this._restorePendingId === track.id ? this._restorePendingTime : 0;
        this._restorePendingId = ''; this._restorePendingTime = 0;
        this._releaseObjectUrl();
        this.objectUrl = URL.createObjectURL(track.blob);
        const audio = AudioEngine.customAudio;
        audio.src = this.objectUrl;
        audio.loop = false;
        if (resumeAt > 0) {
            await new Promise(resolve => {
                let done = false;
                const applyTime = () => {
                    if (done) return; done = true;
                    try { audio.currentTime = Math.min(resumeAt, Math.max(0, (audio.duration || resumeAt) - 0.1)); } catch (_) {}
                    resolve();
                };
                audio.addEventListener('loadedmetadata', applyTime, { once: true });
                setTimeout(applyTime, 1400);
            });
        }
        try {
            if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
            await audio.play();
            this.playing = true;
            this.render();
            updateBgmStatus('library');
            this.saveState(true);
            return true;
        } catch (err) {
            this.playing = false;
            this.render();
            updateBgmStatus('library');
            showToast(`「${track.name}」暂时无法播放：${err && err.name === 'NotAllowedError' ? '请点播放键重试' : '文件编码可能不受支持'}`, 4400);
            return false;
        }
    },

    async playCurrent() {
        await this.ensureReady();
        let id = this.currentId;
        if (!this.tracks.some(t => t.id === id)) id = this.tracks[0] ? this.tracks[0].id : null;
        if (!id) { this.playing = false; this.currentId = null; this.render(); updateBgmStatus('library'); return false; }
        return this.playTrack(id);
    },

    async toggle() {
        await this.ensureReady();
        if (!this.tracks.length) { showToast('曲库还是空的，先点「添加本地音乐」。', 2800); return; }
        const audio = AudioEngine.customAudio;
        if (!audio || !audio.src || !this.currentId) { await this.playCurrent(); return; }
        if (audio.paused) {
            try {
                const ctx = AudioEngine.init();
                if (ctx && ctx.state === 'suspended') await ctx.resume().catch(() => {});
                if (AudioEngine.bgmMode !== 'library') { AudioEngine.stopBgm(); AudioEngine.bgmMode = 'library'; $('bgm-select').value = 'library'; }
                await audio.play(); this.playing = true; this.updateNow(); this.updateControls(); updateBgmStatus('library');
            } catch (err) { this.playing = false; this.updateNow(); this.updateControls(); }
        } else {
            audio.pause(); this.playing = false; this.updateNow(); this.updateControls(); updateBgmStatus('library');
        }
        this.saveState(true);
    },

    async next(auto = false) {
        if (!this.tracks.length) return;
        const audio = AudioEngine.customAudio;
        if (auto && this.repeat === 'one' && audio && this.currentId) {
            audio.currentTime = 0;
            try { await audio.play(); this.playing = true; } catch (_) {}
            return;
        }
        let idx = this.tracks.findIndex(t => t.id === this.currentId);
        let nextIdx = idx;
        if (this.shuffle && this.tracks.length > 1) {
            while (nextIdx === idx) nextIdx = Math.floor(Math.random() * this.tracks.length);
        } else {
            nextIdx = idx < 0 ? 0 : (idx + 1) % this.tracks.length;
        }
        await this.playTrack(this.tracks[nextIdx].id);
    },

    async previous() {
        if (!this.tracks.length) return;
        const audio = AudioEngine.customAudio;
        if (audio && audio.currentTime > 3 && this.currentId) { audio.currentTime = 0; this.onTimeUpdate(); return; }
        let idx = this.tracks.findIndex(t => t.id === this.currentId);
        let prev = idx;
        if (this.shuffle && this.tracks.length > 1) {
            while (prev === idx) prev = Math.floor(Math.random() * this.tracks.length);
        } else {
            prev = idx <= 0 ? this.tracks.length - 1 : idx - 1;
        }
        await this.playTrack(this.tracks[prev].id);
    },

    onEnded() {
        this.playing = false;
        if (AudioEngine.bgmMode === 'library' && this.tracks.length) this.next(true);
    },

    onAudioState() {
        const audio = AudioEngine.customAudio;
        this.playing = !!(audio && !audio.paused && !audio.ended && this.currentId);
        this.updateNow(); this.updateControls();
        this.saveState(true);
        if (AudioEngine.bgmMode === 'library') updateBgmStatus('library');
        else if (!$('audio-modal').classList.contains('active')) updateBgmStatus($('bgm-select').value);
    },

    onTimeUpdate() {
        const audio = AudioEngine.customAudio;
        if (!audio || !this.currentId) { this._setProgress(0, '0:00', '0:00'); return; }
        const dur = Number.isFinite(audio.duration) ? audio.duration : (this.currentTrack() ? this.currentTrack().duration : 0);
        const cur = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
        this._setProgress(dur > 0 ? cur / dur : 0, formatTime(cur), formatTime(dur));
        this.saveState(false);
    },
    _setProgress(ratio, curText, durText) {
        const progress = $('lib-progress');
        ratio = clamp(Number.isFinite(ratio) ? ratio : 0, 0, 1);
        if (progress) { progress.value = Math.round(ratio * 1000); progress.style.setProperty('--fill', (ratio * 100).toFixed(1) + '%'); }
        $('lib-current').innerText = curText; $('lib-duration').innerText = durText;
    },

    onAudioError() {
        const audio = AudioEngine.customAudio;
        if (!this.currentId || !audio || !audio.error) return;
        this.playing = false;
        const tr = this.currentTrack();
        showToast(`「${tr ? tr.name : '当前曲目'}」无法播放：文件损坏或编码不受支持。`, 4200);
        this.updateNow(); this.updateControls();
    },

    cycleMode() {
        this.repeat = this.repeat === 'all' ? 'one' : 'all';
        this.updateControls();
        this.saveState(true);
        showToast(this.repeat === 'one' ? '曲库播放顺序：单曲循环' : '曲库播放顺序：列表循环', 1900);
    },

    toggleShuffle() {
        this.shuffle = !this.shuffle;
        this.updateControls();
        this.saveState(true);
        showToast(this.shuffle ? '已开启随机播放' : '已切回顺序播放', 1900);
    },

    async moveTrack(from, delta) {
        const to = from + delta;
        if (from < 0 || to < 0 || from >= this.tracks.length || to >= this.tracks.length) return;
        await this.ensureReady();
        const [moved] = this.tracks.splice(from, 1);
        this.tracks.splice(to, 0, moved);
        if (this.db) {
            for (let i = 0; i < this.tracks.length; i++) {
                this.tracks[i].addedAt = i;
                try { await this._txDone('readwrite', store => store.put(this.tracks[i])); }
                catch (_) { this.storageAvailable = false; }
            }
            this.updateStorageNote();
        }
        this.render();
        this.saveState(true);
    },

    async removeTrack(id) {
        await this.ensureReady();
        const wasCurrent = id === this.currentId;
        const wasLibrary = AudioEngine.bgmMode === 'library';
        const wasPlaying = this.playing;
        const idx = this.tracks.findIndex(t => t.id === id);
        if (idx < 0) return;
        try { if (this.db) await this._txDone('readwrite', store => store.delete(id)); } catch (_) { this.storageAvailable = false; }
        this.tracks.splice(idx, 1);
        if (!wasCurrent) { this.render(); this.updateStorageNote(); return; }
        const audio = AudioEngine.customAudio;
        if (audio) { audio.pause(); audio.removeAttribute('src'); try { audio.load(); } catch (_) {} }
        this._releaseObjectUrl();
        this.playing = false;
        this.currentId = this.tracks[Math.min(idx, this.tracks.length - 1)] ? this.tracks[Math.min(idx, this.tracks.length - 1)].id : null;
        this.render(); this.updateStorageNote();
        this.saveState(true);
        if (wasCurrent && wasPlaying && wasLibrary && this.currentId) await this.playTrack(this.currentId);
        else updateBgmStatus($('bgm-select').value);
    },

    clearWithConfirm(button) {
        if (button.dataset.confirm === '1') {
            clearTimeout(this._confirmTimer);
            button.dataset.confirm = '0'; button.classList.remove('confirm'); button.innerText = '清空曲库';
            this.clearAll();
        } else {
            button.dataset.confirm = '1'; button.classList.add('confirm'); button.innerText = '再点一次确认清空';
            clearTimeout(this._confirmTimer);
            this._confirmTimer = setTimeout(() => {
                if (!button.isConnected) return;
                button.dataset.confirm = '0'; button.classList.remove('confirm'); button.innerText = '清空曲库';
            }, 3600);
        }
    },

    async clearAll() {
        await this.ensureReady();
        const audio = AudioEngine.customAudio;
        if (audio) { audio.pause(); audio.removeAttribute('src'); try { audio.load(); } catch (_) {} }
        this._releaseObjectUrl();
        try { if (this.db) await this._txDone('readwrite', store => store.clear()); } catch (_) { this.storageAvailable = false; }
        this.tracks = []; this.currentId = null; this.playing = false;
        this.render(); this.updateStorageNote();
        this.saveState(true);
        if ($('bgm-select').value === 'library') updateBgmStatus('library');
        showToast('本地曲库已清空，文件本身没有被改动。', 2700);
    },

    suspendForSwitch() {
        const audio = AudioEngine.customAudio;
        if (audio && !audio.paused) { try { audio.pause(); } catch (_) {} }
        this._resumeAfterHidden = false;
        this._resumeAfterHome = false;
        this.playing = false; this.updateNow(); this.updateControls();
    },

    pauseForHome() {
        const audio = AudioEngine.customAudio;
        this._resumeAfterHome = !!(this.playing && audio && !audio.paused);
        if (this._resumeAfterHome) { try { audio.pause(); } catch (_) {} }
    },

    resumeAfterHome() {
        const audio = AudioEngine.customAudio;
        if (!audio || !this.currentId) { this._resumeAfterHome = false; return; }
        if (this._resumeAfterHome) {
            this._resumeAfterHome = false;
            audio.play().then(() => { this.playing = true; this.render(); updateBgmStatus('library'); }).catch(() => {});
        }
    },

    pauseForHidden() {
        const audio = AudioEngine.customAudio;
        this._resumeAfterHidden = !!(this.playing && audio && !audio.paused);
        if (this._resumeAfterHidden) { try { audio.pause(); } catch (_) {} }
    },
    resumeAfterHidden() {
        if (!this._resumeAfterHidden) return;
        this._resumeAfterHidden = false;
        const audio = AudioEngine.customAudio;
        if (audio && AudioEngine.bgmMode === 'library') audio.play().catch(() => {});
    },

    render() {
        this.updateNow(); this.updateControls(); this.updateList();
    },
    updateNow() {
        const tr = this.currentTrack();
        const title = $('lib-now-title'), sub = $('lib-now-sub'), wrap = $('lib-now'), coverEl = $('lib-cover');
        if (!title || !sub || !wrap) return;
        wrap.classList.toggle('playing', this.playing && AudioEngine.bgmMode === 'library');
        if (tr) {
            title.innerText = tr.name;
            const mode = this.playing && AudioEngine.bgmMode === 'library' ? '正在播放' : '已暂停';
            const byline = [tr.artist, tr.album].filter(Boolean).join(' · ');
            sub.innerText = `${mode}${byline ? ' · ' + byline : ''} · ${formatBytes(tr.size)} · 本地文件不会上传`;
            title.title = tr.fileName || tr.name;
            if (tr.cover && coverEl) {
                if (this._coverTrackId !== tr.id) {
                    if (this._coverObjectUrl) { try { URL.revokeObjectURL(this._coverObjectUrl); } catch (_) {} }
                    this._coverObjectUrl = URL.createObjectURL(tr.cover); this._coverTrackId = tr.id;
                }
                coverEl.style.backgroundImage = `url("${this._coverObjectUrl}")`;
                coverEl.classList.add('has-art'); coverEl.innerText = '';
            } else if (coverEl) {
                if (this._coverObjectUrl) { try { URL.revokeObjectURL(this._coverObjectUrl); } catch (_) {} }
                this._coverObjectUrl = ''; this._coverTrackId = '';
                coverEl.style.backgroundImage = ''; coverEl.classList.remove('has-art'); coverEl.innerText = '♪';
            }
        } else {
            title.innerText = '曲库尚未选择曲目'; title.title = '';
            sub.innerText = '添加本地音乐后即可在此播放';
            if (coverEl) {
                if (this._coverObjectUrl) { try { URL.revokeObjectURL(this._coverObjectUrl); } catch (_) {} }
                this._coverObjectUrl = ''; this._coverTrackId = '';
                coverEl.style.backgroundImage = ''; coverEl.classList.remove('has-art'); coverEl.innerText = '♪';
            }
        }
    },
    updateControls() {
        const has = this.tracks.length > 0;
        const playBtn = $('lib-play');
        if (playBtn) { playBtn.innerText = this.playing ? '❚❚' : '▶'; playBtn.disabled = !has; playBtn.setAttribute('aria-label', this.playing ? '暂停' : '播放'); }
        ['lib-prev', 'lib-next'].forEach(id => { const b = $(id); if (b) b.disabled = !has; });
        const repeat = $('lib-repeat'), shuffle = $('lib-shuffle'), clear = $('lib-clear');
        if (repeat) { repeat.innerText = this.repeat === 'one' ? '↻ 单曲循环' : '↻ 列表循环'; repeat.classList.add('mode-on'); }
        if (shuffle) { shuffle.innerText = this.shuffle ? '⤨ 随机：开' : '⤨ 随机：关'; shuffle.classList.toggle('mode-on', this.shuffle); }
        if (clear) { clear.disabled = !has; if (!has) { clear.dataset.confirm = '0'; clear.classList.remove('confirm'); clear.innerText = '清空曲库'; } }
    },
    updateList() {
        const list = $('lib-list');
        if (!list) return;
        if (!this.tracks.length) {
            list.innerHTML = `<div class="lib-empty"><div class="big">♪</div>曲库还空着……<br>点上方「＋ 添加本地音乐」，可以一次选多首。<br>支持 MP3 / WAV / OGG / M4A / FLAC 等浏览器可解码格式。</div>`;
            return;
        }
        list.innerHTML = '';
        this.tracks.forEach((track, i) => {
            const row = document.createElement('div');
            row.className = 'lib-track' + (track.id === this.currentId ? ' active' : '');
            row.dataset.id = track.id;
            const main = document.createElement('button');
            main.type = 'button'; main.className = 'lib-track-main'; main.title = '播放 ' + track.name;
            const no = document.createElement('span'); no.className = 'lib-track-no'; no.innerText = track.id === this.currentId && this.playing ? '▶' : String(i + 1).padStart(2, '0');
            const title = document.createElement('span'); title.className = 'lib-track-title'; title.innerText = track.artist ? `${track.name} — ${track.artist}` : track.name;
            const time = document.createElement('span'); time.className = 'lib-track-time'; time.innerText = formatTime(track.duration);
            main.append(no, title, time);
            main.addEventListener('click', () => {
                if (track.id === this.currentId && this.playing) this.toggle();
                else this.playTrack(track.id);
            });
            const remove = document.createElement('button');
            remove.type = 'button'; remove.className = 'lib-track-remove'; remove.innerText = '×'; remove.title = '从曲库移除'; remove.setAttribute('aria-label', '移除 ' + track.name);
            remove.addEventListener('click', (e) => { e.stopPropagation(); this.removeTrack(track.id); });
            const up = document.createElement('button');
            up.type = 'button'; up.className = 'lib-track-move'; up.innerText = '↑'; up.title = '上移'; up.disabled = i === 0;
            up.addEventListener('click', (e) => { e.stopPropagation(); this.moveTrack(i, -1); });
            const down = document.createElement('button');
            down.type = 'button'; down.className = 'lib-track-move'; down.innerText = '↓'; down.title = '下移'; down.disabled = i === this.tracks.length - 1;
            down.addEventListener('click', (e) => { e.stopPropagation(); this.moveTrack(i, 1); });
            row.append(main, up, down, remove);
            list.appendChild(row);
        });
    },
    updateStorageNote() {
        const el = $('lib-storage-note');
        if (!el) return;
        if (this.storageAvailable) {
            const total = this.tracks.reduce((s, t) => s + (t.size || 0), 0);
            el.innerText = `♢ 已保存在这台设备的浏览器中 · ${this.tracks.length} 首 / ${formatBytes(total) || '0 KB'} · 刷新后保留 · 不上传`;
            el.style.color = '#8dbdb0';
        } else {
            el.innerText = '♢ 当前环境不允许 IndexedDB 持久化：曲库仅在本次会话有效；文件不会被上传。';
            el.style.color = '#d0ad83';
        }
    },
    refreshModal() { this.render(); this.updateStorageNote(); this.onTimeUpdate(); }
};
window.Playlist = Playlist;
window.TarotPlaylist = Playlist;

function updateBgmStatus(mode) {
    const status = $('music-status'); if (!status) return;
    let text = '', color = '#aaa';
    if (mode === 'library') {
        const tr = Playlist.currentTrack();
        if (tr) { text = (Playlist.playing && AudioEngine.bgmMode === 'library' ? '正在播放：' : '已暂停：') + tr.name; color = '#f1d58a'; }
        else { text = '我的曲库 · 等待添加本地音乐'; color = '#aaa'; }
    } else if (mode === 'silence') { text = '静夜 · 交互音效仍在'; color = '#aaa'; }
    else if (AudioEngine.BGM_CONFIGS[mode]) { text = (sessionPaused ? '已暂停（主页）：' : '正在奏响：') + AudioEngine.BGM_CONFIGS[mode].label; color = '#f1d58a'; }
    status.innerText = text; status.title = text; status.style.color = color;
}

async function activateBgmMode(mode, announce = false) {
    const ctx = AudioEngine.init();
    if (!ctx) { showToast('此浏览器不支持 Web Audio。', 2800); return; }
    const sel = $('bgm-select'); if (sel.value !== mode) sel.value = mode;
    if (mode === 'library') {
        AudioEngine.stopBgm(); AudioEngine.bgmMode = 'library';
        await Playlist.ensureReady();
        if (Playlist.tracks.length) await Playlist.playCurrent();
        else { Playlist.render(); updateBgmStatus('library'); if (announce) showToast('曲库为空：点「我的曲库」添加本地音乐。', 3200); }
    } else {
        Playlist.suspendForSwitch();
        AudioEngine.startBgm(mode);
        updateBgmStatus(mode);
    }
}

window.openAudioLibrary = () => {
    AudioEngine.init();
    const modal = $('audio-modal');
    modal.classList.add('active'); modal.setAttribute('aria-hidden', 'false');
    Playlist.refreshModal();
};
window.closeAudioLibrary = () => {
    const modal = $('audio-modal');
    modal.classList.remove('active'); modal.setAttribute('aria-hidden', 'true');
};
Playlist.bindUi();
Playlist.ensureReady();

/* =====================================================================
   二、牌库 · 78 张韦特系塔罗（RWS）+ 重新校订的中文牌义
   ===================================================================== */
const RANKS = [
    { id: 'ac', name: '首牌' }, { id: '02', name: '二' }, { id: '03', name: '三' }, { id: '04', name: '四' },
    { id: '05', name: '五' }, { id: '06', name: '六' }, { id: '07', name: '七' }, { id: '08', name: '八' },
    { id: '09', name: '九' }, { id: '10', name: '十' }, { id: 'pa', name: '侍从' }, { id: 'kn', name: '骑士' },
    { id: 'qu', name: '王后' }, { id: 'ki', name: '国王' }
];

const MAJOR_NAMES = [
    '愚者', '魔术师', '女祭司', '女皇', '皇帝', '教皇', '恋人', '战车', '力量', '隐士', '命运之轮',
    '正义', '倒吊人', '死神', '节制', '恶魔', '高塔', '星星', '月亮', '太阳', '审判', '世界'
];
const MAJOR_FILES = ['Fool', 'Magician', 'High_Priestess', 'Empress', 'Emperor', 'Hierophant', 'Lovers', 'Chariot',
    'Strength', 'Hermit', 'Wheel_of_Fortune', 'Justice', 'Hanged_Man', 'Death', 'Temperance', 'Devil', 'Tower',
    'Star', 'Moon', 'Sun', 'Judgement', 'World'];
const MAJOR_MEANINGS = [
    ['自由、新开始、纯真', '鲁莽、轻率、逃避责任'],
    ['意志、创造、显化', '操纵、分心、才能错用'],
    ['直觉、潜意识、静观', '秘密、失衡、忽视内在'],
    ['丰盛、滋养、创造力', '依赖、停滞、过度付出'],
    ['权威、秩序、稳固', '专断、僵化、控制失衡'],
    ['传统、信念、指引', '叛逆、教条、怀疑'],
    ['结合、选择、价值契合', '失调、犹疑、价值冲突'],
    ['意志驱动、胜利、前行', '失控、内耗、方向迷失'],
    ['勇气、柔韧、内在力量', '自我怀疑、软弱、失去耐心'],
    ['内省、独处、寻求真理', '孤立、封闭、逃避人群'],
    ['转机、周期、顺势而为', '厄运、抗拒变化、循环受困'],
    ['公正、真相、因果平衡', '偏颇、失衡、逃避责任'],
    ['暂停、换位、甘愿牺牲', '拖延、徒劳牺牲、固执'],
    ['结束、蜕变、断舍离', '抗拒结束、停滞、旧痛缠绕'],
    ['平衡、调合、耐心', '失衡、极端、缺乏耐性'],
    ['欲望、束缚、执念', '松绑、觉察、挣脱诱惑'],
    ['剧变、崩塌、真相冲击', '迟来的崩塌、恐惧改变、勉强维持'],
    ['希望、疗愈、灵感', '失望、信心不足、灵感枯竭'],
    ['潜意识、幻象、不安', '迷雾渐散、真相浮现、释放恐惧'],
    ['喜悦、成功、生命力', '短暂受挫、过度乐观、活力低落'],
    ['觉醒、召唤、重生', '自我怀疑、逃避检视、迟迟未决'],
    ['圆满、完成、整合', '欠缺收尾、未完成、循环未竟']
];
const MAJORS = MAJOR_NAMES.map((name, i) => ({
    id: 'ar' + String(i).padStart(2, '0'), arcana: 'major', name, rank: i,
    up: MAJOR_MEANINGS[i][0], rev: MAJOR_MEANINGS[i][1]
}));

// 小阿卡纳不再让同一数字的四种花色共用一套词：火（权杖）、水（圣杯）、风（宝剑）、土（星币）各有语境。
const MINOR_MEANINGS = {
    wands: [
        ['灵感迸发、行动力、生机', '拖延、倦怠、缺方向'], ['规划、远见、选择', '犹豫、退缩、短视'],
        ['拓展、前景、远航', '受阻、停滞、目光短浅'], ['庆典、归宿、安稳', '过渡、漂泊、缺少庆祝'],
        ['竞争、摩擦、冲突', '回避冲突、内耗、缓和'], ['胜利、认可、荣耀', '失势、挫折、傲慢'],
        ['坚守、抵御、自信', '退缩、力不从心、动摇'], ['迅速、消息、行动', '延迟、阻碍、混乱'],
        ['坚守、疲惫、警惕', '释怀、恢复、放下戒备'], ['重担、压力、承担', '卸下、委托、解脱'],
        ['探索、热情、消息', '鲁莽、浮躁、虎头蛇尾'], ['冲刺、冒险、魅力', '冲动、半途而废、挫败'],
        ['自信、魅力、果断', '嫉妒、刻薄、缺乏安全感'], ['领导力、远见、魄力', '独断、暴躁、专横']
    ],
    cups: [
        ['情感涌现、心灵滋养、新机缘', '情感失落、冷漠、压抑'], ['合作、吸引、情感联结', '失衡、分离、误解'],
        ['欢庆、友谊、聚会', '孤立、嫉妒、过度放纵'], ['冷漠、忽视机遇、倦怠', '觉察、重燃、感恩'],
        ['失落、遗憾、执着失去', '接受、释怀、向前看'], ['怀旧、童真、馈赠', '放下过去、成熟、前行'],
        ['选择过多、幻想、迷惘', '聚焦、清醒、抉择'], ['告别、追寻、转型', '徘徊、回归、执着'],
        ['满足、愿望达成、幸福', '表面、失落、欲求不满'], ['家庭圆满、和谐、情感归属', '失谐、幻灭、价值观冲突'],
        ['直觉、邀请、情感萌芽', '情绪化、逃避、幼稚'], ['浪漫、邀请、理想主义', '情绪化、幻灭、纠缠'],
        ['温柔、共情、直觉', '情绪泛滥、依赖、失衡'], ['情感成熟、包容、智慧', '情绪操控、冷漠、压抑']
    ],
    swords: [
        ['清晰头脑、突破、真相', '混乱、犹豫、痛苦'], ['僵持、抉择、两难', '决断、释放、清晰'],
        ['心伤、分离、真相', '释怀、宽恕、疗愈'], ['休整、静养、蓄势', '焦虑、被迫休息、紧张'],
        ['胜之不武、争斗、损失', '和解、放下、挽回'], ['过渡、远行、平静', '停滞、逃避、艰难过渡'],
        ['隐瞒、策略、回避', '坦白、纠正、回归'], ['束缚、恐惧、自困', '挣脱、觉醒、自由'],
        ['焦虑、失眠、恐惧', '希望、好转、走出阴影'], ['终结、谷底、剧变', '余烬、未愈、转机'],
        ['好奇、求知、警觉', '八卦、冲动、言语伤人'], ['果决、激进、速度', '冲动、鲁莽、冲突'],
        ['理性、洞察、果断', '冷漠、苛刻、孤立'], ['权威、理智、公正', '冷酷、滥用职权、僵化']
    ],
    pentacles: [
        ['财运起步、踏实机遇、丰收', '错失、匮乏、规划不足'], ['灵活应变、平衡、兼顾', '失衡、混乱、顾此失彼'],
        ['协作、技能、认可', '分歧、懈怠、不被重视'], ['守财、控制、安全感', '放手、松懈、财务波动'],
        ['匮乏、困顿、求助', '改善、援助、希望'], ['慷慨、给予、平衡', '施舍心态、债务、不平等'],
        ['等待、耕耘、评估', '徒劳、半途而废、急躁'], ['专注、精进、匠心', '敷衍、重复、缺乏用心'],
        ['富足、独立、享受', '挥霍、依附、失衡'], ['传承、家族、财富', '根基动摇、财务纷争、传承断裂'],
        ['学习、踏实、务实', '拖延、粗心、好高骛远'], ['稳健、勤奋、缓慢', '停滞、固执、效率低'],
        ['务实、慷慨、滋养', '失衡、物质焦虑、忽视'], ['富足、稳重、事业', '贪婪、物质至上、僵化']
    ]
};
const SUIT_META = {
    wands: { name: '权杖', file: 'Wands', glyph: 'fire', color: '#f4b45f' },
    cups: { name: '圣杯', file: 'Cups', glyph: 'water', color: '#7ec8ee' },
    swords: { name: '宝剑', file: 'Swords', glyph: 'air', color: '#c1cef4' },
    pentacles: { name: '星币', file: 'Pents', glyph: 'earth', color: '#e8d17b' }
};
const generateMinor = (suit) => RANKS.map((r, i) => ({
    id: suit.slice(0, 2) + r.id, arcana: 'minor', suit, suitName: SUIT_META[suit].name,
    rank: i + 1, name: SUIT_META[suit].name + r.name, up: MINOR_MEANINGS[suit][i][0], rev: MINOR_MEANINGS[suit][i][1]
}));
const TAROT_DECK = [...MAJORS, ...generateMinor('wands'), ...generateMinor('cups'), ...generateMinor('swords'), ...generateMinor('pentacles')];

// 公有领域 RWS 图像，沿用原版的 weserv 图片代理按需加载；若临时不可达，下面的程序化牌面会立刻顶上。
function cardFileName(id) {
    if (id.startsWith('ar')) return `RWS_Tarot_${id.slice(2)}_${MAJOR_FILES[Number(id.slice(2))]}.jpg`;
    const meta = SUIT_META[{ wa: 'wands', cu: 'cups', sw: 'swords', pe: 'pentacles' }[id.slice(0, 2)]];
    const idx = RANKS.findIndex(r => r.id === id.slice(2)) + 1;
    return `${meta.file}${String(idx).padStart(2, '0')}.jpg`;
}
const offlineCardUrls = new Map();
function FRONT_URL(id) { return offlineCardUrls.get(id) || `https://images.weserv.nl/?url=www.sacred-texts.com/tarot/pkt/img/${id}.jpg&w=400&output=webp`; }
const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
const SLOT_TAGS = ['I · 现在', 'II · 过去', 'III · 远古'];
const SLOT_EN = ['PRESENT', 'PAST', 'ANCIENT'];
const SLOT_CN = ['现在', '过去', '远古'];

/* ===== V8 EXPERIMENT · ORACLE LAB 数据层（独立 demo，可整体舍弃） ===== */
const ORACLE_SPREADS = {
    daily: {
        id: 'daily', name: '今日指引', en: 'DAILY ORACLE', count: 1,
        desc: '只抽一张，为今天定下一个觉察方向。',
        positions: [{ label: '今日之镜', en: 'TODAY', prompt: '今天最值得留意的主题是什么？' }]
    },
    thread: {
        id: 'thread', name: '时间之流', en: 'THREAD OF TIME', count: 3,
        desc: '看一件事如何从过去走到当下，再望向下一步。',
        positions: [
            { label: '过去 · 根源', en: 'PAST', prompt: '哪些已经发生的事，仍在塑造此刻的你？' },
            { label: '现在 · 课题', en: 'PRESENT', prompt: '此刻最需要被看见的核心是什么？' },
            { label: '未来 · 趋向', en: 'FUTURE', prompt: '若延续当前方向，接下来可能走向哪里？' }
        ]
    },
    compass: {
        id: 'compass', name: '破局罗盘', en: 'BREAKTHROUGH COMPASS', count: 3,
        desc: '把困境拆成现状、阻力与可行动的下一步。',
        positions: [
            { label: '现状 · 我看见的', en: 'REALITY', prompt: '客观来看，现在发生了什么？' },
            { label: '阻碍 · 卡住我的', en: 'OBSTACLE', prompt: '是什么让事情难以推进，或你在回避什么？' },
            { label: '下一步 · 可做的', en: 'NEXT STEP', prompt: '哪一个足够小、今天就能开始的行动值得尝试？' }
        ]
    },
    mirror: {
        id: 'mirror', name: '关系之镜', en: 'RELATIONSHIP MIRROR', count: 4,
        desc: '适用于亲密关系、友谊或重要合作，照见双方与关系本身。',
        positions: [
            { label: '我 · 我的状态', en: 'SELF', prompt: '在这段关系里，我带着怎样的期待与感受？' },
            { label: '对方 · 其视角', en: 'OTHER', prompt: '如果对方也有真实感受，他/她可能在经历什么？' },
            { label: '关系 · 共同课题', en: 'BOND', prompt: '我们之间反复出现的模式或共同课题是什么？' },
            { label: '下一步 · 关系的趋向', en: 'NEXT', prompt: '为了更健康的连接，关系需要怎样的一步？' }
        ]
    },
    star: {
        id: 'star', name: '星芒五牌', en: 'FIVE-POINT STAR', count: 5,
        desc: '更完整的全景：核心、资源、阻力、建议与可能趋向。',
        positions: [
            { label: '核心 · 议题', en: 'CORE', prompt: '这件事真正的中心议题是什么？' },
            { label: '资源 · 已拥有的', en: 'RESOURCE', prompt: '你身边或内在有哪些可调用的支持？' },
            { label: '阻力 · 需要面对的', en: 'CHALLENGE', prompt: '什么在拉扯你，或需要被诚实承认？' },
            { label: '建议 · 值得尝试的', en: 'ADVICE', prompt: '哪条行动或态度更贴近你的真实需要？' },
            { label: '趋向 · 可能的果实', en: 'OUTCOME', prompt: '若采取这样的态度，可能打开什么空间？' }
        ]
    }
};
const ORACLE_FOCUS = {
    general: { label: '综合', lens: '把牌面当作当下处境的镜子，不急于追求唯一正确的答案。', question: '这份解读最先让你联想到生活中的哪件事？' },
    love: { label: '关系', lens: '重点观察需要、边界、沟通方式，以及双方各自能承担的部分。', question: '在最近一次让你在意的互动里，你真正需要的是什么？' },
    career: { label: '事业', lens: '重点观察方向感、行动节奏、协作关系与可积累的价值。', question: '工作里哪一步最需要你主动澄清或争取？' },
    money: { label: '财务', lens: '重点观察对资源的安全感、风险承受度与长期价值，不把牌面当投资建议。', question: '面对金钱决策时，你更担心失去什么、又想守住什么？' },
    self: { label: '自我成长', lens: '重点观察信念、情绪与反复出现的模式，把选择权带回自己手里。', question: '如果暂时放下应有之义，你内心更诚实的感受是什么？' }
};
const ORACLE_STORAGE_KEY = 'tarotVision.oracleState.v8';
let oracleState = (() => {
    try {
        const saved = JSON.parse(localStorage.getItem(ORACLE_STORAGE_KEY) || 'null');
        if (saved && ORACLE_SPREADS[saved.spreadId]) return { spreadId: saved.spreadId, question: String(saved.question || '').slice(0, 160), focus: ORACLE_FOCUS[saved.focus] ? saved.focus : 'general' };
    } catch (_) {}
    return { spreadId: 'thread', question: '', focus: 'general' };
})();

/* =====================================================================
   三、离线也不空白的牌面 · 运行时绘制的星象牌面（远程名画加载后替换）
   ===================================================================== */
const fallbackFrontUrls = new Map();
function cardTheme(card) {
    if (card.arcana === 'major') return { a: '#2c1b4b', b: '#090611', ink: '#f5dd9a', glow: 'rgba(165,115,235,.3)' };
    if (card.suit === 'wands') return { a: '#3d1d18', b: '#110706', ink: '#ffd08a', glow: 'rgba(245,151,79,.28)' };
    if (card.suit === 'cups') return { a: '#122d43', b: '#06101b', ink: '#a9e0fb', glow: 'rgba(94,180,236,.27)' };
    if (card.suit === 'swords') return { a: '#222744', b: '#090b17', ink: '#d3dcff', glow: 'rgba(149,169,240,.25)' };
    return { a: '#1b3026', b: '#070f0b', ink: '#f4db8a', glow: 'rgba(210,185,92,.24)' };
}

function drawFallbackFront(card) {
    const canvas = document.createElement('canvas');
    canvas.width = 400; canvas.height = 700;
    const ctx = canvas.getContext('2d');
    const theme = cardTheme(card);
    const bg = ctx.createRadialGradient(200, 292, 18, 200, 320, 430);
    bg.addColorStop(0, theme.glow); bg.addColorStop(0.42, theme.a); bg.addColorStop(1, theme.b);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 400, 700);

    // 细密星尘，固定分布而非随机闪烁，避免每次重绘布局跳动。
    for (let i = 0; i < 72; i++) {
        const x = (Math.sin(i * 91.733) * 0.5 + 0.5) * 372 + 14;
        const y = (Math.sin(i * 47.139 + 1.7) * 0.5 + 0.5) * 672 + 14;
        const r = i % 9 === 0 ? 1.25 : 0.58;
        ctx.globalAlpha = 0.14 + (i % 5) * 0.05;
        ctx.fillStyle = theme.ink; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = theme.ink; ctx.lineWidth = 3; ctx.globalAlpha = 0.9; ctx.strokeRect(17, 17, 366, 666);
    ctx.lineWidth = 1; ctx.globalAlpha = 0.48; ctx.strokeRect(27, 27, 346, 646);
    ctx.globalAlpha = 0.38;
    for (const [x, y] of [[17, 17], [383, 17], [17, 683], [383, 683]]) {
        ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = theme.ink;
    ctx.font = '600 22px Constantia, Georgia, serif';
    const topLabel = card.arcana === 'major' ? ROMAN[card.rank] : `${card.suitName} · ${['首牌','二','三','四','五','六','七','八','九','十','侍从','骑士','王后','国王'][card.rank - 1]}`;
    ctx.fillText(topLabel, 200, 73);

    // 星盘：同心环 + 十六道星芒 + 八芒圣星。
    ctx.save(); ctx.translate(200, 315);
    ctx.strokeStyle = theme.ink; ctx.fillStyle = theme.ink;
    ctx.globalAlpha = 0.78; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 128, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.42; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, 117, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 64, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 48; i++) {
        const a = i * Math.PI / 24;
        const r1 = i % 4 === 0 ? 130 : 136;
        ctx.globalAlpha = i % 4 === 0 ? 0.8 : 0.38;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * 146, Math.sin(a) * 146); ctx.lineWidth = i % 4 === 0 ? 1.6 : 1; ctx.stroke();
    }
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < 16; i++) {
        ctx.save(); ctx.rotate(i * Math.PI / 8);
        ctx.beginPath(); ctx.moveTo(52, 0); ctx.lineTo(111, i % 2 ? 8 : 11); ctx.lineTo(119, 0); ctx.lineTo(111, i % 2 ? -8 : -11); ctx.closePath();
        ctx.globalAlpha = i % 2 ? 0.2 : 0.42; ctx.fillStyle = theme.ink; ctx.fill();
        ctx.restore();
    }
    const star = (points, outer, inner, rot, alpha) => {
        ctx.beginPath();
        for (let i = 0; i < points * 2; i++) {
            const r = i % 2 ? inner : outer;
            const a = rot + i * Math.PI / points;
            const x = Math.cos(a) * r, y = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath(); ctx.globalAlpha = alpha; ctx.fillStyle = theme.ink; ctx.fill();
    };
    star(8, 104, 43, -Math.PI / 2, 0.9);
    ctx.globalCompositeOperation = 'destination-out'; star(8, 44, 21, -Math.PI / 2, 0.82); ctx.globalCompositeOperation = 'source-over';
    star(4, 36, 8, 0, 0.98);
    ctx.globalAlpha = 1;
    for (const [x, y] of [[0, -118], [118, 0], [0, 118], [-118, 0]]) {
        ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = theme.ink; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 8;
    ctx.font = '600 40px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(card.name, 200, 542);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.75; ctx.font = '18px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(card.up, 200, 586);
    ctx.globalAlpha = 0.65; ctx.font = '15px Constantia, Georgia, serif';
    ctx.fillText('TAROT VISION · AURELIA', 200, 646);
    ctx.globalAlpha = 1;
    return canvas;
}

function fallbackFrontURL(card) {
    const cacheKey = card.id + '::' + currentCardStyle;
    if (!fallbackFrontUrls.has(cacheKey)) {
        let url;
        try {
            const raw = drawFallbackFront(card);
            const styled = drawStyledCardFace(card, raw, currentCardStyle);
            url = styled.toDataURL('image/webp', 0.9);
            if (!url || url === 'data:,') url = styled.toDataURL('image/png');
        }
        catch (_) { url = ''; }
        fallbackFrontUrls.set(cacheKey, url);
    }
    return fallbackFrontUrls.get(cacheKey);
}

/* ---------- V7 实体牌装帧：把画芯、牌框、牌角、纸纹/丝绒光合成一张纹身 ---------- */
function drawCanvasSpark(ctx, x, y, outer, inner, color) {
    ctx.save(); ctx.translate(x, y); ctx.beginPath();
    for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 4;
        const r = i % 2 ? inner : outer;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.restore();
}

function drawStyledCardFace(card, artSource, styleId = currentCardStyle) {
    const def = CARD_STYLE_DEFS[styleId] || CARD_STYLE_DEFS.aurum;
    const W = 840, H = 1440, R = 44;
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, W, H);
    c.save();
    roundedRectPath(c, 2, 2, W - 4, H - 4, R);
    c.clip();

    // 牌基：丝绒、羊皮纸或冷玉质底，不同装帧有明显不同的材料感。
    const stock = c.createLinearGradient(0, 0, W, H);
    stock.addColorStop(0, def.stock[0]); stock.addColorStop(0.5, def.stock[1]); stock.addColorStop(1, def.stock[2]);
    c.fillStyle = stock; c.fillRect(0, 0, W, H);
    const gloss = c.createRadialGradient(W * 0.24, H * 0.1, 10, W * 0.3, H * 0.2, W * 0.92);
    gloss.addColorStop(0, def.motif === 'fibers' ? 'rgba(255,245,214,.34)' : 'rgba(255,255,255,.13)');
    gloss.addColorStop(0.55, 'rgba(255,255,255,0)');
    c.fillStyle = gloss; c.fillRect(0, 0, W, H);

    if (def.motif === 'fibers') {
        // 羊皮纸纤维与淡淡的褐色斑驳
        for (let i = 0; i < 95; i++) {
            const y0 = (Math.sin(i * 30.71) * .5 + .5) * H;
            const x0 = (Math.sin(i * 11.37 + 2) * .5 + .5) * W;
            c.strokeStyle = i % 3 ? 'rgba(92,62,31,.11)' : 'rgba(255,244,210,.23)';
            c.lineWidth = 0.7 + (i % 4) * .3;
            c.beginPath(); c.moveTo(x0, y0);
            c.bezierCurveTo(x0 + 25, y0 + Math.sin(i) * 8, x0 + 48, y0 - Math.sin(i) * 8, x0 + 85 + i % 30, y0 + Math.cos(i) * 4);
            c.stroke();
        }
        for (let i = 0; i < 30; i++) {
            c.globalAlpha = .035 + (i % 4) * .012;
            c.fillStyle = i % 2 ? '#765026' : '#fff1ca';
            c.beginPath(); c.ellipse((Math.sin(i * 18.7) * .5 + .5) * W, (Math.cos(i * 7.3) * .5 + .5) * H, 25 + i % 35, 9 + i % 13, i * .75, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
    } else {
        // 丝绒菱格 / 月银结晶 / 绯红花瓣，仅在牌框边缘透出。
        c.save(); c.globalAlpha = def.motif === 'stars' ? .085 : .075; c.strokeStyle = def.accent[1]; c.lineWidth = 2;
        for (let x = -H; x < W + H; x += 58) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + H, H); c.stroke(); c.beginPath(); c.moveTo(x, 0); c.lineTo(x - H, H); c.stroke(); }
        c.restore();
        for (let i = 0; i < 76; i++) {
            const x = (Math.sin(i * 71.7) * .5 + .5) * (W - 76) + 38;
            const y = (Math.sin(i * 13.3 + 1.2) * .5 + .5) * (H - 90) + 45;
            const r = i % 11 === 0 ? 5.2 : i % 4 === 0 ? 3 : 1.45;
            c.globalAlpha = .18 + (i % 6) * .055; c.fillStyle = i % 5 ? def.accent[0] : def.bright;
            if (def.motif === 'petals') {
                c.beginPath(); c.ellipse(x, y, r * 2.2, r * .85, i * .9, 0, Math.PI * 2); c.fill();
            } else if (def.motif === 'crystals') {
                c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillRect(-r, -r, r * 2, r * 2); c.restore();
            } else { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
        }
        c.globalAlpha = 1;
    }

    // 画芯镶嵌：保持完整原画比例，不裁掉 RWS 自带的题记与边框。
    const ix = 50, iy = 54, iw = W - 100, ih = H - 108, ir = 27;
    c.save();
    c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 22; c.shadowOffsetY = 4;
    roundedRectPath(c, ix, iy, iw, ih, ir); c.fillStyle = def.deep; c.fill();
    c.restore();

    c.save();
    roundedRectPath(c, ix + 3, iy + 3, iw - 6, ih - 6, ir - 2);
    c.clip();
    c.fillStyle = def.deep; c.fillRect(ix, iy, iw, ih);
    if (artSource && artSource.width && artSource.height) {
        const scale = Math.min((iw - 4) / artSource.width, (ih - 4) / artSource.height);
        const dw = artSource.width * scale, dh = artSource.height * scale;
        const dx = ix + (iw - dw) / 2, dy = iy + (ih - dh) / 2;
        c.filter = def.filter;
        c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
        c.drawImage(artSource, dx, dy, dw, dh);
        c.filter = 'none';
    }
    // 装帧染色罩层：让画作和牌框处在同一个光环境里，而不是两张皮。
    if (styleId === 'aurum') {
        c.globalCompositeOperation = 'soft-light';
        let wash = c.createLinearGradient(ix, iy, ix + iw, iy + ih);
        wash.addColorStop(0, 'rgba(255,221,147,.29)'); wash.addColorStop(.48, 'rgba(190,150,255,.08)'); wash.addColorStop(1, 'rgba(38,26,110,.27)');
        c.fillStyle = wash; c.fillRect(ix, iy, iw, ih);
    } else if (styleId === 'vellum') {
        c.globalCompositeOperation = 'soft-light';
        let wash = c.createLinearGradient(ix, iy, ix + iw, iy + ih);
        wash.addColorStop(0, 'rgba(255,231,176,.4)'); wash.addColorStop(1, 'rgba(110,62,21,.29)');
        c.fillStyle = wash; c.fillRect(ix, iy, iw, ih);
    } else if (styleId === 'lunar') {
        c.globalCompositeOperation = 'soft-light';
        let wash = c.createLinearGradient(ix, iy, ix + iw, iy + ih);
        wash.addColorStop(0, 'rgba(180,239,255,.37)'); wash.addColorStop(.52, 'rgba(107,174,255,.13)'); wash.addColorStop(1, 'rgba(73,66,169,.27)');
        c.fillStyle = wash; c.fillRect(ix, iy, iw, ih);
    } else if (styleId === 'crimson') {
        c.globalCompositeOperation = 'soft-light';
        let wash = c.createLinearGradient(ix, iy, ix + iw, iy + ih);
        wash.addColorStop(0, 'rgba(255,173,129,.32)'); wash.addColorStop(.55, 'rgba(170,35,74,.2)'); wash.addColorStop(1, 'rgba(52,8,31,.34)');
        c.fillStyle = wash; c.fillRect(ix, iy, iw, ih);
        c.globalCompositeOperation = 'multiply';
        c.fillStyle = 'rgba(125,35,38,.15)'; c.fillRect(ix, iy, iw, ih);
    }
    c.globalCompositeOperation = 'source-over';
    // 画芯暗角与顶部柔光，模拟纸面/丝绒内嵌受光
    let edgeShade = c.createRadialGradient(ix + iw / 2, iy + ih * .44, iw * .25, ix + iw / 2, iy + ih * .48, ih * .68);
    edgeShade.addColorStop(0, 'rgba(0,0,0,0)'); edgeShade.addColorStop(.72, 'rgba(0,0,0,0)'); edgeShade.addColorStop(1, styleId === 'vellum' ? 'rgba(65,35,9,.26)' : 'rgba(2,3,12,.38)');
    c.fillStyle = edgeShade; c.fillRect(ix, iy, iw, ih);
    let innerLight = c.createLinearGradient(ix, iy, ix, iy + 120);
    innerLight.addColorStop(0, def.motif === 'fibers' ? 'rgba(255,246,215,.22)' : 'rgba(255,255,255,.16)'); innerLight.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = innerLight; c.fillRect(ix, iy, iw, 120);
    c.restore();

    // 画芯金属嵌条 / 深色凹槽
    c.save(); c.lineJoin = 'round';
    c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 8; roundedRectPath(c, ix - 2, iy - 2, iw + 4, ih + 4, ir + 2); c.stroke();
    let frameGrad = c.createLinearGradient(0, 0, W, H);
    frameGrad.addColorStop(0, def.bright); frameGrad.addColorStop(.25, def.frame); frameGrad.addColorStop(.5, def.accent[1]); frameGrad.addColorStop(.76, def.frame); frameGrad.addColorStop(1, def.bright);
    c.strokeStyle = frameGrad; c.lineWidth = 5.2; roundedRectPath(c, ix, iy, iw, ih, ir); c.stroke();
    c.globalAlpha = .5; c.strokeStyle = '#ffffff'; c.lineWidth = 1.2; roundedRectPath(c, ix + 4, iy + 4, iw - 8, ih - 8, ir - 2); c.stroke();
    c.globalAlpha = 1;

    // 外框鎏金/古铜/珠光/玫瑰金边线
    const borderGrad = c.createLinearGradient(0, 0, W, H);
    borderGrad.addColorStop(0, def.accent[2]); borderGrad.addColorStop(.28, def.frame); borderGrad.addColorStop(.55, def.accent[1]); borderGrad.addColorStop(.82, def.frame); borderGrad.addColorStop(1, def.bright);
    c.strokeStyle = borderGrad; c.lineWidth = 11; roundedRectPath(c, 16, 16, W - 32, H - 32, R - 11); c.stroke();
    c.globalAlpha = .62; c.strokeStyle = def.accent[2]; c.lineWidth = 2; roundedRectPath(c, 29, 29, W - 58, H - 58, R - 20); c.stroke();
    c.globalAlpha = .38; c.strokeStyle = def.accent[1]; c.lineWidth = 1.6; roundedRectPath(c, 38, 38, W - 76, H - 76, R - 25); c.stroke();
    c.restore();

    // 四角星钉与上下牌缘宝石：小而有层次，在 3D 倾斜时会吃到高光。
    const corners = [[50, 54], [W - 50, 54], [50, H - 54], [W - 50, H - 54]];
    corners.forEach(([x, y], i) => {
        c.save(); c.translate(x, y);
        c.fillStyle = def.deep; c.beginPath(); c.arc(0, 0, 23, 0, Math.PI * 2); c.fill();
        c.strokeStyle = def.frame; c.lineWidth = 3.2; c.stroke();
        if (styleId === 'lunar') {
            // 小月牙
            c.fillStyle = def.bright; c.beginPath(); c.arc(-2, 1, 12, 0, Math.PI * 2); c.fill();
            c.fillStyle = def.stock[0]; c.beginPath(); c.arc(5, -4, 10.5, 0, Math.PI * 2); c.fill();
        } else if (styleId === 'vellum') {
            c.strokeStyle = def.accent[0]; c.lineWidth = 2.2; c.beginPath(); c.arc(0, 0, 10, 0, Math.PI * 2); c.stroke();
            c.fillStyle = def.accent[0]; c.beginPath(); c.arc(0, 0, 3.8, 0, Math.PI * 2); c.fill();
            c.beginPath(); c.moveTo(-16, 0); c.lineTo(-8, 0); c.moveTo(8, 0); c.lineTo(16, 0); c.moveTo(0, -16); c.lineTo(0, -8); c.moveTo(0, 8); c.lineTo(0, 16); c.stroke();
        } else {
            drawCanvasSpark(c, 0, 0, styleId === 'crimson' ? 17 : 18, styleId === 'crimson' ? 5.5 : 4.2, def.bright);
            c.globalAlpha = .68; drawCanvasSpark(c, 0, 0, 12, 3.6, def.accent[0]); c.globalAlpha = 1;
        }
        c.restore();
    });
    // 牌缘上下的小菱形印记
    c.save(); c.fillStyle = def.frame;
    for (const [x, y] of [[W / 2, 28], [W / 2, H - 28]]) {
        c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillRect(-6, -6, 12, 12);
        c.strokeStyle = def.deep; c.lineWidth = 2; c.strokeRect(-6, -6, 12, 12); c.restore();
    }
    c.restore();
    c.restore();
    return canvas;
}

const galleryGrid = $('gallery-grid');
function populateGallery() {
    galleryGrid.innerHTML = '';
    TAROT_DECK.forEach(card => {
        const cardDiv = document.createElement('div');
        cardDiv.className = 'gallery-card';
        cardDiv.dataset.group = card.arcana === 'major' ? 'major' : card.suit;
        const img = document.createElement('img');
        img.alt = card.name + ' 塔罗牌';
        img.loading = 'lazy'; img.decoding = 'async';
        img.onerror = () => { const fb = fallbackFrontURL(card); if (fb) { img.dataset.fallback = '1'; img.src = fb; } };
        img.src = FRONT_URL(card.id);
        const name = document.createElement('div');
        name.className = 'g-card-name'; name.innerText = card.name;
        cardDiv.append(img, name);
        galleryGrid.appendChild(cardDiv);
    });
}

window.toggleGallery = () => {
    const gal = $('deck-gallery');
    if (!gal.classList.contains('active')) {
        if (galleryGrid.children.length === 0) populateGallery();
        gal.classList.add('active');
    } else {
        gal.classList.remove('active');
    }
};
let galleryFilter = 'all';
window.setGalleryFilter = (filter) => {
    galleryFilter = ['all', 'major', 'wands', 'cups', 'swords', 'pentacles'].includes(filter) ? filter : 'all';
    document.querySelectorAll('.gallery-filter').forEach(btn => btn.classList.toggle('active', btn.dataset.filter === galleryFilter));
    document.querySelectorAll('.gallery-card').forEach(card => card.classList.toggle('filtered-out', galleryFilter !== 'all' && card.dataset.group !== galleryFilter));
    const scroller = document.querySelector('.gallery-content');
    if (scroller) scroller.scrollTop = 0;
};

/* =====================================================================
   四、三维祭坛 · 内嵌 Three.js 渲染、程序化鎏金星夜牌背
   ===================================================================== */
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 12.6;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPowerMode ? 1 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.style.position = 'fixed';
renderer.domElement.style.top = '0';
renderer.domElement.style.left = '0';
renderer.domElement.style.zIndex = '5';
renderer.domElement.style.pointerEvents = 'none';
renderer.domElement.setAttribute('aria-hidden', 'true');
document.body.appendChild(renderer.domElement);

const ambient = new THREE.AmbientLight(0xffffff, 0.72);
const spot = new THREE.SpotLight(0xffd786, 36);
spot.position.set(0, 6, 8);
scene.add(ambient, spot);

function roundedRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}


function hexToRgba(hex, alpha) {
    const h = String(hex || '#ffffff').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function createBackTexture(palette = SCENE_THEMES.temple.back) {
    const P = palette;
    const W = 1024, H = 1760;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d');

    // 午夜靛紫丝绒底色
    const bg = c.createRadialGradient(W / 2, H * 0.5, 40, W / 2, H * 0.5, H * 0.68);
    bg.addColorStop(0, P.bg0);
    bg.addColorStop(0.42, P.bg1);
    bg.addColorStop(1, P.bg2);
    c.fillStyle = bg; c.fillRect(0, 0, W, H);

    // 星盘上的微尘与细小十字星
    for (let i = 0; i < 190; i++) {
        const x = (Math.sin(i * 78.233 + 0.8) * 0.5 + 0.5) * (W - 150) + 75;
        const y = (Math.sin(i * 12.9898 + 2.6) * 0.5 + 0.5) * (H - 170) + 85;
        const r = i % 13 === 0 ? 2.5 : i % 5 === 0 ? 1.5 : 0.8;
        c.globalAlpha = 0.1 + (i % 7) * 0.034;
        c.fillStyle = i % 13 === 0 ? P.silver : P.pale;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
        if (i % 29 === 0) {
            c.globalAlpha = 0.34; c.strokeStyle = P.pale; c.lineWidth = 1.1;
            c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x + 8, y); c.moveTo(x, y - 8); c.lineTo(x, y + 8); c.stroke();
        }
    }
    c.globalAlpha = 1;

    // 低对比菱格锦纹
    c.save();
    roundedRectPath(c, 78, 78, W - 156, H - 156, 28); c.clip();
    c.strokeStyle = hexToRgba(P.gold,.05); c.lineWidth = 1.3;
    for (let x = -H; x < W + H; x += 72) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x + H, H); c.stroke();
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x - H, H); c.stroke();
    }
    c.restore();

    const gold = P.gold, paleGold = P.pale, silver = P.silver;
    // 三重鎏金画框
    roundedRectPath(c, 32, 32, W - 64, H - 64, 48);
    c.strokeStyle = gold; c.lineWidth = 7; c.globalAlpha = 0.94; c.stroke();
    roundedRectPath(c, 55, 55, W - 110, H - 110, 34);
    c.strokeStyle = P.pale; c.lineWidth = 2.2; c.globalAlpha = 0.74; c.stroke();
    roundedRectPath(c, 75, 75, W - 150, H - 150, 26);
    c.strokeStyle = gold; c.lineWidth = 1.5; c.globalAlpha = 0.36; c.stroke();

    const diamond = (x, y, rx, ry, fill = true) => {
        c.beginPath(); c.moveTo(x, y - ry); c.lineTo(x + rx, y); c.lineTo(x, y + ry); c.lineTo(x - rx, y); c.closePath();
        if (fill) c.fill(); else c.stroke();
    };
    // 四角星钉
    c.fillStyle = paleGold; c.strokeStyle = gold;
    for (const [x, y] of [[55, 55], [W - 55, 55], [55, H - 55], [W - 55, H - 55]]) {
        c.globalAlpha = 0.95; diamond(x, y, 15, 23, true);
        c.fillStyle = P.dark; diamond(x, y, 5, 9, true); c.fillStyle = paleGold;
        c.globalAlpha = 0.66;
        for (let k = 0; k < 4; k++) { c.save(); c.translate(x, y); c.rotate(k * Math.PI / 2 + Math.PI / 4); c.beginPath(); c.moveTo(19, 0); c.lineTo(37, 0); c.stroke(); c.restore(); }
    }

    // 顶部月牙与晨星 / 底部印章
    c.save(); c.translate(W / 2, 218);
    c.globalAlpha = 0.92; c.fillStyle = P.moon; c.beginPath(); c.arc(-7, 5, 43, 0, Math.PI * 2); c.fill();
    c.fillStyle = P.dark; c.beginPath(); c.arc(15, -6, 38, 0, Math.PI * 2); c.fill();
    c.fillStyle = P.pale;
    const tinyStar = (pts, outer, inner, rot) => {
        c.beginPath();
        for (let i = 0; i < pts * 2; i++) { const r = i % 2 ? inner : outer; const a = rot + i * Math.PI / pts; const px = 16 + Math.cos(a) * r, py = -12 + Math.sin(a) * r; if (i === 0) c.moveTo(px, py); else c.lineTo(px, py); }
        c.closePath(); c.fill();
    };
    c.globalAlpha = 1; tinyStar(8, 18, 4.5, 0);
    c.strokeStyle = gold; c.lineWidth = 2;
    for (const dir of [-1, 1]) {
        c.globalAlpha = 0.72; c.beginPath(); c.moveTo(dir * 72, 2); c.quadraticCurveTo(dir * 140, -22, dir * 190, 2); c.stroke();
        c.globalAlpha = 0.55; c.beginPath(); c.arc(dir * 202, 2, 5, 0, Math.PI * 2); c.fillStyle = gold; c.fill();
        c.beginPath(); c.arc(dir * 220, 2, 2.5, 0, Math.PI * 2); c.fill();
    }
    c.restore();

    // 中央星盘 · 十二瓣莲与八方罗盘
    c.save(); c.translate(W / 2, 880);
    c.globalAlpha = 0.86; c.strokeStyle = gold; c.lineWidth = 4.2; c.beginPath(); c.arc(0, 0, 338, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 0.42; c.lineWidth = 1.8; c.beginPath(); c.arc(0, 0, 321, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 0.76; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, 253, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 0.34; c.lineWidth = 1.4; c.beginPath(); c.arc(0, 0, 170, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 72; i++) {
        const a = i * Math.PI / 36, major = i % 6 === 0;
        c.globalAlpha = major ? 0.9 : 0.38; c.strokeStyle = major ? paleGold : gold; c.lineWidth = major ? 3 : 1.3;
        c.beginPath(); c.moveTo(Math.cos(a) * 343, Math.sin(a) * 343); c.lineTo(Math.cos(a) * (major ? 362 : 353), Math.sin(a) * (major ? 362 : 353)); c.stroke();
    }
    // 十二片细长莲瓣，金蓝相间，像珐琅微光
    for (let k = 0; k < 12; k++) {
        c.save(); c.rotate(k * Math.PI / 6);
        c.beginPath(); c.moveTo(0, -76); c.bezierCurveTo(76, -145, 73, -274, 0, -338); c.bezierCurveTo(-73, -274, -76, -145, 0, -76); c.closePath();
        c.fillStyle = k % 2 ? hexToRgba(P.silver,.1) : hexToRgba(P.gold,.085); c.fill();
        c.strokeStyle = k % 2 ? silver : paleGold; c.globalAlpha = k % 2 ? 0.54 : 0.72; c.lineWidth = k % 2 ? 1.7 : 2.2; c.stroke();
        c.beginPath(); c.moveTo(0, -98); c.lineTo(0, -273); c.globalAlpha = 0.26; c.lineWidth = 1.1; c.stroke();
        c.restore();
    }
    for (let k = 0; k < 12; k++) {
        c.save(); c.rotate(k * Math.PI / 6 + Math.PI / 12);
        c.beginPath(); c.moveTo(0, -170); c.quadraticCurveTo(29, -222, 0, -253); c.quadraticCurveTo(-29, -222, 0, -170);
        c.strokeStyle = gold; c.globalAlpha = 0.34; c.lineWidth = 1.6; c.stroke(); c.restore();
    }
    // 八方指针
    const compass = (outer, inner, color, alpha) => {
        c.beginPath();
        for (let i = 0; i < 16; i++) {
            const r = i % 2 ? inner : (i % 4 === 0 ? outer : outer * 0.72);
            const a = i * Math.PI / 8 - Math.PI / 2, x = Math.cos(a) * r, y = Math.sin(a) * r;
            if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.closePath(); c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = 2.3; c.stroke();
    };
    compass(235, 92, paleGold, 0.76); compass(186, 112, silver, 0.42);
    for (let k = 0; k < 8; k++) {
        c.save(); c.rotate(k * Math.PI / 4); c.globalAlpha = k % 2 ? 0.1 : 0.15; c.fillStyle = k % 2 ? silver : paleGold;
        c.beginPath(); c.moveTo(0, -92); c.lineTo(k % 2 ? 20 : 16, -211); c.lineTo(0, -235); c.lineTo(k % 2 ? -20 : -16, -211); c.closePath(); c.fill();
        c.restore();
    }
    // 中心日月经纬盘
    const hub = c.createRadialGradient(-22, -26, 4, 0, 0, 128);
    hub.addColorStop(0, P.hub0); hub.addColorStop(0.62, P.hub1); hub.addColorStop(1, P.hub2);
    c.globalAlpha = 1; c.fillStyle = hub; c.beginPath(); c.arc(0, 0, 132, 0, Math.PI * 2); c.fill();
    c.strokeStyle = paleGold; c.lineWidth = 4.5; c.globalAlpha = 0.94; c.beginPath(); c.arc(0, 0, 128, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = silver; c.lineWidth = 1.6; c.globalAlpha = 0.64; c.beginPath(); c.arc(0, 0, 112, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 0.46; c.lineWidth = 1.3;
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; c.beginPath(); c.moveTo(Math.cos(a) * 113, Math.sin(a) * 113); c.lineTo(Math.cos(a) * (i % 3 === 0 ? 124 : 120), Math.sin(a) * (i % 3 === 0 ? 124 : 120)); c.stroke(); }
    // 金色月牙，深色月影，星子
    c.globalAlpha = 0.97; c.fillStyle = P.moon; c.shadowColor = hexToRgba(P.moon,.6); c.shadowBlur = 22;
    c.beginPath(); c.arc(-9, 6, 62, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
    c.fillStyle = P.dark; c.beginPath(); c.arc(14, -8, 56, 0, Math.PI * 2); c.fill();
    c.fillStyle = P.pale; c.save(); c.translate(19, -10); tinyStar(8, 27, 6.8, -Math.PI / 2); c.restore();
    c.restore();

    // 底部落款。背面从 -Z 方向观看，UV 横向镜像，所以落款预先镜像一次，翻开时才是正字。
    c.save(); c.translate(W, 0); c.scale(-1, 1);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = P.text; c.font = '24px Constantia, Georgia, serif';
    const brand = 'TAROT VISION';
    const spacing = 7.5, total = (brand.length - 1) * spacing;
    c.globalAlpha = 0.72;
    for (let i = 0; i < brand.length; i++) c.fillText(brand[i], W / 2 - total / 2 + i * spacing, 1518);
    c.globalAlpha = 0.55; c.strokeStyle = gold; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(W / 2 - 155, 1518); c.lineTo(W / 2 - 113, 1518); c.moveTo(W / 2 + 113, 1518); c.lineTo(W / 2 + 155, 1518); c.stroke();
    c.globalAlpha = 0.86; diamond(W / 2, 1518, 6, 6, true);
    c.font = '17px Constantia, Georgia, serif'; c.globalAlpha = 0.54;
    c.fillText('A U R U M   ·   M M X X V I', W / 2, 1561);
    c.fillStyle = gold; c.globalAlpha = 0.82;
    diamond(W / 2 - 86, 1561, 4, 4, true); diamond(W / 2 + 86, 1561, 4, 4, true);
    c.restore();
    c.globalAlpha = 1;

    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
}
let backTexture = createBackTexture(SCENE_THEMES[currentScene].back);

// 全息鎏金：普通金线柔和反光，极亮处才泛出虹彩，避免盖掉牌背新纹样。
const HOLO_VERTEX_SHADER = `
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPosition = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
    }
`;
const HOLO_FRAGMENT_SHADER = `
    uniform sampler2D map;
    uniform float uOpacity;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    vec3 spectral(float t) {
        vec3 a = vec3(0.5, 0.5, 0.5);
        vec3 b = vec3(0.5, 0.5, 0.5);
        vec3 c = vec3(1.0, 1.0, 1.0);
        vec3 d = vec3(0.263, 0.416, 0.557);
        return a + b * cos(6.28318 * (c * t + d));
    }
    void main() {
        vec4 texColor = texture2D(map, vUv);
        vec3 viewDir = normalize(vViewPosition);
        vec3 normal = normalize(vNormal);
        float fresnel = abs(dot(viewDir, normal));
        float luminance = dot(texColor.rgb, vec3(0.299, 0.587, 0.114));
        float isGold = smoothstep(0.36, 0.68, luminance);
        vec3 holoColor = spectral(fresnel * 2.2 + vUv.y + vUv.x * 0.35);
        float sheen = isGold * 0.72 * (1.0 - fresnel * 0.55);
        vec3 foil = texColor.rgb + holoColor * 0.17 * sheen;
        vec3 finalColor = mix(texColor.rgb * 0.96, foil, sheen);
        gl_FragColor = vec4(finalColor, uOpacity);
    }
`;

/* =====================================================================
   五、状态机 · 鼠标与手势共用同一套抽牌逻辑
   ===================================================================== */
let isVisionStarted = false;
let sessionPaused = false;
let startHideTimer = null;
let inputMode = 'MOUSE';
let isGrabbing = false;
let isBurning = false;
let drawnCards = [];
let cardMesh = null;
const handTarget = new THREE.Vector3(0, 0, 0);
const revealTarget = new THREE.Vector3(0, 0.55, 1.0);
const scratchTarget = new THREE.Vector3();
let handPresent = false;
let handGestures = { pinching: false, fist: false };
let pointerNx = 0.5, pointerNy = 0.5;
let lastMouseX = null, lastMouseY = null, lastWhisperAt = 0;
let spawnTimer = null, resetTimer = null, toastTimer = null;
let lastHandX = 0.5, lastSwipeTime = 0;
let burningMesh = null, burningStart = 0, burningOriginY = 0, burningOriginRotY = 0, burningOriginRotZ = 0;
const SWIPE_THRESHOLD = 0.08;
const SWIPE_COOLDOWN = 1000;
const FIRM_FIST_HOLD_MS = 520;
const FIRM_FIST_MIN_FRAMES = 5;
const firmFistHold = { start: 0, frames: 0 };
const FOCUS_TIP_DEFAULT = '点击任意处关闭 · 握紧四指并保持约半秒以净化';
const cursorEl = $('hand-cursor');
const readingEl = $('card-display');
const resetBtn = $('reset-btn');
const spreadTrigger = $('spread-trigger');
const focusResetButton = $('focus-reset');

function showToast(message, duration = 3400) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

function updateActionStates() {
    const hasSpread = drawnCards.length > 0;
    resetBtn.disabled = !(hasSpread || isGrabbing) || isBurning;
    resetBtn.classList.toggle('is-busy', isBurning);
    resetBtn.innerHTML = isBurning ? '✦ 净化中…' : '↺ 重新洗牌';
    spreadTrigger.disabled = !hasSpread || isBurning;
    const action = spreadTrigger.querySelector('.spread-action');
    if (action) action.innerText = hasSpread ? ' ▾' : '';
    focusResetButton.disabled = !hasSpread || isBurning;
    focusResetButton.innerText = isBurning ? '✦ 正在燃尽旧牌…' : '✦ 燃尽旧牌 · 重新抽取';
    const deepBtn = $('deep-reading-btn'), guidedBtn = $('guided-reading-btn');
    if (deepBtn) deepBtn.disabled = !hasSpread || isBurning;
    if (guidedBtn) guidedBtn.disabled = !hasSpread || isBurning;
    renderOracleContext();
}

/* ---------- 聚焦视图 ---------- */
function hideFocusView(force = false, silent = false) {
    const view = $('focus-view');
    if (!view.classList.contains('active')) return;
    if (isBurning && !force) return;
    if (!silent) AudioEngine.playFocusClose();
    const container = view.querySelector('.focus-cards-container');
    if (container) {
        container.style.transform = 'translateX(100px) scale(0.9)';
        container.style.opacity = '0';
    }
    setTimeout(() => {
        view.classList.remove('active');
        if (container) { container.style.transform = ''; container.style.opacity = ''; }
    }, 300);
}
window.closeFocusView = () => hideFocusView(false);

window.openFocusView = () => {
    if (isBurning) return;
    const view = $('focus-view');
    if (view.classList.contains('active')) return;
    const box = $('focus-cards-box');
    let contentHtml = '';
    if (drawnCards.length === 0) {
        contentHtml = `<div style="text-align:center; color:#aaa; letter-spacing:2px; animation: breathe 2s infinite;">
            <div style="font-size:3rem; margin-bottom:20px; color:#e9cd7e;">✦</div>
            <div>尚未抽取命运牌</div>
            <div style="font-size:0.8rem; margin-top:10px; opacity:0.72">先翻开一张牌，再双击或握拳将它落定</div>
        </div>`;
    } else {
        const positions = oracleActiveSpread().positions;
        const displayOrder = drawnCards.map((data, i) => ({
            data,
            label: `${String(i + 1).padStart(2, '0')} · ${(positions[i] || {}).en || ''}`
        }));
        contentHtml = displayOrder.map(item => `
            <div class="focus-card-item">
                <img src="${FRONT_URL(item.data.id)}" alt="${item.data.name}" style="transform: ${item.data.isReversed ? 'rotate(180deg)' : 'none'}" onerror="this.onerror=null;this.dataset.fallback='1';this.src=window.__fallbackCardURL('${item.data.id}')">
                <div class="focus-label">${item.label}<br><span style="font-size:12px;color:#fff">${item.data.name}</span></div>
            </div>`).join('');
    }
    box.innerHTML = contentHtml;
    updateActionStates();
    const tipEl = view.querySelector('.focus-tip');
    if (tipEl) { tipEl.innerText = FOCUS_TIP_DEFAULT; tipEl.style.color = ''; tipEl.style.opacity = '1'; }
    view.classList.add('active');
    if (drawnCards.length > 0) AudioEngine.playFocus();
};
window.__fallbackCardURL = (id) => {
    const card = TAROT_DECK.find(c => c.id === id);
    return card ? fallbackFrontURL(card) : '';
};

/* ---------- 三维卡牌 ---------- */
function disposeCardMesh(mesh) {
    if (!mesh) return;
    scene.remove(mesh);
    try { mesh.geometry.dispose(); } catch (_) {}
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach(mat => {
        try {
            if (mat.map && mat.map !== backTexture) mat.map.dispose();
            mat.dispose();
        } catch (_) {}
    });
}

function refreshCardFace(mesh) {
    if (!mesh || !mesh.userData || !mesh.userData.frontMaterial) return;
    const d = mesh.userData, def = CARD_STYLE_DEFS[currentCardStyle] || CARD_STYLE_DEFS.aurum;
    const styledCanvas = drawStyledCardFace(d, d.artSource || d.fallbackRaw, currentCardStyle);
    const tex = new THREE.CanvasTexture(styledCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
    const fm = d.frontMaterial, old = fm.map;
    fm.map = tex;
    fm.roughness = currentCardStyle === 'vellum' ? 0.58 : currentCardStyle === 'lunar' ? 0.32 : 0.4;
    fm.metalness = currentCardStyle === 'vellum' ? 0.06 : currentCardStyle === 'lunar' ? 0.18 : 0.12;
    fm.needsUpdate = true;
    if (old && old !== tex && old !== backTexture) old.dispose();
    const sideColor = new THREE.Color(def.frame).multiplyScalar(currentCardStyle === 'vellum' ? 0.5 : 0.58);
    const mats = mesh.material || [];
    for (let i = 0; i < 4; i++) {
        if (mats[i] && mats[i].color) {
            mats[i].color.copy(sideColor);
            mats[i].metalness = currentCardStyle === 'vellum' ? 0.08 : 0.48;
            mats[i].roughness = currentCardStyle === 'vellum' ? 0.72 : 0.42;
            mats[i].needsUpdate = true;
        }
    }
}

function spawnCard() {
    if (cardMesh || !isVisionStarted) return;
    if (drawnCards.length >= oracleActiveSpread().count) return;
    const available = TAROT_DECK.filter(car => !drawnCards.some(drawn => drawn.id === car.id));
    const pool = available.length > 0 ? available : TAROT_DECK;
    const data = pool[Math.floor(Math.random() * pool.length)];
    const isReversed = Math.random() < 0.5;
    const geometry = new THREE.BoxGeometry(2.8, 4.8, 0.11);
    const def = CARD_STYLE_DEFS[currentCardStyle] || CARD_STYLE_DEFS.aurum;
    const sideColor = new THREE.Color(def.frame).multiplyScalar(currentCardStyle === 'vellum' ? 0.5 : 0.58);
    const side = () => new THREE.MeshStandardMaterial({ color: sideColor.clone(), roughness: currentCardStyle === 'vellum' ? 0.72 : 0.42, metalness: currentCardStyle === 'vellum' ? 0.08 : 0.48 });
    const fallbackRaw = drawFallbackFront({ ...data, isReversed });
    const styledInitial = drawStyledCardFace({ ...data, isReversed }, fallbackRaw, currentCardStyle);
    const initialTexture = new THREE.CanvasTexture(styledInitial);
    initialTexture.colorSpace = THREE.SRGBColorSpace;
    initialTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const frontMaterial = new THREE.MeshStandardMaterial({
        map: initialTexture, roughness: currentCardStyle === 'vellum' ? 0.58 : currentCardStyle === 'lunar' ? 0.32 : 0.4,
        metalness: currentCardStyle === 'vellum' ? 0.06 : currentCardStyle === 'lunar' ? 0.18 : 0.12,
        alphaTest: 0.32, transparent: false
    });
    const holoMaterial = new THREE.ShaderMaterial({
        uniforms: { map: { value: backTexture }, uOpacity: { value: 1 } },
        vertexShader: HOLO_VERTEX_SHADER,
        fragmentShader: HOLO_FRAGMENT_SHADER,
        transparent: true
    });
    const mesh = new THREE.Mesh(geometry, [side(), side(), side(), side(), frontMaterial, holoMaterial]);
    mesh.userData = { ...data, isReversed, artSource: fallbackRaw, fallbackRaw, frontMaterial, holoMaterial };
    mesh.position.set(0, -9, 0);
    mesh.rotation.y = Math.PI;
    scene.add(mesh);
    cardMesh = mesh;
    updateActionStates();

    // 先用即时可用的星象牌面；远程名画到了后重新经过当前风格的画框/色彩/材质合成再换上。
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(FRONT_URL(data.id), tex => {
        if (cardMesh !== mesh) { tex.dispose(); return; }
        mesh.userData.artSource = tex.image;
        refreshCardFace(mesh);
        tex.dispose();
    }, undefined, () => { /* keep procedural face */ });
}

function beginReveal() {
    if (isGrabbing || !cardMesh || isBurning || !isVisionStarted) return;
    isGrabbing = true;
    const d = cardMesh.userData;
    $('c-name').innerText = d.name;
    $('c-orient').innerText = d.isReversed ? '逆位 / REVERSED' : '正位 / UPRIGHT';
    $('c-meaning').innerText = d.isReversed ? d.rev : d.up;
    readingEl.classList.add('visible');
    updateActionStates();
    AudioEngine.playFlip();
}

function commitCard() {
    if (!isGrabbing || !cardMesh || isBurning) return;
    const mesh = cardMesh;
    updateDrawnUI(mesh.userData);
    createAshEffect(mesh);
    scene.remove(mesh);
    disposeCardMesh(mesh);
    cardMesh = null;
    isGrabbing = false;
    readingEl.classList.remove('visible');
    AudioEngine.playCommit();
    updateActionStates();
    clearTimeout(spawnTimer);
    spawnTimer = setTimeout(() => {
        spawnTimer = null;
        if (isVisionStarted && !isBurning && !cardMesh) {
            if (drawnCards.length >= oracleActiveSpread().count) {
                showToast('牌阵已齐：点「✦ 深度解读」或「☾ 引导式解读」继续。', 3400);
            } else spawnCard();
        }
    }, 1500);
}

function scheduleSpawn(delay) {
    clearTimeout(spawnTimer);
    spawnTimer = setTimeout(() => {
        spawnTimer = null;
        if (isVisionStarted && !isBurning && !cardMesh) spawnCard();
    }, delay);
}

/* ---------- 余烬与圣火粒子：使用径向柔光贴图，而不是生硬的方形像素点 ---------- */
const emberGlowTexture = (() => {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
    const g = cv.getContext('2d');
    const halo = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    halo.addColorStop(0, 'rgba(255,255,255,1)');
    halo.addColorStop(0.22, 'rgba(255,247,224,.96)');
    halo.addColorStop(0.55, 'rgba(255,255,255,.32)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
})();

function createAshEffect(originMesh) {
    if (!originMesh) return;
    const count = lowPowerMode ? 850 : 2000;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        pos[i * 3] = originMesh.position.x + (Math.random() - 0.5) * 2.8;
        pos[i * 3 + 1] = originMesh.position.y + (Math.random() - 0.5) * 4.8 - 0.6;
        pos[i * 3 + 2] = originMesh.position.z + (Math.random() - 0.5) * 0.1;
        vel[i * 3] = (Math.random() - 0.5) * 0.05;
        vel[i * 3 + 1] = 0.015 + Math.random() * 0.08;
        vel[i * 3 + 2] = (Math.random() - 0.5) * 0.05;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ size: 0.085, map: emberGlowTexture, color: 0xffe0a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const points = new THREE.Points(geo, mat);
    scene.add(points);
    let lastAshTime = performance.now();
    function animateAsh(now = performance.now()) {
        const dt = clamp((now - lastAshTime) / 1000, 0, 0.05);
        lastAshTime = now;
        const step = dt * 60;
        const positions = points.geometry.attributes.position.array;
        for (let i = 0; i < count; i++) {
            positions[i * 3] += (vel[i * 3] + Math.sin((now * 0.001 + i) * 3.1) * 0.003) * step;
            positions[i * 3 + 1] += vel[i * 3 + 1] * step;
            positions[i * 3 + 2] += vel[i * 3 + 2] * step;
            vel[i * 3 + 1] *= Math.pow(0.992, step);
        }
        points.geometry.attributes.position.needsUpdate = true;
        points.material.opacity *= Math.pow(0.967, step);
        if (points.material.opacity > 0.012) requestAnimationFrame(animateAsh);
        else { scene.remove(points); geo.dispose(); mat.dispose(); }
    }
    requestAnimationFrame(animateAsh);
}

function createSacredFire() {
    const particleCount = lowPowerMode ? 900 : 1700;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const velocities = [];
    const colorGold = new THREE.Color(0xffd36a);
    const colorAmber = new THREE.Color(0xff8a3c);
    const colorViolet = new THREE.Color(0xc49bff);
    for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 26;
        positions[i * 3 + 1] = -12 + Math.random() * 5;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 5;
        colors[i * 3] = colorGold.r; colors[i * 3 + 1] = colorGold.g; colors[i * 3 + 2] = colorGold.b;
        velocities.push({ y: Math.random() * 0.1 + 0.052, x: (Math.random() - 0.5) * 0.02, z: (Math.random() - 0.5) * 0.02, angle: Math.random() * Math.PI * 2 });
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({ size: 0.125, map: emberGlowTexture, vertexColors: true, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });
    const fireSystem = new THREE.Points(geometry, material);
    scene.add(fireSystem);
    let lastFireTime = performance.now(), fireAge = 0;
    function animateFire(now = performance.now()) {
        const dt = clamp((now - lastFireTime) / 1000, 0, 0.05);
        lastFireTime = now;
        fireAge += dt;
        const step = dt * 60;
        const blend = 1 - Math.pow(0.955, step);
        const pos = geometry.attributes.position.array;
        const col = geometry.attributes.color.array;
        for (let i = 0; i < particleCount; i++) {
            const v = velocities[i];
            v.angle += 0.02 * step;
            pos[i * 3] += (Math.cos(v.angle) * 0.047 + v.x) * step;
            pos[i * 3 + 1] += v.y * step;
            pos[i * 3 + 2] += (Math.sin(v.angle) * 0.047 + v.z) * step;
            v.y += 0.0008 * step;
            const height = pos[i * 3 + 1];
            let targetColor = colorGold;
            if (height > -3.5 && height < 2) targetColor = i % 4 === 0 ? colorViolet : colorAmber;
            if (height > 2.6) targetColor = colorGold;
            for (let k = 0; k < 3; k++) col[i * 3 + k] = col[i * 3 + k] * (1 - blend) + (k === 0 ? targetColor.r : k === 1 ? targetColor.g : targetColor.b) * blend;
        }
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
        if (fireAge > 3.45) material.opacity *= Math.pow(0.968, step);
        if (material.opacity > 0.012) requestAnimationFrame(animateFire);
        else { scene.remove(fireSystem); geometry.dispose(); material.dispose(); }
    }
    requestAnimationFrame(animateFire);
}

/* ---------- 牌阵与历史 ---------- */
function renderSlots() {
    const spread = oracleActiveSpread();
    const container = $('drawn-cards-container');
    const group = document.querySelector('.right-panel-group');
    if (group) group.classList.toggle('oracle-wide', spread.count > 1 && spread.count !== 3);
    if (container) {
        container.innerHTML = '';
        for (let i = 0; i < spread.count; i++) {
            const slot = document.createElement('div');
            slot.className = 'drawn-card-slot'; slot.id = 'slot-' + i;
            const tag = document.createElement('div');
            tag.className = 'slot-tag'; tag.innerText = spread.positions[i].label;
            slot.appendChild(tag);
            container.appendChild(slot);
        }
    }
    for (let i = 0; i < spread.count; i++) {
        const slot = $('slot-' + i);
        if (!slot) continue;
        slot.className = 'drawn-card-slot';
        const old = slot.querySelector('img'); if (old) old.remove();
        const tag = document.createElement('div');
        tag.className = 'slot-tag'; tag.innerText = spread.positions[i].label;
        const existingTag = slot.querySelector('.slot-tag'); if (existingTag) existingTag.remove();
        slot.appendChild(tag);
        slot.style.borderColor = ''; slot.style.boxShadow = '';
        const card = drawnCards[i];
        if (!card) continue;
        const img = document.createElement('img');
        img.alt = card.name;
        img.onerror = () => { img.onerror = null; img.dataset.fallback = '1'; img.src = fallbackFrontURL(card); };
        img.src = FRONT_URL(card.id);
        if (card.isReversed) img.style.transform = 'rotate(180deg)';
        slot.insertBefore(img, tag);
        const def = CARD_STYLE_DEFS[currentCardStyle] || CARD_STYLE_DEFS.aurum;
        slot.style.borderColor = def.frame;
        slot.style.boxShadow = `0 0 15px ${def.glow}`;
    }
}

function updateDrawnUI(newData) {
    const spread = oracleActiveSpread();
    drawnCards.push(newData);
    if (drawnCards.length > spread.count) drawnCards.shift();
    renderSlots();
    const log = $('log-list');
    const item = document.createElement('div');
    item.className = 'log-item';
    const pos = spread.positions[Math.min(drawnCards.length - 1, spread.positions.length - 1)];
    item.innerText = `${pos ? pos.label.split(' · ')[0] + ' · ' : ''}${newData.name} · ${newData.isReversed ? '逆位' : '正位'}`;
    log.prepend(item);
    updateActionStates();
}

/* ---------- 光点光标与净化 ---------- */
function updateCursorVisual(x, y, active, mode) {
    if (!active) { cursorEl.style.opacity = '0'; return; }
    cursorEl.style.opacity = '1';
    cursorEl.style.left = `${x * window.innerWidth}px`;
    cursorEl.style.top = `${y * window.innerHeight}px`;
    const rootStyle = getComputedStyle(document.documentElement);
    const goldNow = rootStyle.getPropertyValue('--gold').trim() || '#ffd76a';
    const cursorNow = rootStyle.getPropertyValue('--cursor-color').trim() || '#8bf0d0';
    if (mode === 'GRAB') {
        cursorEl.style.borderColor = goldNow; cursorEl.style.backgroundColor = hexToRgba(goldNow, 0.18);
        cursorEl.style.transform = 'translate(-50%, -50%) scale(0.8)'; cursorEl.style.color = goldNow;
    } else if (mode === 'FIST') {
        cursorEl.style.borderColor = '#ff6b6b'; cursorEl.style.backgroundColor = 'rgba(255, 100, 100, 0.14)';
        cursorEl.style.transform = 'translate(-50%, -50%) scale(1.25)'; cursorEl.style.color = '#ff9d7c';
    } else {
        cursorEl.style.borderColor = cursorNow; cursorEl.style.backgroundColor = hexToRgba(cursorNow, 0.09);
        cursorEl.style.transform = 'translate(-50%, -50%) scale(1)'; cursorEl.style.color = cursorNow;
    }
}

function triggerBurnReset() {
    if (isBurning) return;
    isBurning = true;
    firmFistHold.start = 0; firmFistHold.frames = 0;
    if (inputMode === 'HAND' && isVisionStarted) setModeTag('灵境：净化中…');
    clearTimeout(spawnTimer); spawnTimer = null;
    clearTimeout(resetTimer); resetTimer = null;
    AudioEngine.playBurn();
    createSacredFire();
    updateActionStates();
    const view = $('focus-view');
    const focusActive = view.classList.contains('active');
    const tip = document.querySelector('.focus-tip');
    if (focusActive) {
        document.querySelectorAll('.focus-card-item').forEach(el => el.classList.add('burning'));
        if (tip) tip.style.opacity = '0';
    }
    document.querySelectorAll('.drawn-card-slot').forEach(slot => { if (slot.querySelector('img')) slot.classList.add('purifying'); });
    document.querySelectorAll('.log-item').forEach(el => el.classList.add('purifying'));
    if (cardMesh) {
        const mesh = cardMesh;
        if (isGrabbing || mesh.position.y > -2.2) {
            createAshEffect(mesh);
            burningMesh = mesh;
            burningStart = performance.now();
            burningOriginY = mesh.position.y;
            burningOriginRotY = mesh.rotation.y;
            burningOriginRotZ = mesh.rotation.z;
            (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(mat => {
                mat.transparent = true; mat.opacity = 1;
                if (mat.uniforms && mat.uniforms.uOpacity) mat.uniforms.uOpacity.value = 1;
                if (mat.emissive) { mat.emissive.setHex(0xffb347); mat.emissiveIntensity = 0; }
                mat.needsUpdate = true;
            });
        } else {
            disposeCardMesh(mesh);
        }
        cardMesh = null;
    }
    isGrabbing = false;
    readingEl.classList.remove('visible');
    resetTimer = setTimeout(() => {
        resetTimer = null;
        drawnCards = [];
        $('log-list').innerHTML = '';
        renderSlots();
        isBurning = false;
        if (inputMode === 'HAND' && isVisionStarted) setModeTag(handPresent ? '灵境：已连接' : '灵境：寻印中…');
        hideFocusView(true, true);
        if (tip) { tip.style.opacity = '1'; tip.innerText = FOCUS_TIP_DEFAULT; tip.style.color = ''; }
        updateActionStates();
        AudioEngine.playRebirth();
        handTarget.set(0, 0, 0);
        if (isVisionStarted && !cardMesh) spawnCard();
        showToast('旧牌已化星尘，新的命运正在翻开。', 2800);
    }, 5000);
}

window.requestReset = () => {
    if (isBurning) return;
    if (!drawnCards.length && !isGrabbing) {
        showToast(cardMesh ? '先翻开一张牌，再将它落定。' : '牌阵尚空，先抽取一张命运牌。', 2400);
        return;
    }
    triggerBurnReset();
};

/* ---------- 每帧推进：鼠标与手势都不再依赖事件瞬间完成动画 ---------- */
function updateCardMotion(now) {
    if (!cardMesh || !isVisionStarted || isBurning) return;
    if (!isGrabbing) {
        scratchTarget.set(handTarget.x * 0.3, handTarget.y * 0.3, 0);
        cardMesh.position.lerp(scratchTarget, 0.1);
        cardMesh.rotation.z = handTarget.x * 0.05 + Math.sin(now * 0.002) * 0.05;
        cardMesh.rotation.y = Math.PI + handTarget.x * 0.05;
        if (inputMode === 'HAND' && handPresent && handGestures.pinching && !handGestures.fist) beginReveal();
    } else {
        cardMesh.position.lerp(revealTarget, 0.1);
        cardMesh.rotation.y = THREE.MathUtils.lerp(cardMesh.rotation.y, 0, 0.1);
        const targetZ = cardMesh.userData.isReversed ? Math.PI : 0;
        cardMesh.rotation.z = THREE.MathUtils.lerp(cardMesh.rotation.z, targetZ, 0.1);
        if (inputMode === 'HAND' && handPresent && handGestures.fist) commitCard();
    }
}

/* =====================================================================
   六、鼠标优先 · 手柄式双击确认，不依赖任何外部输入库
   ===================================================================== */
function isUiTarget(target) {
    return target instanceof Element && !!target.closest('button, select, input, #deck-gallery, #start-screen, .gallery-card');
}
function focusIsOpen() { return $('focus-view').classList.contains('active'); }
function galleryIsOpen() { return $('deck-gallery').classList.contains('active'); }
function modalIsOpen() { return !!document.querySelector('.v7-modal.active'); }
function pointerOverlayIsOpen() { return focusIsOpen() || galleryIsOpen() || modalIsOpen(); }

/* V7.2 / V8 demo.2：鼠标模式下，自定义光环只在牌桌画面上使用；进入选项/曲库/鉴赏/
   聚焦/Oracle 弹窗时恢复系统指针（背景、文字、滑杆都能看到鼠标），关闭后自动回牌桌光环。 */
function syncCursorMode() {
    const nativePointer = !isVisionStarted || modalIsOpen() || galleryIsOpen() || (focusIsOpen() && inputMode === 'MOUSE');
    document.body.classList.toggle('native-cursor', nativePointer);
    document.body.style.cursor = nativePointer ? 'default' : 'none';
    if (nativePointer) {
        updateCursorVisual(0, 0, false, 'Hover');
    } else if (inputMode === 'MOUSE') {
        updateCursorVisual(pointerNx, pointerNy, true, isGrabbing ? 'GRAB' : 'Hover');
    }
}

window.addEventListener('mousemove', (e) => {
    if (!isVisionStarted) return;
    pointerNx = clamp(e.clientX / window.innerWidth, 0, 1);
    pointerNy = clamp(e.clientY / window.innerHeight, 0, 1);
    if (inputMode !== 'MOUSE') return;
    if (pointerOverlayIsOpen()) return;
    handTarget.x = (pointerNx - 0.5) * 16;
    handTarget.y = -(pointerNy - 0.5) * 12;
    updateCursorVisual(pointerNx, pointerNy, true, isGrabbing ? 'GRAB' : 'Hover');
    const now = performance.now();
    const moved = lastMouseX === null ? 0 : Math.hypot(e.clientX - lastMouseX, e.clientY - lastMouseY);
    if (moved > 13 && cardMesh && cardMesh.position.y > -1.2 && now - lastWhisperAt > 190 && !isGrabbing && !isBurning) {
        lastWhisperAt = now;
        AudioEngine.playWhisper();
    }
    lastMouseX = e.clientX; lastMouseY = e.clientY;
});

window.addEventListener('mousedown', (e) => {
    if (!isVisionStarted || inputMode !== 'MOUSE' || e.button !== 0) return;
    if (isUiTarget(e.target) || pointerOverlayIsOpen()) return;
    if (isBurning) return;
    beginReveal();
});

window.addEventListener('mouseup', (e) => {
    if (!isVisionStarted || inputMode !== 'MOUSE' || isUiTarget(e.target) || pointerOverlayIsOpen()) return;
    updateCursorVisual(pointerNx, pointerNy, true, isGrabbing ? 'GRAB' : 'Hover');
});

window.addEventListener('dblclick', (e) => {
    if (!isVisionStarted || inputMode !== 'MOUSE') return;
    if (isUiTarget(e.target) || pointerOverlayIsOpen()) return;
    if (isGrabbing && !isBurning) commitCard();
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

/* =====================================================================
   七、可选的手势增强 · MediaPipe 只在用户主动启用时按需下载
   默认核心不需要它；加载失败、拒绝摄像头或超时均自动回落鼠标模式。
   ===================================================================== */
const HAND_MIRRORS = [
    { label: 'unpkg', script: 'https://unpkg.com/@mediapipe/hands@0.4.1675469240/hands.js', base: 'https://unpkg.com/@mediapipe/hands@0.4.1675469240' },
    { label: 'gcore', script: 'https://gcore.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/hands.js', base: 'https://gcore.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240' },
    { label: 'fastly', script: 'https://fastly.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/hands.js', base: 'https://fastly.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240' }
];
let hands = null;
let activeMirror = null;
let handStream = null;
let handLoading = false;
let handLibraryPromise = null;
let handSession = 0;
let handWatchdog = null;
let handHasFrames = false;

function loadScriptWithTimeout(url, timeout = 16000) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        let settled = false;
        const timer = setTimeout(() => {
            if (settled) return;
            settled = true; script.remove(); reject(new Error('SCRIPT_TIMEOUT'));
        }, timeout);
        script.src = url; script.async = true; script.crossOrigin = 'anonymous';
        script.onload = () => {
            if (settled) return;
            settled = true; clearTimeout(timer); resolve();
        };
        script.onerror = () => {
            if (settled) return;
            settled = true; clearTimeout(timer); script.remove(); reject(new Error('SCRIPT_NETWORK'));
        };
        document.head.appendChild(script);
    });
}

async function ensureHandsLibrary() {
    if (typeof window.Hands === 'function') return window.Hands;
    if (handLibraryPromise) return handLibraryPromise;
    handLibraryPromise = (async () => {
        let lastError = null;
        for (const mirror of HAND_MIRRORS) {
            try {
                await loadScriptWithTimeout(mirror.script);
                if (typeof window.Hands === 'function') { activeMirror = mirror; return window.Hands; }
                lastError = new Error('SCRIPT_EMPTY');
            } catch (err) { lastError = err; }
        }
        throw lastError || new Error('HANDS_UNAVAILABLE');
    })();
    try { return await handLibraryPromise; }
    catch (err) { handLibraryPromise = null; throw err; }
}

function handErrorMessage(err) {
    const name = err && err.name;
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') return '未获得摄像头权限，已继续使用鼠标模式。';
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return '没有找到可用摄像头，已继续使用鼠标模式。';
    if (name === 'NotReadableError' || name === 'TrackStartError') return '摄像头可能正被其他程序占用，已继续使用鼠标模式。';
    if (name === 'SecurityError') return '当前环境不允许使用摄像头，已继续使用鼠标模式。';
    if (err && /SCRIPT_|HANDS_/.test(err.message || '')) return '手势模块暂时无法按需加载，已继续使用鼠标模式。';
    return '手势追踪未能启用，已继续使用鼠标模式。';
}

function setModeTag(text) { $('mode-tag').innerText = text; }

function updateInputToggle() {
    const btn = $('input-toggle');
    if (handLoading) {
        btn.innerText = '◌ 正在按需请灵…（点击取消）';
        btn.style.color = '#f4dfa2'; btn.style.borderColor = 'rgba(244,223,162,.55)';
    } else if (inputMode === 'HAND') {
        btn.innerText = '↩ 返回鼠标模式';
        btn.style.color = '#e4bf68'; btn.style.borderColor = 'rgba(228,191,104,.45)';
    } else {
        btn.innerText = '✋ 开启手势追踪（可选）';
        btn.style.color = '#aaa'; btn.style.borderColor = '#444';
    }
}

function stopCameraStream() {
    if (handStream) { try { handStream.getTracks().forEach(t => t.stop()); } catch (_) {} handStream = null; }
    const video = $('v-preview');
    try { video.pause(); } catch (_) {}
    video.srcObject = null;
    $('cam-container').classList.add('hidden');
    $('cam-toggle').classList.remove('active');
    const overlay = $('hand-overlay'); if (overlay) overlay.getContext('2d').clearRect(0, 0, overlay.width, overlay.height);
}

const HAND_OVERLAY_LINKS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function drawHandOverlay(lm, color) {
    const canvas = $('hand-overlay'); if (!canvas) return;
    const ctx = canvas.getContext('2d'); const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!lm) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 2.4; ctx.strokeStyle = color || '#8bf0d0';
    for (const [a, b] of HAND_OVERLAY_LINKS) {
        ctx.beginPath(); ctx.moveTo(lm[a].x * w, lm[a].y * h); ctx.lineTo(lm[b].x * w, lm[b].y * h); ctx.stroke();
    }
    for (let i = 0; i < 21; i++) {
        const tip = [4, 8, 12, 16, 20].includes(i);
        ctx.beginPath(); ctx.arc(lm[i].x * w, lm[i].y * h, tip ? 4.2 : 2.3, 0, Math.PI * 2);
        ctx.fillStyle = tip ? '#fff3c4' : color || '#8bf0d0'; ctx.fill();
    }
}

function stopGestureMode(message) {
    handSession++;
    clearTimeout(handWatchdog); handWatchdog = null;
    stopCameraStream();
    handLoading = false;
    handPresent = false;
    handGestures = { pinching: false, fist: false };
    firmFistHold.start = 0; firmFistHold.frames = 0;
    inputMode = 'MOUSE';
    handTarget.x = (pointerNx - 0.5) * 16;
    handTarget.y = -(pointerNy - 0.5) * 12;
    if (!isBurning) setModeTag('鼠标模式 · 已就绪');
    updateInputToggle();
    syncCursorMode();
    if (message) showToast(message, 4600);
}

// 净化专用的“实握拳”：食指、中指、无名指、小指全部从 PIP 折回掌心，且四指指尖收成一团。
// 原有较宽松的 isFist 只继续服务普通抽牌/落定；销毁是强仪式动作，必须明显握紧并保持约半秒。
function isFirmClenchedFist(lm) {
    if (!lm || lm.length < 21) return false;
    const fingers = [[6, 8], [10, 12], [14, 16], [18, 20]]; // PIP, TIP
    const margin = 0.006;
    for (const [pip, tip] of fingers) {
        if (!(lm[tip].y > lm[pip].y + margin)) return false;
    }
    const palm = {
        x: (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5,
        y: (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5
    };
    const palmWidth = Math.hypot(lm[5].x - lm[17].x, lm[5].y - lm[17].y);
    if (!(palmWidth > 0.0001)) return false;
    // 握紧时四个指尖都应缩到掌心附近；只是把手指垂下来不会满足。
    return fingers.every(([, tip]) => Math.hypot(lm[tip].x - palm.x, lm[tip].y - palm.y) < palmWidth * 1.12);
}

function onHandResults(results) {
    if (inputMode !== 'HAND' || !isVisionStarted) return;
    const landmarks = results && results.multiHandLandmarks && results.multiHandLandmarks[0];
    if (!landmarks) {
        handPresent = false;
        handGestures = { pinching: false, fist: false };
        firmFistHold.start = 0; firmFistHold.frames = 0;
        drawHandOverlay(null);
        lastHandX = 0.5;
        if (!isBurning) setModeTag('灵境：寻印中…');
        updateCursorVisual(0, 0, false, 'Hover');
        return;
    }
    handPresent = true;
    if (!isBurning) setModeTag('灵境：已连接');
    const lm = landmarks;
    const cursorX = 1 - lm[9].x;
    const cursorY = lm[9].y;
    const prevX = lastHandX;
    const isPinching = Math.hypot(lm[8].x - lm[4].x, lm[8].y - lm[4].y) < 0.06;
    const isFist = lm[12].y > lm[9].y && lm[20].y > lm[17].y;
    const firmFist = isFirmClenchedFist(lm);
    drawHandOverlay(lm, firmFist ? '#ffc675' : isPinching ? '#ffe07a' : isFist ? '#ffad8f' : '#8bf0d0');
    const activeFocus = focusIsOpen();
    const now = Date.now();
    if (now - lastSwipeTime > SWIPE_COOLDOWN && !isBurning) {
        const deltaX = cursorX - lastHandX;
        if (!activeFocus && deltaX < -SWIPE_THRESHOLD && lastHandX > 0.4) {
            window.openFocusView(); lastSwipeTime = now;
        } else if (activeFocus && deltaX > SWIPE_THRESHOLD) {
            firmFistHold.start = 0; firmFistHold.frames = 0;
            hideFocusView(false); lastSwipeTime = now;
        }
    }
    lastHandX = cursorX;
    if (focusIsOpen()) {
        const focusTipEl = document.querySelector('.focus-tip');
        if (isBurning) {
            firmFistHold.start = 0; firmFistHold.frames = 0;
            updateCursorVisual(cursorX, cursorY, true, 'Hover');
            return;
        }
        if (firmFist) {
            if (!firmFistHold.start) { firmFistHold.start = now; firmFistHold.frames = 0; }
            firmFistHold.frames++;
            const held = now - firmFistHold.start;
            if (held >= FIRM_FIST_HOLD_MS && firmFistHold.frames >= FIRM_FIST_MIN_FRAMES) {
                firmFistHold.start = 0; firmFistHold.frames = 0;
                triggerBurnReset();
                setModeTag('灵境：净化中…');
                updateCursorVisual(cursorX, cursorY, true, 'FIST');
            } else {
                const pct = Math.min(99, Math.round(held / FIRM_FIST_HOLD_MS * 100));
                setModeTag(`灵境：保持握紧… ${pct}%`);
                if (focusTipEl) { focusTipEl.innerText = `握紧并保持… ${pct}%`; focusTipEl.style.color = '#ffe0a0'; }
                updateCursorVisual(cursorX, cursorY, true, 'FIST');
            }
        } else {
            firmFistHold.start = 0; firmFistHold.frames = 0;
            setModeTag(isFist ? '灵境：请再握紧一些…' : '灵境：已连接');
            if (focusTipEl) {
                focusTipEl.innerText = isFist ? '还没握紧：四指全部收拢，再保持片刻' : FOCUS_TIP_DEFAULT;
                focusTipEl.style.color = isFist ? '#ffc09b' : '';
            }
            updateCursorVisual(cursorX, cursorY, true, 'Hover');
        }
        return;
    }
    firmFistHold.start = 0; firmFistHold.frames = 0;
    handTarget.set((cursorX - 0.5) * 16, (cursorY - 0.5) * -12, 0);
    handGestures.pinching = isPinching;
    handGestures.fist = isFist;
    const cursorMode = isGrabbing ? 'GRAB' : isFist ? 'FIST' : isPinching ? 'GRAB' : 'Hover';
    updateCursorVisual(cursorX, cursorY, true, cursorMode);
    if (!isGrabbing && cardMesh && cardMesh.position.y > -1.2 && Math.abs(cursorX - prevX) > 0.006) {
        const t = performance.now();
        if (t - lastWhisperAt > 260 && Math.random() < 0.38) { lastWhisperAt = t; AudioEngine.playWhisper(); }
    }
}

async function handFrameLoop(session) {
    if (session !== handSession || inputMode !== 'HAND' || !handStream || !hands) return;
    try {
        await hands.send({ image: $('v-preview') });
        if (session !== handSession || inputMode !== 'HAND' || !handStream) return;
        if (!handHasFrames) {
            handHasFrames = true;
            clearTimeout(handWatchdog); handWatchdog = null;
            if (!handPresent && !isBurning) setModeTag('灵境：寻印中…');
        }
    } catch (err) {
        if (session === handSession) {
            console.warn('手势推理中断:', err);
            stopGestureMode('手势识别暂时不可用，已切回鼠标模式。');
        }
        return;
    }
    if (session === handSession && inputMode === 'HAND' && handStream) requestAnimationFrame(() => handFrameLoop(session));
}

async function startGestureMode() {
    if (handLoading || inputMode === 'HAND') return;
    const session = ++handSession;
    handLoading = true;
    updateInputToggle();
    setModeTag('✧ 正在请手部星灵降临…');
    showToast('手势模块正在按需加载；在此期间鼠标照常可用。', 3600);
    try {
        const HandsCtor = await ensureHandsLibrary();
        if (session !== handSession) return;
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
            const err = new Error('NO_MEDIA_API'); err.name = 'SecurityError'; throw err;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
            audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }
        });
        if (session !== handSession) { stream.getTracks().forEach(t => t.stop()); return; }
        handStream = stream;
        const video = $('v-preview');
        video.srcObject = stream;
        $('cam-container').classList.remove('hidden');
        $('cam-toggle').classList.add('active');
        try { await video.play(); } catch (_) {}
        if (session !== handSession) { stopCameraStream(); return; }
        if (!hands) {
            const mirror = activeMirror || HAND_MIRRORS[0];
            hands = new HandsCtor({ locateFile: (file) => `${mirror.base}/${file}` });
            hands.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.7, minTrackingConfidence: 0.7 });
            hands.onResults(onHandResults);
        }
        if (session !== handSession) return;
        inputMode = 'HAND';
        syncCursorMode();
        handLoading = false;
        handPresent = false;
        handHasFrames = false;
        handGestures = { pinching: false, fist: false };
        firmFistHold.start = 0; firmFistHold.frames = 0;
        handTarget.set(0, 0, 0);
        updateCursorVisual(0, 0, false, 'Hover');
        lastHandX = 0.5; lastSwipeTime = 0;
        $('cam-container').classList.remove('hidden');
        setModeTag('灵境：寻印中…');
        updateInputToggle();
        showToast('手势灵境已开启：悬浮移牌，捏合翻牌，握拳落定。', 4200);
        handWatchdog = setTimeout(() => {
            if (session === handSession && inputMode === 'HAND' && !handHasFrames) {
                stopGestureMode('手势模型首次加载超时，已切回鼠标模式；可稍后重试。');
            }
        }, 35000);
        requestAnimationFrame(() => handFrameLoop(session));
    } catch (err) {
        if (session !== handSession) return;
        stopCameraStream();
        handLoading = false;
        inputMode = 'MOUSE';
        if (!isBurning) setModeTag('鼠标模式 · 已就绪');
        updateInputToggle();
        syncCursorMode();
        showToast(handErrorMessage(err), 4800);
        console.warn('手势模式未启用:', err);
    }
}

window.switchInput = () => {
    if (!isVisionStarted) return;
    if (handLoading || inputMode === 'HAND') {
        stopGestureMode(handLoading ? '已取消手势加载，鼠标模式照常可用。' : '已切回鼠标模式。');
    } else {
        AudioEngine.init();
        startGestureMode();
    }
};

window.toggleCamera = () => {
    if (inputMode !== 'HAND' || !handStream) return;
    $('cam-container').classList.toggle('hidden');
};

/* =====================================================================
   V7 · 四境场景 / 四款牌面装帧的即时切换与记忆
   ===================================================================== */
function refreshBackTexture() {
    const old = backTexture;
    backTexture = createBackTexture(SCENE_THEMES[currentScene].back);
    for (const mesh of [cardMesh, burningMesh]) {
        if (!mesh || !mesh.material) continue;
        const holo = Array.isArray(mesh.material) ? mesh.material[5] : null;
        if (holo && holo.uniforms && holo.uniforms.map) { holo.uniforms.map.value = backTexture; holo.needsUpdate = true; }
    }
    if (old && old !== backTexture) { try { old.dispose(); } catch (_) {} }
}

function updateAppearanceUI() {
    document.querySelectorAll('.scene-opt').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.scene === currentScene)));
    document.querySelectorAll('.deck-opt').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.style === currentCardStyle)));
    const modal = $('appearance-modal');
    if (modal) modal.dataset.scene = currentScene, modal.dataset.style = currentCardStyle;
    updateComfortUI();
}

function updateComfortUI() {
    document.documentElement.classList.toggle('low-power', lowPowerMode);
    document.documentElement.classList.toggle('reduced-motion', reducedMotion);
    const lp = $('pref-lowpower'), rm = $('pref-motion');
    if (lp) { lp.setAttribute('aria-pressed', String(lowPowerMode)); lp.innerText = '◐ 省电性能模式：' + (lowPowerMode ? '开' : '关'); }
    if (rm) { rm.setAttribute('aria-pressed', String(reducedMotion)); rm.innerText = '◌ 减少动态效果：' + (reducedMotion ? '开' : '关'); }
}

function applyComfort({ persist = false, silent = false } = {}) {
    if (persist) {
        writeVisualSetting('tarotVision.lowPower', lowPowerMode ? '1' : '0');
        writeVisualSetting('tarotVision.reducedMotion', reducedMotion ? '1' : '0');
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPowerMode ? 1 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    updateComfortUI();
    if (!silent) showToast(`体验偏好已更新：省电模式${lowPowerMode ? '开' : '关'} · 减少动态效果${reducedMotion ? '开' : '关'}`, 2300);
}

window.togglePerformanceMode = () => { lowPowerMode = !lowPowerMode; applyComfort({ persist: true }); };
window.toggleReducedMotion = () => { reducedMotion = !reducedMotion; applyComfort({ persist: true }); };

function applyScene(id, { persist = true, silent = false, skipBack = false } = {}) {
    if (!SCENE_THEMES[id]) return;
    currentScene = id;
    document.documentElement.dataset.scene = id;
    if (persist) writeVisualSetting('tarotVision.scene', id);
    if (!skipBack) refreshBackTexture();
    updateAppearanceUI();
    if (isVisionStarted && inputMode === 'MOUSE') updateCursorVisual(pointerNx, pointerNy, !focusIsOpen(), isGrabbing ? 'GRAB' : 'Hover');
    if (!silent) showToast(`灵境换景 · ${SCENE_THEMES[id].name}（${SCENE_THEMES[id].tagline}）`, 2500);
}

function applyCardStyle(id, { persist = true, silent = false, skipRender = false } = {}) {
    if (!CARD_STYLE_DEFS[id]) return;
    currentCardStyle = id;
    document.documentElement.dataset.cardStyle = id;
    if (persist) writeVisualSetting('tarotVision.cardStyle', id);
    if (cardMesh) refreshCardFace(cardMesh);
    if (!skipRender) {
        // 已经落成兜底图的缩略图需要按新装帧重新烘焙；远程原画由 CSS 滤镜/边框即时换装。
        document.querySelectorAll('img[data-fallback]').forEach(img => {
            const name = (img.alt || '').replace(' 塔罗牌', '');
            const card = TAROT_DECK.find(item => item.name === name);
            if (card) img.src = fallbackFrontURL(card);
        });
        if (drawnCards.length) renderSlots();
    }
    updateAppearanceUI();
    if (!silent) showToast(`牌面已换上 · ${CARD_STYLE_DEFS[id].label}（${CARD_STYLE_DEFS[id].hint}）`, 2500);
}

window.openAppearance = () => {
    const modal = $('appearance-modal');
    updateAppearanceUI();
    modal.classList.add('active'); modal.setAttribute('aria-hidden', 'false');
};
window.closeAppearance = () => {
    const modal = $('appearance-modal');
    modal.classList.remove('active'); modal.setAttribute('aria-hidden', 'true');
};
window.applyScene = applyScene;
window.applyCardStyle = applyCardStyle;

/* =====================================================================
   八、启动 / 收尾
   ===================================================================== */
window.enterVision = () => {
    if (isVisionStarted) return;
    const wasPaused = sessionPaused;
    sessionPaused = false;
    const ctx = AudioEngine.init();
    AudioEngine.setVolumes($('vol-bgm').value, $('vol-sfx').value);
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    const mode = $('bgm-select').value;
    if (wasPaused) {
        if (mode === 'library') Playlist.resumeAfterHome();
        else AudioEngine.resume();
    } else {
        activateBgmMode(mode, false).catch(() => {});
    }

    isVisionStarted = true;
    inputMode = 'MOUSE';
    handTarget.set(0, 0, 0);
    pointerNx = 0.5; pointerNy = 0.5;
    const startScreen = $('start-screen');
    clearTimeout(startHideTimer); startHideTimer = null;
    startScreen.classList.add('hidden');
    $('ui-layer').classList.add('active');
    $('end-session-btn').hidden = true;
    $('start-btn').innerText = '开启灵视';
    syncCursorMode();
    setModeTag('鼠标模式 · 已就绪');
    updateInputToggle();
    updateActionStates();
    spawnCard();
    startHideTimer = setTimeout(() => { $('start-screen').style.display = 'none'; startHideTimer = null; }, 1500);
};

window.returnHome = () => {
    if (!isVisionStarted) return;
    if (isBurning) { showToast('牌阵正在净化，请稍候片刻再返回主页。', 2400); return; }
    window.closeAppearance();
    window.closeAudioLibrary();
    if (focusIsOpen()) hideFocusView(true, true);
    if (inputMode === 'HAND' || handLoading) stopGestureMode();
    Playlist.pauseForHome();
    AudioEngine.pause();
    sessionPaused = true;
    isVisionStarted = false;
    $('ui-layer').classList.remove('active');
    syncCursorMode();
    const startScreen = $('start-screen');
    clearTimeout(startHideTimer); startHideTimer = null;
    startScreen.style.display = 'flex';
    void startScreen.offsetWidth;
    startScreen.classList.remove('hidden');
    $('start-btn').innerText = '继续灵视';
    $('end-session-btn').hidden = false;
    updateBgmStatus($('bgm-select').value);
    showToast('已回到主页：摄像头与背景音乐已暂停，牌局进度已保留。', 3400);
};

window.endSession = () => {
    if (isBurning) { showToast('牌阵正在净化，请稍候片刻。', 2200); return; }
    window.closeAppearance();
    window.closeAudioLibrary();
    if (focusIsOpen()) hideFocusView(true, true);
    clearTimeout(spawnTimer); spawnTimer = null;
    if (burningMesh) { disposeCardMesh(burningMesh); burningMesh = null; }
    if (cardMesh) { disposeCardMesh(cardMesh); cardMesh = null; }
    drawnCards = [];
    $('log-list').innerHTML = '';
    renderSlots();
    readingEl.classList.remove('visible');
    isGrabbing = false;
    firmFistHold.start = 0; firmFistHold.frames = 0;
    if (AudioEngine.bgmMode !== 'library') AudioEngine.stopBgm();
    Playlist.suspendForSwitch();
    AudioEngine.pause();
    sessionPaused = false;
    $('start-btn').innerText = '开启灵视';
    $('end-session-btn').hidden = true;
    updateActionStates();
    showToast('本次牌局已结束；下次开启将是全新的牌阵。', 2800);
};

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

document.addEventListener('keydown', (e) => {
    const typing = e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]');
    if (typing) return;
    if ((e.key === 'h' || e.key === 'H') && isVisionStarted && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (document.querySelector('.v7-modal.active')) return;
        e.preventDefault(); window.returnHome(); return;
    }
    if (e.key !== 'Escape') return;
    if ($('appearance-modal').classList.contains('active')) { window.closeAppearance(); return; }
    if ($('audio-modal').classList.contains('active')) { window.closeAudioLibrary(); return; }
    if (galleryIsOpen()) { $('deck-gallery').classList.remove('active'); return; }
    if (focusIsOpen() && !isBurning) hideFocusView(false);
});

document.addEventListener('visibilitychange', () => {
    if (!AudioEngine.ctx) return;
    if (document.hidden) { Playlist.pauseForHidden(); AudioEngine.pause(); }
    else if (!sessionPaused) { AudioEngine.resume(); Playlist.resumeAfterHidden(); }
});

window.addEventListener('beforeunload', () => {
    clearTimeout(spawnTimer); clearTimeout(resetTimer); clearTimeout(toastTimer); clearTimeout(handWatchdog);
    clearTimeout(Playlist._confirmTimer);
    try { Playlist.saveState(true); } catch (_) {}
    if (handStream) { try { handStream.getTracks().forEach(t => t.stop()); } catch (_) {} }
});

applyScene(currentScene, { persist: false, silent: true, skipBack: true });
applyCardStyle(currentCardStyle, { persist: false, silent: true, skipRender: true });
applyComfort({ persist: false, silent: true });
$('bgm-select').value = readVisualSetting('tarotVision.bgmMode', 'temple', ['temple', 'moon', 'dawn', 'library', 'silence']);
updateActionStates();

function updateBurningMesh(now) {
    if (!burningMesh) return;
    const elapsed = Math.max(0, (now - burningStart) / 1000);
    const k = clamp(elapsed / 2.8, 0, 1);
    const eased = k * k * (3 - 2 * k);
    burningMesh.position.y = burningOriginY + eased * 1.05;
    burningMesh.position.x += (0 - burningMesh.position.x) * 0.028;
    burningMesh.rotation.y = burningOriginRotY + eased * 0.2;
    burningMesh.rotation.z = burningOriginRotZ + Math.sin(k * Math.PI) * 0.045;
    burningMesh.scale.setScalar(1 + eased * 0.085);
    const fade = Math.max(0, 1 - Math.pow(k, 1.65));
    (Array.isArray(burningMesh.material) ? burningMesh.material : [burningMesh.material]).forEach(mat => {
        if (mat.uniforms && mat.uniforms.uOpacity) mat.uniforms.uOpacity.value = fade;
        else mat.opacity = fade;
        if (mat.emissive) mat.emissiveIntensity = Math.sin(Math.min(1, k * 2.2) * Math.PI) * 0.24;
    });
    if (k >= 1) {
        disposeCardMesh(burningMesh);
        burningMesh = null;
    }
}

function animate(now) {
    requestAnimationFrame(animate);
    const audioVal = updateAudioViz();
    spot.intensity = 36 + (audioVal / 255) * 46;
    updateCardMotion(now);
    updateBurningMesh(now);
    renderer.render(scene, camera);
}
requestAnimationFrame(animate);

/* =====================================================================
   V8 EXPERIMENT · ORACLE LAB
   以下四组能力仅存在于实验分支/预发布 demo，可整体舍弃而不影响 V7.1 稳定版。
   1) 牌阵与提问  2) 深度解读  3) 引导式解读  4) 可选离线牌面包
   ===================================================================== */
function escHtml(value) { return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
function oracleActiveSpread() { return ORACLE_SPREADS[oracleState.spreadId] || ORACLE_SPREADS.thread; }
function dismissToast() { const el = $('toast'); if (el) el.classList.remove('show'); clearTimeout(toastTimer); }
function renderOracleContext() {
    const spread = oracleActiveSpread();
    const focus = ORACLE_FOCUS[oracleState.focus] || ORACLE_FOCUS.general;
    const q = oracleState.question.trim();
    const plain = `${spread.name} ${drawnCards.length}/${spread.count} · ${focus.label} · ${q ? '提问：' + q : '未填写提问'}`;
    const summary = $('oracle-summary'); if (summary) summary.textContent = plain;
    const ctx = $('oracle-context');
    if (ctx) ctx.innerHTML = `<b>${escHtml(spread.name)}</b> ${drawnCards.length}/${spread.count} · ${escHtml(focus.label)}<br>${q ? '提问：' + escHtml(q) : '尚未填写提问 · 在主页「牌阵与提问」设置'}`;
}

/* ---------- 1) 牌阵与提问 ---------- */
let oracleDraft = { ...oracleState };
function renderOracleSpreads() {
    const grid = $('oracle-spread-grid'); if (!grid) return;
    grid.innerHTML = Object.values(ORACLE_SPREADS).map(sp => `
        <button type="button" class="oracle-spread-opt${oracleDraft.spreadId === sp.id ? ' active' : ''}" data-spread="${sp.id}" role="radio" aria-checked="${oracleDraft.spreadId === sp.id}">
            <span class="os-top"><strong>${escHtml(sp.name)}</strong><span class="os-count">${sp.count} 张</span></span>
            <small>${escHtml(sp.en)} · ${escHtml(sp.desc)}</small>
            <span class="os-pos">${sp.positions.map(p => escHtml(p.label)).join(' → ')}</span>
        </button>`).join('');
    grid.querySelectorAll('.oracle-spread-opt').forEach(btn => btn.addEventListener('click', () => {
        oracleDraft.spreadId = btn.dataset.spread;
        renderOracleSpreads(); updateOracleDraftHint();
    }));
}
function updateOracleDraftHint() {
    const hint = $('oracle-save-hint'); if (!hint) return;
    const changed = oracleDraft.spreadId !== oracleState.spreadId;
    if ((drawnCards.length > 0 || isGrabbing) && changed) hint.textContent = '当前牌局已有牌落定或正在翻牌：可以修改提问与侧重；若想换牌阵，请先回到主页「结束本次牌局」。';
    else if (isVisionStarted && changed) hint.textContent = '新牌阵会在应用后立即生效，尚未落定的牌会保留。';
    else if (drawnCards.length > 0) hint.textContent = '牌阵保持不变时，可直接更新提问与侧重点，已抽出的牌不会重置。';
    else hint.textContent = '';
}
window.openOracleSetup = () => {
    dismissToast();
    oracleDraft = { ...oracleState };
    $('oracle-question-input').value = oracleDraft.question;
    $('oracle-focus-select').value = oracleDraft.focus;
    renderOracleSpreads(); updateOracleDraftHint();
    $('oracle-modal').classList.add('active'); $('oracle-modal').setAttribute('aria-hidden', 'false');
};
window.closeOracleSetup = () => { $('oracle-modal').classList.remove('active'); $('oracle-modal').setAttribute('aria-hidden', 'true'); };
window.saveOracleSetup = () => {
    const spreadChanged = oracleDraft.spreadId !== oracleState.spreadId;
    if ((drawnCards.length > 0 || isGrabbing) && spreadChanged) { updateOracleDraftHint(); showToast('请先回到主页「结束本次牌局」，再更换牌阵。', 3600); return; }
    oracleDraft.question = $('oracle-question-input').value.trim().slice(0, 160);
    oracleDraft.focus = ORACLE_FOCUS[$('oracle-focus-select').value] ? $('oracle-focus-select').value : 'general';
    oracleState = { ...oracleDraft };
    try { localStorage.setItem(ORACLE_STORAGE_KEY, JSON.stringify(oracleState)); } catch (_) {}
    window.closeOracleSetup();
    if (spreadChanged) { renderSlots(); updateActionStates(); }
    renderOracleContext();
    const sp = oracleActiveSpread();
    showToast(`已应用：${sp.name}（${sp.count} 张） · ${ORACLE_FOCUS[oracleState.focus].label}${oracleState.question ? ' · 提问已记录' : ''}`, 3200);
};

/* ---------- 2) 深度解读：位置 × 牌义 × 元素/阶段 × 侧重 × 跨牌综合 ---------- */
const ORACLE_SUIT_LENS = {
    major: { element: '灵', name: '大阿卡纳', stage: '大阿卡纳属于原型与人生课题层，往往不只是眼前的小事，而是会反复出现的成长主题。它像一面放大镜，邀请你看见更大的阶段。' },
    wands: { element: '火', name: '权杖', stage: '权杖属火，落在意志、行动、创造与热望上。它不只问“想不想”，更追问“愿不愿意持续做、如何把火用在正确的地方”。' },
    cups: { element: '水', name: '圣杯', stage: '圣杯属水，落在情感、关系、直觉与内在滋养上。它关注感受如何流动，哪些需要被承认，以及你是否把情绪当作信息而不是命令。' },
    swords: { element: '风', name: '宝剑', stage: '宝剑属风，落在思考、语言、判断与真相上。它提醒你看清念头与叙事，分辨事实和臆测，并用更清晰的方式表达。' },
    pentacles: { element: '土', name: '星币', stage: '星币属土，落在资源、身体、时间、金钱与可落地的成果上。它关心可持续的节奏：今天播下什么，明天能收获什么。' }
};
const ORACLE_RANK_PHASE = [
    '', '这是周期的起点，像刚点亮的火种：重要的是允许开始，而不是立刻做到完美。',
    '呈现两种力量的对照与校准：合作、平衡或做出取舍是关键词。',
    '从单点走向协作与初步成形：把想法表达出来，接受反馈，让它长成雏形。',
    '结构趋于稳定，也可能因为太习惯而停滞：在安全与停滞之间留一道缝。',
    '出现摩擦、失落或争夺：冲突并不等于失败，它在暴露需要调整的边界。',
    '经历波折后的回流与修复：重新建立秩序，允许支持进入。',
    '来到复盘与筛选的节点：有些东西该留下，有些该放手，诚实评估比盲目前进更重要。',
    '行动加快，进入练习、专注与持续推进的阶段：速度与耐心同样重要。',
    '接近阶段的成熟与收获，也伴随临界压力：你已经比以为的更有准备。',
    '一个周期走到完成与交接：承认成果，也允许旧结构结束。',
    '像信使或学徒，以好奇开始新的学习：保持可塑，不必装作全知。',
    '行动与追寻的能量加速：有方向地投入，但也留意是否只顾冲刺而忽略感受。',
    '把经验内化为滋养与洞察：温柔、共情、承载，需要先照顾自己。',
    '对领域有成熟的掌握与担当：以原则和远见带领，而不是用控制换取安全感。'
];
const ORACLE_FOCUS_SENTENCE = {
    general: (w, rev) => `综合来看，「${w}」是你此刻理解处境的入口：它既可能是正在发生的主题，也可能是你被邀请去练习的能力。${rev ? '先承认哪里不顺畅，再决定要不要调整方向。' : '留意它已经在哪些小事上给你正向反馈，并想想要如何把它带到更需要的地方。'}`,
    love: (w, rev) => `放回关系里，「${w}」关乎你如何靠近、表达与设界。${rev ? '它可能先以防御、沉默、过度迁就或反复猜测出现；与其问“对方到底怎么想”，不如先确认自己的感受与底线。' : '它可以是更坦诚表达需要、也更尊重彼此节奏的起点；真正稳定的亲密，容许两个人都保有自己。'}`,
    career: (w, rev) => `放回事业里，「${w}」对应你的行动姿态、协作方式或对成果的期待。${rev ? '它可能表现为方向摇摆、精力内耗或对外部评价过度敏感；先缩小目标，确认哪一步是你能掌控的。' : '它提示你可以把这份能量变成具体产出：说清目标、约定节奏，并让可积累的成果替你说话。'}`,
    money: (w, rev) => `放到财务语境里，「${w}」折射你对安全感、风险与价值交换的态度。${rev ? '它可能对应焦虑驱动的决定、忽视风险或过度紧缩；先看事实与现金流，给自己留出缓冲。' : '它适合用来检视资源是否流向真正重视的事：稳健规划、量力而行，比追逐刺激更能累积底气。'}`,
    self: (w, rev) => `放到自我成长里，「${w}」是一面照见信念与习惯的镜子。${rev ? '它可能指向被压抑的需要或旧有模式；不必马上“修好”自己，先允许那份感受被看见。' : '它说明你内在已有可依靠的品质，试着回忆一次你真正活出这种品质的时刻。'}`
};
function oracleCardDetail(card, index, spread, focus) {
    const pos = spread.positions[index] || { label: `第 ${index + 1} 张`, en: `CARD ${index + 1}`, prompt: '这张牌在邀请你看见什么？' };
    const suitKey = card.arcana === 'major' ? 'major' : card.suit;
    const lens = ORACLE_SUIT_LENS[suitKey];
    const words = (card.isReversed ? card.rev : card.up).split('、').map(s => s.trim()).filter(Boolean);
    const primary = words[0] || '当前主题';
    let interpretation;
    if (card.arcana === 'major') {
        interpretation = `在「${pos.label}」的位置，${card.name}${card.isReversed ? '逆位' : '正位'}以大阿卡纳的原型发声。${card.isReversed ? `逆位把「${words.join('、')}」转向内在、受阻或过度的一端：它不是坏结果的判决，而是提示这股力量可能暂时看不见、难以整合，或被你用过了头。` : `正位让「${words.join('、')}」较顺畅地显现：这是一股可以被有意识地使用的能量，也是一堂值得主动学习的课。`}`;
    } else {
        interpretation = `在「${pos.label}」的位置，${card.name}${card.isReversed ? '逆位' : '正位'}把${lens.element}元素带到这个议题中。${card.isReversed ? `逆位提示「${words.join('、')}」更可能以受阻、内耗或过度防御的方式出现。先别急着纠正，先看看它在保护什么。` : `正位强调「${words.join('、')}」，这是一种可以练习、可以主动运用的力量，而不只是一个等待发生的吉兆。`}`;
    }
    const phase = card.arcana === 'major' ? lens.stage : `${ORACLE_RANK_PHASE[card.rank] || ''} ${lens.stage}`;
    const focusId = Object.keys(ORACLE_FOCUS).find(key => ORACLE_FOCUS[key] === focus) || 'general';
    const focusText = ORACLE_FOCUS_SENTENCE[focusId](primary, card.isReversed);
    return {
        ...card, pos, words, primary, lens, phase, focusText, interpretation,
        reflection: `${pos.prompt} ${focus.question}`
    };
}
function buildDeepReading() {
    const spread = oracleActiveSpread();
    const focus = ORACLE_FOCUS[oracleState.focus] || ORACLE_FOCUS.general;
    const question = oracleState.question.trim();
    const cards = drawnCards.map((c, i) => oracleCardDetail(c, i, spread, focus));
    const n = cards.length;
    if (!n) return null;
    const reversed = cards.filter(c => c.isReversed);
    const majorCount = cards.filter(c => c.arcana === 'major').length;
    const suitCounts = { wands: 0, cups: 0, swords: 0, pentacles: 0 };
    cards.forEach(c => { if (c.suit && suitCounts[c.suit] !== undefined) suitCounts[c.suit]++; });
    const dominant = Object.entries(suitCounts).sort((a, b) => b[1] - a[1])[0];
    const dominantName = ORACLE_SUIT_LENS[dominant[0]].name;
    const dominantLens = ORACLE_SUIT_LENS[dominant[0]];
    const activeSuits = Object.entries(suitCounts).filter(([, count]) => count > 0);
    const signals = [`大阿卡纳 ${majorCount}/${n}`, `逆位 ${reversed.length}/${n}`, ...activeSuits.map(([suit, count]) => `${ORACLE_SUIT_LENS[suit].name} ${count}`)];
    const cardTrail = cards.map(c => `在「${c.pos.label}」，${c.name}${c.isReversed ? '逆位' : '正位'}提示「${c.primary}」`).join('；');
    const paragraphs = [];
    if (n === 1) {
        paragraphs.push(`今天只抽一张牌：${cards[0].name}${cards[0].isReversed ? '逆位' : '正位'}，把主题收束为「${cards[0].words.join('、')}」。一张牌的解读不是替今天下结论，而是给你一个观察自己的角度。`);
    } else {
        paragraphs.push(`把 ${n} 张牌连起来看：${cardTrail}。这些关键词不是 ${n} 个孤立的预言，而是一条从「${cards[0].pos.label}」走向「${cards[n - 1].pos.label}」的线索。`);
    }
    if (majorCount * 2 >= n) paragraphs.push(`大阿卡纳占 ${majorCount}/${n} 张，原型能量较浓：这件事可能不只是流程或技巧问题，而是牵动你价值观、身份感或人生阶段的课题。它更邀请你调整看待处境的方式，而不只是换一种做法。`);
    else paragraphs.push(`牌面以小阿卡纳为主，焦点更多落在日常可操作的层面：${dominantName}出现 ${dominant[1]} 次，${dominantLens.stage}`);
    if (activeSuits.length > 1) paragraphs.push(`牌阵同时出现${activeSuits.map(([suit, count]) => `${ORACLE_SUIT_LENS[suit].element}（${count}）`).join('、')}：不同元素并存，说明议题牵扯不止一个层面。留意哪一种能量被忽略，它往往正是卡点所在。`);
    if (reversed.length === 0) paragraphs.push('全部为正位：相关能量较外显，适合主动表达、推进与尝试。但顺畅不等于无需觉察，仍要留意是否因为走得太顺而忽略他人的节奏。');
    else if (reversed.length === n) paragraphs.push('全部为逆位：这更像一段内在整理或能量回收期。与其强迫自己立刻向外行动，不如先承认疲惫、矛盾或阻抗，把节奏放慢，再决定下一步。');
    else paragraphs.push(`${reversed.length} 张逆位（${reversed.map(c => c.name).join('、')}）夹在正位之中：一部分能量顺畅流动，另一部分转向内在或被卡住。先把后者视为需要被照顾的部分，而不是失败的证据。`);
    paragraphs.push(question ? `回到你写下的提问：「${question}」——牌面没有替你决定答案，但它把注意力从“事情会不会变好”移回到“我可以如何看见并回应”。` : '你没有写下具体问题，这也没关系。可以从「哪一个位置最触动我」开始，把感受和事实分开，再决定要采取的一步。');
    const first = cards[0], last = cards[n - 1];
    const advice = [
        `为「${first.pos.label}」留出十分钟：写下「${first.primary}」最近一次出现的具体场景，只记事实、感受和需要，不急着评价对错。`,
        `把「${last.pos.label}」翻译成一个小行动：围绕「${last.primary}」，在 24 小时内说一句明确的话、做一个可观察的决定，或安排一段不被打扰的时间。`,
        reversed.length > 0 ? `对逆位牌不作“赶快修正”的要求：先确认${reversed.map(c => `「${c.name}」`).join('')}提醒的疲惫或防御是否真实存在，再决定要调整、暂停，还是寻求支持。` : '正位能量充足时，更要留意节奏：把热情变成可持续的承诺，而不是靠一时冲动透支自己。'
    ];
    return { spread, focus, question, cards, n, majorCount, reversed, suitCounts, dominant, signals, paragraphs, advice };
}
function renderDeepReading() {
    const r = buildDeepReading(); if (!r) return;
    $('deep-sub').textContent = `${r.spread.name} · ${r.cards.length} 张 · 侧重「${r.focus.label}」 · 实验性解读，仅供自我反思`;
    const body = $('deep-reading-body');
    body.innerHTML = `
        <div class="oracle-hero">
            <h3>${escHtml(r.spread.name)} <span style="color:#a59ab5;font-size:11px">/ ${escHtml(r.spread.en)}</span></h3>
            <div class="q"><b>你的提问：</b>${r.question ? escHtml(r.question) : '（未填写，按开放探索解读）'}</div>
            <div class="q"><b>解读侧重：</b>${escHtml(r.focus.label)} · ${escHtml(r.focus.lens)}</div>
        </div>
        <div class="oracle-synthesis">
            <h4>✦ 整体脉络 / SYNTHESIS</h4>
            ${r.paragraphs.map(p => `<p>${escHtml(p)}</p>`).join('')}
            <div class="oracle-signals">${r.signals.map(s => `<span class="oracle-signal">${escHtml(s)}</span>`).join('')}</div>
        </div>
        <div class="oracle-section-label" style="margin:15px 0 2px;color:#9a90aa;font-size:10px;letter-spacing:.1em">逐张照见 / CARD BY CARD</div>
        ${r.cards.map((c, i) => `
            <div class="oracle-card-block">
                <div class="oracle-card-head">
                    <div class="oracle-card-num">${String(i + 1).padStart(2, '0')}</div>
                    <div><div class="name">${escHtml(c.name)}</div><div class="pos">${escHtml(c.pos.label)} · ${escHtml(c.pos.en)}</div></div>
                    <span class="orient">${c.isReversed ? '逆位 / REVERSED' : '正位 / UPRIGHT'}</span>
                </div>
                <div class="oracle-kw">${c.words.map(w => `<span>${escHtml(w)}</span>`).join('')}</div>
                <p>${escHtml(c.interpretation || '')}</p>
                <div class="oracle-lens-grid">
                    <div><b>能量与阶段 · ${escHtml(c.lens.element)}</b>${escHtml(c.arcana === 'major' ? c.phase : ((ORACLE_RANK_PHASE[c.rank] || '') + ' ' + c.lens.stage))}</div>
                    <div><b>${escHtml(r.focus.label)}视角</b>${escHtml(c.focusText)}</div>
                </div>
                <p><b style="color:var(--gold-soft);font-weight:normal">留给你的一句话：</b>${escHtml(c.reflection)}</p>
            </div>`).join('')}
        <div class="oracle-advice">
            <h4>✦ 从牌面走回生活 / SMALL STEPS</h4>
            <ol>${r.advice.map(a => `<li>${escHtml(a)}</li>`).join('')}</ol>
            <div style="margin-top:9px;color:#877f96;font-size:9px;line-height:1.65">※ 这是实验性的自我反思文本，不是心理诊断、医疗建议、法律意见或投资收益承诺。重要决定请结合现实信息与专业意见。</div>
        </div>`;
}
window.openDeepReading = () => {
    if (!drawnCards.length) { showToast('先落定至少一张牌，再打开深度解读。', 2600); return; }
    dismissToast();
    window.closeGuidedReading(); window.closeOracleSetup(); window.closeOfflinePack();
    renderDeepReading();
    $('deep-modal').classList.add('active'); $('deep-modal').setAttribute('aria-hidden', 'false');
};
window.closeDeepReading = () => { $('deep-modal').classList.remove('active'); $('deep-modal').setAttribute('aria-hidden', 'true'); };

/* ---------- 3) 引导式解读：先写自己的答案，再看牌面回声 ---------- */
const GUIDED_STORAGE_KEY = 'tarotVision.guidedNotes.v8';
let oracleGuided = { signature: '', index: 0, notes: {}, finished: false };
function oracleReadingSignature() {
    return [oracleActiveSpread().id, oracleState.focus, oracleState.question.trim(), ...drawnCards.map(c => c.id + (c.isReversed ? 'r' : 'u'))].join('|');
}
function guidedSaveProgress() {
    try { localStorage.setItem(GUIDED_STORAGE_KEY, JSON.stringify(oracleGuided)); } catch (_) {}
}
function guidedCaptureNote() {
    const note = $('guided-note');
    if (note) oracleGuided.notes[String(oracleGuided.index)] = note.value.slice(0, 600);
}
function renderGuidedStep() {
    const r = buildDeepReading(); if (!r) return;
    const body = $('guided-body');
    const total = r.cards.length;
    if (oracleGuided.index >= total) {
        $('guided-progress').textContent = `已完成 ${total} 张 · 这是你的观察与牌面的回声，不是标准答案`;
        body.innerHTML = `
            <div class="oracle-hero"><h3>你的牌阵回声</h3><div class="q"><b>问题：</b>${r.question ? escHtml(r.question) : '（开放探索）'} · <b>侧重：</b>${escHtml(r.focus.label)}</div></div>
            ${r.cards.map((c, i) => `<div class="guided-result"><h4>${String(i + 1).padStart(2, '0')} · ${escHtml(c.pos.label)} — ${escHtml(c.name)}${c.isReversed ? '（逆位）' : '（正位）'}</h4><div style="color:#b5acc4;font-size:11px">牌面关键词：${escHtml(c.words.join('、'))}</div><blockquote>${oracleGuided.notes[String(i)] ? escHtml(oracleGuided.notes[String(i)]) : '这一张还没有写下自己的话。可以返回上一张补充。'}</blockquote></div>`).join('')}
            <div class="oracle-synthesis"><h4>✦ 把线索合在一起</h4>${r.paragraphs.map(p => `<p>${escHtml(p)}</p>`).join('')}</div>
            <div class="oracle-advice"><h4>✦ 带走一个小行动</h4><ol>${r.advice.map(a => `<li>${escHtml(a)}</li>`).join('')}</ol></div>
            <div class="guided-foot">
                <button class="lib-btn" type="button" onclick="guidedPrev()">← 回到上一张</button>
                <div class="right"><button class="lib-btn" type="button" onclick="guidedRestart()">重走这一轮</button><button class="lib-btn v8-primary" type="button" onclick="closeGuidedReading()">保存并收起</button></div>
            </div>`;
        return;
    }
    const c = r.cards[oracleGuided.index];
    $('guided-progress').textContent = `第 ${oracleGuided.index + 1} / ${total} 张 · ${r.spread.name} · 先写自己的感受，再看关键词`;
    body.innerHTML = `
        <div class="guided-top">
            <div class="guided-step-dots">${r.cards.map((_, i) => `<span class="guided-dot${i === oracleGuided.index ? ' active' : i < oracleGuided.index ? ' done' : ''}"></span>`).join('')}</div>
            <span style="color:#968ba6;font-size:10px;letter-spacing:.05em">${escHtml(r.focus.label)}聚焦 · 笔记只保存在本机</span>
        </div>
        <div class="guided-card">
            <img alt="${escHtml(c.name)}" src="${FRONT_URL(c.id)}" style="transform:${c.isReversed ? 'rotate(180deg)' : 'none'}" onerror="this.onerror=null;this.src=window.__fallbackCardURL('${c.id}')">
            <div><div class="gc-name">${escHtml(c.name)}</div><div class="gc-pos">${escHtml(c.pos.label)} · ${c.isReversed ? '逆位' : '正位'}</div></div>
        </div>
        <div class="guided-prompt">${escHtml(c.pos.prompt)}${r.question ? `<br><span style="color:#b2a7c2;font-size:11px">围绕你的提问：${escHtml(r.question)}</span>` : ''}</div>
        <label class="guided-label" for="guided-note">先不急着看牌义——此刻最先浮现的答案是什么？<span>1–3 句话即可，最多 600 字</span><textarea id="guided-note" class="guided-note" maxlength="600" placeholder="我注意到……我有点抗拒的是……我真正想要的是……">${escHtml(oracleGuided.notes[String(oracleGuided.index)] || '')}</textarea></label>
        <div class="oracle-synthesis" style="margin-top:12px"><h4>再看看牌面给你的线索</h4><div class="oracle-kw" style="margin-bottom:6px">${c.words.map(w => `<span>${escHtml(w)}</span>`).join('')}</div><p style="margin:0;color:#b6acc5;font-size:11px;line-height:1.75">${escHtml(c.phase)}</p></div>
        <div class="guided-foot">
            <button class="lib-btn" type="button" onclick="guidedPrev()" ${oracleGuided.index === 0 ? 'disabled' : ''}>← 上一张</button>
            <div class="right"><button class="lib-btn" type="button" onclick="closeGuidedReading()">保存退出</button><button class="lib-btn v8-primary" type="button" onclick="guidedNext()">${oracleGuided.index === total - 1 ? '查看整合 →' : '下一张 →'}</button></div>
        </div>`;
    const note = $('guided-note'); if (note) { note.focus(); note.setSelectionRange(note.value.length, note.value.length); }
}
window.openGuidedReading = () => {
    if (!drawnCards.length) { showToast('先落定至少一张牌，再开始引导式解读。', 2600); return; }
    dismissToast();
    window.closeDeepReading(); window.closeOracleSetup(); window.closeOfflinePack();
    const sig = oracleReadingSignature();
    try {
        const saved = JSON.parse(localStorage.getItem(GUIDED_STORAGE_KEY) || 'null');
        if (saved && saved.signature === sig && saved.notes) oracleGuided = { signature: sig, index: Number.isInteger(saved.index) ? saved.index : 0, notes: saved.notes, finished: !!saved.finished };
        else oracleGuided = { signature: sig, index: 0, notes: {}, finished: false };
    } catch (_) { oracleGuided = { signature: sig, index: 0, notes: {}, finished: false }; }
    if (oracleGuided.index > drawnCards.length) oracleGuided.index = 0;
    $('guided-modal').classList.add('active'); $('guided-modal').setAttribute('aria-hidden', 'false');
    renderGuidedStep(); guidedSaveProgress();
};
window.closeGuidedReading = () => {
    const modal = $('guided-modal'); if (!modal.classList.contains('active')) return;
    guidedCaptureNote(); oracleGuided.finished = oracleGuided.index >= drawnCards.length; guidedSaveProgress();
    modal.classList.remove('active'); modal.setAttribute('aria-hidden', 'true');
};
window.guidedNext = () => { guidedCaptureNote(); oracleGuided.index = Math.min(drawnCards.length, oracleGuided.index + 1); oracleGuided.finished = oracleGuided.index >= drawnCards.length; guidedSaveProgress(); renderGuidedStep(); };
window.guidedPrev = () => { guidedCaptureNote(); oracleGuided.index = Math.max(0, oracleGuided.index - 1); oracleGuided.finished = false; guidedSaveProgress(); renderGuidedStep(); };
window.guidedRestart = () => { oracleGuided.index = 0; oracleGuided.finished = false; guidedSaveProgress(); renderGuidedStep(); };

/* ---------- 4) 可选离线牌面包：IndexedDB 缓存 78 张 WebP Blob ---------- */
function base64ToBlob(b64, type = 'image/webp') {
    const binary = atob(b64); const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type });
}
const OfflinePack = {
    db: null, ready: false, _promise: null, loaded: 0,
    openDb() {
        return new Promise((resolve, reject) => {
            if (!window.indexedDB) { reject(new Error('NO_IDB')); return; }
            const req = indexedDB.open('TarotVisionOfflinePackV8', 1);
            req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('assets')) req.result.createObjectStore('assets'); };
            req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error || new Error('IDB_OPEN'));
        });
    },
    async ensureReady() {
        if (this.ready) return; if (this._promise) return this._promise;
        this._promise = (async () => {
            try {
                this.db = await this.openDb();
                const record = await new Promise((resolve, reject) => { const tx = this.db.transaction('assets', 'readonly'); const req = tx.objectStore('assets').get('cards'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
                if (record && record.cards) this.installUrls(record.cards);
            } catch (_) { this.db = null; }
            this.ready = true; this.updateUi();
        })();
        return this._promise;
    },
    installUrls(cards) {
        offlineCardUrls.forEach(url => { try { URL.revokeObjectURL(url); } catch (_) {} }); offlineCardUrls.clear();
        Object.entries(cards).forEach(([id, blob]) => { if (blob instanceof Blob) offlineCardUrls.set(id, URL.createObjectURL(blob)); });
        this.loaded = offlineCardUrls.size;
    },
    updateUi() {
        const status = $('offline-status'), remove = $('offline-remove'); if (!status) return;
        status.classList.toggle('installed', this.loaded >= 78);
        if (this.loaded >= 78) status.innerText = `✓ 已安装离线牌面包：${this.loaded} / 78 张名画已保存在此浏览器。断网时也会优先读取本地牌面。`;
        else if (this.loaded > 0) status.innerText = `离线牌面包不完整：${this.loaded} / 78 张。请重新安装完整资源包。`;
        else status.innerText = '○ 尚未安装离线牌面包：当前联网时按需读取名画，断网会显示本地星象兜底牌。核心玩法仍离线可用。';
        if (remove) remove.disabled = this.loaded === 0;
    },
    applyToVisibleArtwork() {
        renderSlots();
        if (galleryGrid.children.length) { populateGallery(); setGalleryFilter(galleryFilter); }
        if (cardMesh) {
            const mesh = cardMesh, d = mesh.userData;
            new THREE.TextureLoader().load(FRONT_URL(d.id), tex => {
                if (cardMesh !== mesh) { tex.dispose(); return; }
                mesh.userData.artSource = tex.image; refreshCardFace(mesh); tex.dispose();
            }, undefined, () => {});
        }
    },
    async importFile(file) {
        const status = $('offline-status'); if (status) status.innerText = '正在读取并安装离线牌面包…';
        try {
            if (!file) throw new Error('未选择文件');
            if (file.size > 30 * 1024 * 1024) throw new Error('文件过大，不像是本应用的牌面包');
            const pack = JSON.parse(await file.text());
            if (!pack || pack.format !== 'tarot-vision-offline-pack' || !pack.cards) throw new Error('格式不正确：请选择从本仓库 Release 下载的离线牌面包 JSON');
            const blobs = {};
            for (const card of TAROT_DECK) {
                const item = pack.cards[card.id]; if (!item || !item.data) throw new Error(`资源包缺少牌面 ${card.id}（${card.name}）`);
                blobs[card.id] = base64ToBlob(item.data, item.type || 'image/webp');
            }
            if (Object.keys(blobs).length !== 78) throw new Error('资源包牌面数量不是 78 张');
            if (!this.db) this.db = await this.openDb();
            await new Promise((resolve, reject) => { const tx = this.db.transaction('assets', 'readwrite'); tx.objectStore('assets').put({ cards: blobs, installedAt: Date.now(), version: pack.version || 1 }, 'cards'); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
            this.installUrls(blobs); this.updateUi(); this.applyToVisibleArtwork();
            showToast(`离线牌面包已安装：78 张名画会在断网时从本机读取。`, 3600);
        } catch (err) {
            this.updateUi();
            if (status) status.innerText = `安装失败：${err && err.message ? err.message : '无法读取文件'}`;
            showToast('离线牌面包安装失败：' + (err && err.message || '文件格式不正确'), 4200);
        }
    },
    async remove() {
        if (!this.loaded) return;
        try { if (!this.db) this.db = await this.openDb(); await new Promise((resolve, reject) => { const tx = this.db.transaction('assets', 'readwrite'); tx.objectStore('assets').delete('cards'); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); }); } catch (_) {}
        offlineCardUrls.forEach(url => { try { URL.revokeObjectURL(url); } catch (_) {} }); offlineCardUrls.clear(); this.loaded = 0; this.updateUi();
        renderSlots(); if (galleryGrid.children.length) { populateGallery(); setGalleryFilter(galleryFilter); }
        showToast('已移除本机离线牌面包；后续名画恢复按需联网。', 2800);
    }
};
window.OfflinePack = OfflinePack;
window.openOfflinePack = async () => { window.closeOracleSetup(); dismissToast(); await OfflinePack.ensureReady(); OfflinePack.updateUi(); $('offline-modal').classList.add('active'); $('offline-modal').setAttribute('aria-hidden', 'false'); };
window.closeOfflinePack = () => { const modal = $('offline-modal'); if (modal) { modal.classList.remove('active'); modal.setAttribute('aria-hidden', 'true'); } };
document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    for (const id of ['offline-modal', 'guided-modal', 'deep-modal', 'oracle-modal']) {
        const modal = $(id); if (modal && modal.classList.contains('active')) {
            if (id === 'offline-modal') window.closeOfflinePack(); else if (id === 'guided-modal') window.closeGuidedReading(); else if (id === 'deep-modal') window.closeDeepReading(); else window.closeOracleSetup();
            e.stopPropagation(); return;
        }
    }
});
$('offline-file').addEventListener('change', async (e) => { const file = e.target.files && e.target.files[0]; if (file) await OfflinePack.importFile(file); try { e.target.value = ''; } catch (_) {} });
OfflinePack.ensureReady().catch(() => {});
// Read-only handles for the demo's browser regression tests / console inspection.
Object.assign(window, { oracleActiveSpread, ORACLE_FOCUS, ORACLE_SPREADS, offlineCardUrls });
Object.defineProperties(window, { drawnCards: { get: () => drawnCards }, oracleState: { get: () => oracleState }, oracleGuided: { get: () => oracleGuided } });
const cursorOverlayObserver = new MutationObserver(() => syncCursorMode());
document.querySelectorAll('.v7-modal, #deck-gallery, #focus-view').forEach(el => {
    cursorOverlayObserver.observe(el, { attributes: true, attributeFilter: ['class'] });
});
syncCursorMode();
renderSlots(); renderOracleContext(); updateActionStates();
