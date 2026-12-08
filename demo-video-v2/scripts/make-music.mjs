// Original, procedurally synthesized score for the Career Compass launch video.
// No samples or third-party music: every sound is generated here, so the track is free to use.
// Usage: node scripts/make-music.mjs <cues.json> <out.wav>
import fs from 'node:fs';

const [, , cuesPath, outPath] = process.argv;
const cues = JSON.parse(fs.readFileSync(cuesPath, 'utf8'));
const SR = 44100;
const N = Math.ceil(cues.duration * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);
const sendL = new Float32Array(N);
const sendR = new Float32Array(N);

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const TAU = Math.PI * 2;

const add = (i, l, r, send = 0) => {
	if (i < 0 || i >= N) return;
	L[i] += l;
	R[i] += r;
	sendL[i] += l * send;
	sendR[i] += r * send;
};

// ---- harmony: D minor colour, slow and warm ----
const BPM = cues.bpm ?? 96;
const beat = 60 / BPM;
const bar = beat * 4;
const chords = [
	[50, 57, 62, 65, 69, 76], // Dm9-ish
	[46, 53, 58, 62, 65, 69], // Bbmaj7
	[41, 53, 57, 60, 64, 67], // Fmaj9
	[48, 55, 60, 64, 67, 74], // C add9
];
const chordAt = (t) => chords[Math.floor(t / (bar * 2)) % chords.length];

// ---- pad: detuned sine stacks with slow swell, per two-bar chord ----
const padLevel = (t) => {
	let v = 0.9;
	for (const [a, b, lv] of cues.padDips ?? []) if (t >= a && t < b) v = lv;
	return v;
};
const chordLen = bar * 2;
for (let c = 0; c * chordLen < cues.duration; c++) {
	const t0 = c * chordLen;
	const notes = chords[c % chords.length];
	const start = Math.floor(t0 * SR);
	const len = Math.floor((chordLen + 1.6) * SR);
	notes.forEach((m, ni) => {
		const f = mtof(m);
		const det = [0.997, 1, 1.0035];
		const pan = (ni / (notes.length - 1)) * 1.2 - 0.6;
		const amp = (ni === 0 ? 0.05 : 0.032) * (m > 72 ? 0.6 : 1);
		for (let k = 0; k < len; k++) {
			const i = start + k;
			if (i >= N) break;
			const t = k / SR;
			const env = Math.min(1, t / 1.3) * Math.min(1, Math.max(0, (len / SR - t) / 1.6));
			const lfo = 1 + 0.12 * Math.sin(TAU * 0.13 * (i / SR) + ni);
			let s = 0;
			for (const d of det) s += Math.sin(TAU * f * d * (i / SR) + d * 9);
			s += 0.18 * Math.sin(TAU * f * 2 * (i / SR));
			const v = (s / 3.2) * amp * env * lfo * padLevel(i / SR);
			add(i, v * (1 - pan) * 0.9, v * (1 + pan) * 0.9, 0.55);
		}
	});
}

// ---- sub bass ----
const bassFrom = cues.bassStart ?? 3;
for (let b = 0; b * bar < cues.duration; b++) {
	const t0 = b * bar;
	if (t0 < bassFrom || (cues.bassStop && t0 >= cues.bassStop)) continue;
	const root = chordAt(t0)[0] - 12;
	const f = mtof(root);
	const start = Math.floor(t0 * SR);
	const len = Math.floor(bar * SR);
	for (let k = 0; k < len; k++) {
		const t = k / SR;
		const env = Math.min(1, t / 0.08) * Math.exp(-t * 0.6);
		const v = Math.sin(TAU * f * t) * 0.16 * env + Math.sin(TAU * f * 2 * t) * 0.03 * env;
		add(start + k, v, v);
	}
}

// ---- pluck arpeggio (FM bell), ping-pong panned ----
const arpOn = (t) => (cues.arp ?? []).some(([a, b]) => t >= a && t < b);
const step = beat / 2;
for (let s = 0; s * step < cues.duration; s++) {
	const t0 = s * step;
	if (!arpOn(t0)) continue;
	const ch = chordAt(t0);
	const pattern = [2, 3, 4, 3, 5, 4, 3, 2];
	const m = ch[pattern[s % pattern.length]] + 12;
	const f = mtof(m);
	const start = Math.floor(t0 * SR);
	const len = Math.floor(1.2 * SR);
	const pan = s % 2 ? 0.45 : -0.45;
	const vel = 0.05 * (s % 4 === 0 ? 1 : 0.7);
	for (let k = 0; k < len; k++) {
		const t = k / SR;
		const env = Math.min(1, t / 0.004) * Math.exp(-t * 5.5);
		const mod = Math.sin(TAU * f * 2 * t) * 1.6 * Math.exp(-t * 9);
		const v = Math.sin(TAU * f * t + mod) * vel * env;
		add(start + k, v * (1 - pan), v * (1 + pan), 0.7);
	}
}

// ---- soft pulse: felt kick + tick ----
const beatOn = (t) => (cues.beat ?? []).some(([a, b]) => t >= a && t < b);
for (let b = 0; b * beat < cues.duration; b++) {
	const t0 = b * beat;
	if (!beatOn(t0)) continue;
	const start = Math.floor(t0 * SR);
	if (b % 2 === 0) {
		let ph = 0;
		for (let k = 0; k < 0.35 * SR; k++) {
			const t = k / SR;
			const f = 48 + 70 * Math.exp(-t * 30);
			ph += (TAU * f) / SR;
			const v = Math.sin(ph) * 0.28 * Math.exp(-t * 9);
			add(start + k, v, v);
		}
	}
	// offbeat tick
	const ts = Math.floor((t0 + beat / 2) * SR);
	let prev = 0;
	for (let k = 0; k < 0.05 * SR; k++) {
		const n = rnd();
		const hp = n - prev;
		prev = n;
		const v = hp * 0.018 * Math.exp((-k / SR) * 90);
		add(ts + k, v * 0.7, v, 0.2);
	}
}

// ---- risers (filtered noise swell + rising tone) ----
for (const [a, b] of cues.risers ?? []) {
	const start = Math.floor(a * SR);
	const len = Math.floor((b - a) * SR);
	let lp = 0;
	let ph = 0;
	for (let k = 0; k < len; k++) {
		const p = k / len;
		const coef = 0.02 + p * 0.5;
		lp += (rnd() - lp) * coef;
		ph += (TAU * (220 + p * p * 660)) / SR;
		const env = Math.pow(p, 2.2);
		const v = (lp * 0.16 + Math.sin(ph) * 0.02) * env;
		add(start + k, v, v * 0.92, 0.6);
	}
}

// ---- impacts: deep boom + airy shimmer ----
for (const t0 of cues.impacts ?? []) {
	const start = Math.floor(t0 * SR);
	let ph = 0;
	for (let k = 0; k < 2.8 * SR; k++) {
		const t = k / SR;
		const f = 36 + 60 * Math.exp(-t * 14);
		ph += (TAU * f) / SR;
		const v = Math.sin(ph) * 0.42 * Math.exp(-t * 1.9);
		add(start + k, v, v, 0.15);
	}
	let lp = 0;
	for (let k = 0; k < 1.6 * SR; k++) {
		const t = k / SR;
		const n = rnd();
		lp += (n - lp) * 0.6;
		const v = (n - lp) * 0.05 * Math.exp(-t * 3.5);
		add(start + k, v, v * 0.9, 1);
	}
	// bell chord on the hit
	const ch = chordAt(t0);
	[ch[2] + 12, ch[3] + 12, ch[4] + 12].forEach((m, j) => {
		const f = mtof(m);
		for (let k = 0; k < 3 * SR; k++) {
			const t = k / SR;
			const v = Math.sin(TAU * f * t + Math.sin(TAU * f * 3.5 * t) * 0.4 * Math.exp(-t * 4)) * 0.03 * Math.exp(-t * 1.4);
			add(start + k + j * 120, v * (j === 0 ? 1.2 : 0.8), v * (j === 2 ? 1.2 : 0.8), 0.9);
		}
	});
}

// ---- reverb (Schroeder) on the send bus ----
const reverb = (inp, offset) => {
	const out = new Float32Array(N);
	const combs = [1557, 1617, 1491, 1422].map((d) => ({d: d + offset, buf: new Float32Array(d + offset), i: 0, fb: 0.86}));
	const aps = [225, 556].map((d) => ({d, buf: new Float32Array(d), i: 0}));
	for (let n = 0; n < N; n++) {
		let s = 0;
		for (const c of combs) {
			const y = c.buf[c.i];
			c.buf[c.i] = inp[n] + y * c.fb;
			c.i = (c.i + 1) % c.d;
			s += y;
		}
		s /= 4;
		for (const a of aps) {
			const y = a.buf[a.i];
			const v = -0.5 * s + y;
			a.buf[a.i] = s + 0.5 * y;
			a.i = (a.i + 1) % a.d;
			s = v;
		}
		out[n] = s;
	}
	return out;
};
const rvL = reverb(sendL, 0);
const rvR = reverb(sendR, 23);

// ---- master ----
let peak = 0;
const fadeIn = cues.fadeIn ?? 0.6;
const fadeOut = cues.fadeOut ?? 2.5;
for (let n = 0; n < N; n++) {
	const t = n / SR;
	const g = Math.min(1, t / fadeIn) * Math.min(1, (cues.duration - t) / fadeOut);
	L[n] = Math.tanh((L[n] + rvL[n] * 0.9) * 1.1) * g;
	R[n] = Math.tanh((R[n] + rvR[n] * 0.9) * 1.1) * g;
	peak = Math.max(peak, Math.abs(L[n]), Math.abs(R[n]));
}
const norm = 0.85 / peak;

const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0);
buf.writeUInt32LE(36 + N * 4, 4);
buf.write('WAVE', 8);
buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write('data', 36);
buf.writeUInt32LE(N * 4, 40);
for (let n = 0; n < N; n++) {
	buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[n] * norm)) * 32767), 44 + n * 4);
	buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[n] * norm)) * 32767), 46 + n * 4);
}
fs.writeFileSync(outPath, buf);
console.log(`wrote ${outPath} (${cues.duration}s, peak ${peak.toFixed(2)})`);
