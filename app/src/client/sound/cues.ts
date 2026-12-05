/**
 * Sound effects: short melodic gestures, played with each style pack's own
 * instrument. A cue is a list of notes and noise hits; `renderCue` schedules
 * them on any audio context, live or offline.
 */
import type { StyleSpec } from "../styles/styles";

export type Pack = StyleSpec["sound"];

export type Cue =
	| "tap"
	| "join"
	| "leave"
	| "submit"
	| "tick"
	| "tock"
	| "phase"
	| "reveal"
	| "caught"
	| "escaped"
	| "point"
	| "win"
	| "lose"
	| "error"
	| "pop"
	| "whoosh"
	| "type"
	| "locked"
	| "timeup"
	| "correct"
	| "wrong"
	| "overtake"
	| "streak"
	| "podium3"
	| "podium2"
	| "podium1"
	| "winner";

interface Voice {
	wave: OscillatorType;
	attack: number;
	release: number;
	/** Pitch bend at the start, in semitones. */
	bend: number;
	/** Low-pass cutoff in Hz, or 0 for none. */
	filter: number;
	/** Partials as [ratio, gain] for bell-like tones. */
	partials: [number, number][];
	gain: number;
}

const VOICES: Record<Pack, Voice> = {
	toy: { wave: "triangle", attack: 0.005, release: 0.18, bend: -5, filter: 0, partials: [[2, 0.15]], gain: 0.5 },
	click: { wave: "sine", attack: 0.002, release: 0.07, bend: 0, filter: 0, partials: [], gain: 0.45 },
	bleep: { wave: "square", attack: 0.001, release: 0.06, bend: 0, filter: 3200, partials: [], gain: 0.16 },
	wood: {
		wave: "triangle",
		attack: 0.002,
		release: 0.2,
		bend: 0,
		filter: 2600,
		partials: [
			[3.9, 0.35],
			[9.2, 0.1],
		],
		gain: 0.5,
	},
	bell: {
		wave: "sine",
		attack: 0.002,
		release: 0.55,
		bend: 0,
		filter: 0,
		partials: [
			[2.76, 0.3],
			[5.4, 0.12],
			[8.93, 0.05],
		],
		gain: 0.42,
	},
};

const ROOT: Record<Pack, number> = {
	toy: 523.25,
	click: 880,
	bleep: 440,
	wood: 392,
	bell: 587.33,
};

const BEAT: Record<Pack, number> = {
	toy: 0.42,
	click: 0.3,
	bleep: 0.3,
	wood: 0.4,
	bell: 0.34,
};

/** Per-pack loudness of the whole effects bus, so no style stands out. Set from offline measurements. */
const SFX_TRIM: Record<Pack, number> = {
	toy: 0.88,
	click: 0.92,
	bleep: 1.7,
	wood: 0.91,
	bell: 0.82,
};

/** A note: [semitones from the pack's root, start (beats), length (beats), level (default 1)]. */
type Note = [number, number, number, number?];

/** A burst of filtered noise: start (s), length (s), gain, filter sweep from/to (Hz), shape. */
interface Hit {
	at: number;
	length: number;
	gain: number;
	from: number;
	to: number;
	type?: BiquadFilterType;
	/** Rise to the peak before the decay, instead of starting at it. */
	swell?: boolean;
}

/** Packs whose taps come with a short burst of noise: a key snapping down, a sleigh bell shaken once. */
const SCRATCH: Partial<Record<Pack, Hit>> = {
	click: { at: 0, length: 0.02, gain: 0.4, from: 800, to: 4000 },
	bell: { at: 0, length: 0.09, gain: 0.12, from: 7000, to: 9500 },
};

interface CueSpec {
	notes: Note[];
	hits?: Hit[];
	/** Level the music drops to while the cue plays: 1 leaves it alone. */
	duck: number;
}

const THUD: Hit = { at: 0, length: 0.18, gain: 0.5, from: 220, to: 70, type: "lowpass" };
const CRASH = (at: number, length: number): Hit => ({ at, length, gain: 0.22, from: 7000, to: 3500, type: "highpass" });

const CUES: Record<Cue, CueSpec> = {
	tap: { notes: [[12, 0, 0.25]], duck: 0.85 },
	pop: { notes: [[19, 0, 0.2]], duck: 0.85 },
	join: {
		notes: [
			[7, 0, 0.3],
			[12, 0.18, 0.4],
		],
		duck: 0.6,
	},
	leave: {
		notes: [
			[12, 0, 0.3],
			[5, 0.18, 0.4],
		],
		duck: 0.6,
	},
	submit: {
		notes: [
			[0, 0, 0.2],
			[7, 0.12, 0.2],
			[12, 0.24, 0.5],
		],
		duck: 0.55,
	},
	// The last seconds: a clock's tick and tock, a click of wood with no pitch, so it counts down without alarm.
	tick: { notes: [], hits: [{ at: 0, length: 0.025, gain: 0.3, from: 3200, to: 2200 }], duck: 1 },
	tock: { notes: [], hits: [{ at: 0, length: 0.03, gain: 0.3, from: 2000, to: 1300 }], duck: 1 },
	phase: {
		notes: [
			[0, 0, 0.3],
			[4, 0.1, 0.3],
			[7, 0.2, 0.3],
			[12, 0.3, 0.6],
		],
		duck: 0.5,
	},
	reveal: {
		notes: [
			[-5, 0, 0.3],
			[0, 0.25, 0.3],
			[3, 0.5, 0.3],
			[7, 0.75, 0.9],
		],
		duck: 0.4,
	},
	caught: {
		notes: [
			[0, 0, 0.2],
			[4, 0.12, 0.2],
			[7, 0.24, 0.2],
			[12, 0.36, 0.2],
			[16, 0.48, 0.2],
			[19, 0.6, 0.9],
		],
		duck: 0.4,
	},
	escaped: {
		notes: [
			[7, 0, 0.35],
			[6, 0.3, 0.35],
			[5, 0.6, 0.35],
			[1, 0.9, 1.2],
		],
		duck: 0.4,
	},
	point: {
		notes: [
			[12, 0, 0.15],
			[19, 0.08, 0.35],
		],
		duck: 0.6,
	},
	win: {
		notes: [
			[0, 0, 0.3],
			[4, 0.2, 0.3],
			[7, 0.4, 0.3],
			[12, 0.6, 0.3],
			[7, 0.8, 0.2],
			[12, 1, 1.4],
		],
		duck: 0.35,
	},
	lose: {
		notes: [
			[0, 0, 0.4],
			[-2, 0.35, 0.4],
			[-5, 0.7, 1],
		],
		duck: 0.35,
	},
	error: {
		notes: [
			[1, 0, 0.15],
			[0, 0.1, 0.3],
		],
		duck: 0.6,
	},
	whoosh: { notes: [], hits: [{ at: 0, length: 0.35, gain: 0.25, from: 800, to: 4000, type: "bandpass" }], duck: 0.6 },
	type: { notes: [[31, 0, 0.05]], duck: 1 },

	// An answer clicks into place: a dry knock, then a bright fifth.
	locked: {
		notes: [
			[7, 0, 0.1],
			[19, 0.08, 0.3],
		],
		hits: [{ at: 0, length: 0.03, gain: 0.35, from: 2400, to: 1200, type: "bandpass" }],
		duck: 0.55,
	},
	// The clock ran out: three falling steps and a low buzz.
	timeup: {
		notes: [
			[12, 0, 0.12],
			[7, 0.14, 0.12],
			[0, 0.28, 0.5],
			[-12, 0.28, 0.5, 0.8],
		],
		hits: [{ ...THUD, at: 0.28, gain: 0.35 }],
		duck: 0.4,
	},
	// A right answer: a quick sparkle up to a chord.
	correct: {
		notes: [
			[0, 0, 0.1],
			[4, 0.09, 0.1],
			[7, 0.18, 0.1],
			[12, 0.27, 0.5],
			[16, 0.27, 0.5, 0.6],
		],
		duck: 0.4,
	},
	// A wrong answer: a sagging minor second over a soft thud.
	wrong: {
		notes: [
			[3, 0, 0.2],
			[2, 0.18, 0.2],
			[-4, 0.38, 0.55],
		],
		hits: [{ ...THUD, at: 0.38, gain: 0.3 }],
		duck: 0.45,
	},
	// Someone passes someone: a rising rush that ends in two bright notes.
	overtake: {
		notes: [
			[12, 0.8, 0.1],
			[19, 1, 0.3],
		],
		hits: [{ at: 0, length: 0.4, gain: 0.3, from: 400, to: 5000, type: "bandpass", swell: true }],
		duck: 0.5,
	},
	// Another right answer in a row: a fast ladder. Pass a higher shift for a longer streak.
	streak: {
		notes: [
			[0, 0, 0.08],
			[4, 0.07, 0.08],
			[7, 0.14, 0.08],
			[12, 0.21, 0.08],
			[16, 0.28, 0.08],
			[19, 0.35, 0.4],
			[24, 0.35, 0.4, 0.6],
		],
		duck: 0.5,
	},
	// Third place: a drum hit and a modest rising fifth.
	podium3: {
		notes: [
			[0, 0, 0.3],
			[7, 0.15, 0.6],
		],
		hits: [THUD],
		duck: 0.4,
	},
	// Second place: a drum hit and a rising triad.
	podium2: {
		notes: [
			[4, 0, 0.25],
			[9, 0.15, 0.25],
			[12, 0.3, 0.7],
			[16, 0.3, 0.7, 0.6],
		],
		hits: [THUD],
		duck: 0.4,
	},
	// First place: a run up to a full chord and a cymbal.
	podium1: {
		notes: [
			[0, 0, 0.25],
			[7, 0.15, 0.25],
			[12, 0.3, 0.25],
			[16, 0.45, 0.25],
			[19, 0.6, 1],
			[24, 0.6, 1, 0.6],
			[12, 0.6, 1, 0.6],
		],
		hits: [THUD, CRASH(0.6, 1.2)],
		duck: 0.35,
	},
	// The winner fanfare: three short calls, a held fifth, then the big chord.
	winner: {
		notes: [
			[0, 0, 0.18],
			[0, 0.22, 0.18],
			[0, 0.44, 0.18],
			[7, 0.66, 0.5],
			[5, 1.3, 0.2],
			[7, 1.55, 0.2],
			[12, 1.8, 1.6],
			[4, 1.8, 1.6, 0.7],
			[7, 1.8, 1.6, 0.7],
			[16, 1.8, 1.6, 0.5],
		],
		hits: [{ ...THUD, at: 0.66 }, { ...THUD, at: 1.8 }, CRASH(1.8, 1.8)],
		duck: 0.3,
	},
};

/** How long a cue sounds, in seconds, and how far it pulls the music down. */
export function cueInfo(pack: Pack, cue: Cue): { length: number; duck: number } {
	const spec = CUES[cue];
	const beat = BEAT[pack];
	const voice = VOICES[pack];
	const notes = spec.notes.map(([, start, length]) => (start + length) * beat + voice.release);
	const hits = (spec.hits ?? []).map((h) => h.at + h.length);
	return { length: Math.max(0, ...notes, ...hits), duck: spec.duck };
}

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** Two seconds of white noise, made once per context. */
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
	let buffer = noiseBuffers.get(ctx);
	if (!buffer) {
		buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
		const data = buffer.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		noiseBuffers.set(ctx, buffer);
	}
	return buffer;
}

function hit(ctx: BaseAudioContext, out: AudioNode, h: Hit, start: number) {
	const src = ctx.createBufferSource();
	src.buffer = noiseBuffer(ctx);
	const filter = ctx.createBiquadFilter();
	filter.type = h.type ?? "bandpass";
	filter.frequency.setValueAtTime(h.from, start);
	filter.frequency.exponentialRampToValueAtTime(h.to, start + h.length);
	const env = ctx.createGain();
	if (h.swell) {
		env.gain.setValueAtTime(0.0001, start);
		env.gain.exponentialRampToValueAtTime(h.gain, start + h.length * 0.75);
	} else env.gain.setValueAtTime(h.gain, start);
	env.gain.exponentialRampToValueAtTime(0.0001, start + h.length);
	src.connect(filter).connect(env).connect(out);
	src.start(start, Math.random());
	src.stop(start + h.length + 0.02);
}

function note(ctx: BaseAudioContext, out: AudioNode, freq: number, at: number, length: number, voice: Voice, level: number) {
	const env = ctx.createGain();
	env.gain.setValueAtTime(0, at);
	env.gain.linearRampToValueAtTime(voice.gain * level, at + voice.attack);
	env.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(length, voice.attack) + voice.release);
	let tail: AudioNode = env;
	if (voice.filter) {
		const lp = ctx.createBiquadFilter();
		lp.type = "lowpass";
		lp.frequency.value = voice.filter;
		env.connect(lp);
		tail = lp;
	}
	tail.connect(out);
	const stopAt = at + length + voice.release + 0.05;
	const oscillators: [number, number, OscillatorType][] = [
		[1, 1, voice.wave],
		...voice.partials.map(([r, g]) => [r, g, "sine"] as [number, number, OscillatorType]),
	];
	for (const [ratio, gain, wave] of oscillators) {
		const osc = ctx.createOscillator();
		osc.type = wave;
		const f = freq * ratio;
		if (voice.bend) {
			osc.frequency.setValueAtTime(f * 2 ** (voice.bend / 12), at);
			osc.frequency.exponentialRampToValueAtTime(f, at + 0.05);
		} else osc.frequency.setValueAtTime(f, at);
		const g = ctx.createGain();
		g.gain.value = gain;
		osc.connect(g).connect(env);
		osc.start(at);
		osc.stop(stopAt);
	}
}

/** Schedule a cue on `out` starting at `at` (context seconds). `shift` raises it by that many semitones. */
export function renderCue(ctx: BaseAudioContext, out: AudioNode, pack: Pack, cue: Cue, at: number, shift = 0) {
	const spec = CUES[cue];
	const beat = BEAT[pack];
	const trim = ctx.createGain();
	trim.gain.value = SFX_TRIM[pack];
	trim.connect(out);
	const scratch = SCRATCH[pack];
	if (scratch && cue === "tap") hit(ctx, trim, scratch, at);
	for (const h of spec.hits ?? []) hit(ctx, trim, h, at + h.at);
	for (const [semi, start, length, level = 1] of spec.notes) {
		note(ctx, trim, ROOT[pack] * 2 ** ((semi + shift) / 12), at + start * beat, length * beat, VOICES[pack], level);
	}
}
