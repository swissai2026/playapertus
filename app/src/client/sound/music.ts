/**
 * Background music, synthesized live: one short composition per site style,
 * in layers (pad, lead, bass, drums) that a mood mixes differently.
 *
 * - lobby: a lighter, slower take on the loop.
 * - question: the full groove.
 * - tension: the groove with its beats stretched so a whole number of them
 *   ends exactly on the deadline, tempo rising, hats denser, and a clock tick
 *   that goes from every beat to every sixteenth.
 * - reveal: the drums stop and the tonic chord is held, under a stinger.
 * - scoreboard: a quicker, brighter bed.
 * - podium: a drumroll, then a fanfare, then the full groove.
 *
 * A new mood waits for the next beat (reveal, tension) or the next bar (the
 * rest) so the music never cuts in mid-phrase.
 */
import type { StyleSpec } from "../styles/styles";
import { beatToDeadline, type Mood, nextBoundary, tickEvery } from "./schedule";

export type { Mood };

type Pack = StyleSpec["sound"];

/**
 * A loop of four chords, one bar each, played twice; the second time ends on a fill.
 * Patterns are 16 steps per bar: "." is a rest.
 * - arp: a digit picks a chord tone, a letter the same tone an octave up (a = 0, b = 1...).
 * - bass: "0" the chord root, "5" its fifth, "o" the root an octave up.
 * - kick, snare, hat: "x" a hit, "o" an open hat.
 */
interface Song {
	bpm: number;
	/** Delay of every second sixteenth, as a share of a sixteenth. */
	swing: number;
	/** Frequency of semitone 0. */
	root: number;
	chords: number[][];
	arp: string;
	bass: string;
	kick: string;
	snare: string;
	hat: string;
	lead: { wave: OscillatorType; attack: number; release: number; filter: number; gain: number };
	pad: { wave: OscillatorType; filter: number; gain: number };
	bassWave: OscillatorType;
}

const SONGS: Record<Pack, Song> = {
	// Fête: a bouncy major pop loop with a shuffle.
	toy: {
		bpm: 112,
		swing: 0.14,
		root: 261.63,
		chords: [
			[0, 4, 7],
			[7, 11, 14],
			[9, 12, 16],
			[5, 9, 12],
		],
		arp: "0.1.2.b.0.1.2.c.",
		bass: "0.....0.5.....0.",
		kick: "x.......x.x.....",
		snare: "....x.......x...",
		hat: "..x...x...x...x.",
		lead: { wave: "triangle", attack: 0.005, release: 0.22, filter: 0, gain: 0.32 },
		pad: { wave: "triangle", filter: 1800, gain: 0.12 },
		bassWave: "triangle",
	},
	// Swiss: sparse, precise plucks over seventh chords; a clock more than a beat.
	click: {
		bpm: 96,
		swing: 0,
		root: 220,
		chords: [
			[0, 4, 7, 11],
			[5, 9, 12, 16],
			[9, 12, 16, 19],
			[7, 11, 14, 17],
		],
		arp: "0...2...1...3.c.",
		bass: "0.........5.....",
		kick: "x.......x.......",
		snare: "................",
		hat: "....x.......x...",
		lead: { wave: "sine", attack: 0.002, release: 0.35, filter: 0, gain: 0.34 },
		pad: { wave: "sine", filter: 1200, gain: 0.1 },
		bassWave: "sine",
	},
	// Neon: minor synthwave, four on the floor, offbeat bass.
	synth: {
		bpm: 118,
		swing: 0,
		root: 220,
		chords: [
			[0, 3, 7],
			[-4, 0, 3],
			[3, 7, 10],
			[-2, 2, 5],
		],
		arp: "012a012a012b012c",
		bass: "..0...0...0...0.",
		kick: "x...x...x...x...",
		snare: "....x.......x...",
		hat: "..x...x...x...o.",
		lead: { wave: "sawtooth", attack: 0.004, release: 0.12, filter: 2200, gain: 0.13 },
		pad: { wave: "sawtooth", filter: 900, gain: 0.07 },
		bassWave: "sawtooth",
	},
	// Retro: a quick chiptune loop on square waves.
	bleep: {
		bpm: 140,
		swing: 0,
		root: 261.63,
		chords: [
			[0, 4, 7],
			[9, 12, 16],
			[5, 9, 12],
			[7, 11, 14],
		],
		arp: "0a1b2c1b0a1b2c1b",
		bass: "0.0.5.0.0.0.5.o.",
		kick: "x.......x.x.....",
		snare: "....x.......x...",
		hat: "x.x.x.x.x.x.x.x.",
		lead: { wave: "square", attack: 0.001, release: 0.05, filter: 3600, gain: 0.08 },
		pad: { wave: "square", filter: 700, gain: 0.04 },
		bassWave: "triangle",
	},
	// Alpine: slow pentatonic bells over a drone, no drums.
	bell: {
		bpm: 72,
		swing: 0,
		root: 196,
		chords: [
			[0, 7, 14],
			[5, 12, 16],
			[-3, 4, 9],
			[2, 9, 14],
		],
		arp: "0.....1.....2.b.",
		bass: "0...............",
		kick: "................",
		snare: "................",
		hat: "................",
		lead: { wave: "sine", attack: 0.004, release: 1.4, filter: 0, gain: 0.3 },
		pad: { wave: "sine", filter: 900, gain: 0.12 },
		bassWave: "sine",
	},
	// Kiosk: a newsroom shuffle, staccato square stabs and a hard backbeat.
	press: {
		bpm: 126,
		swing: 0.08,
		root: 220,
		chords: [
			[0, 3, 7],
			[5, 8, 12],
			[3, 7, 10],
			[7, 10, 14],
		],
		arp: "0.0.1.0.2.0.1.b.",
		bass: "0..0..0.0..0..5.",
		kick: "x..x..x...x.x...",
		snare: "....x.......x...",
		hat: "x.x.x.x.x.x.x.x.",
		lead: { wave: "square", attack: 0.001, release: 0.05, filter: 2000, gain: 0.1 },
		pad: { wave: "sawtooth", filter: 700, gain: 0.05 },
		bassWave: "sawtooth",
	},
	// Chalet: an oom-pah polka on wooden mallets.
	wood: {
		bpm: 132,
		swing: 0.1,
		root: 196,
		chords: [
			[0, 4, 7],
			[5, 9, 12],
			[0, 4, 7],
			[7, 11, 14],
		],
		arp: "0.1.2.1.0.1.2.b.",
		bass: "0...5...0...5...",
		kick: "x.......x.......",
		snare: "..x...x...x...x.",
		hat: "................",
		lead: { wave: "triangle", attack: 0.002, release: 0.25, filter: 2600, gain: 0.34 },
		pad: { wave: "triangle", filter: 1400, gain: 0.1 },
		bassWave: "triangle",
	},
	// Rave: four on the floor, open hats off the beat and a supersaw arp.
	rave: {
		bpm: 128,
		swing: 0,
		root: 220,
		chords: [
			[0, 3, 7],
			[0, 3, 7],
			[-4, 0, 3],
			[-2, 2, 5],
		],
		arp: "0a1b0a1b2c1b2c1b",
		bass: "..0...0...0...0.",
		kick: "x...x...x...x...",
		snare: "....x.......x...",
		hat: "..o...o...o...o.",
		lead: { wave: "sawtooth", attack: 0.003, release: 0.1, filter: 3400, gain: 0.12 },
		pad: { wave: "sawtooth", filter: 1500, gain: 0.09 },
		bassWave: "sawtooth",
	},
	// Post: glassy seventh chords ticking along like a station clock.
	chime: {
		bpm: 104,
		swing: 0,
		root: 261.63,
		chords: [
			[0, 4, 7, 11],
			[9, 12, 16, 19],
			[5, 9, 12, 16],
			[7, 11, 14, 17],
		],
		arp: "0.2.1.3.0.2.b.a.",
		bass: "0...5...0...5...",
		kick: "x.......x.......",
		snare: "................",
		hat: "x.x.x.x.x.x.x.x.",
		lead: { wave: "sine", attack: 0.003, release: 0.6, filter: 0, gain: 0.3 },
		pad: { wave: "sine", filter: 1100, gain: 0.1 },
		bassWave: "sine",
	},
	// Riso: a lopsided, heavily swung pentatonic bounce.
	zine: {
		bpm: 100,
		swing: 0.28,
		root: 349.23,
		chords: [
			[0, 4, 7],
			[5, 9, 12],
			[-3, 0, 4],
			[7, 11, 14],
		],
		arp: "0.1..2.b..1.2..c",
		bass: "0..0..5..0..0.5.",
		kick: "x..x....x..x....",
		snare: "....x.......x...",
		hat: "..x..x..x..x..x.",
		lead: { wave: "triangle", attack: 0.003, release: 0.18, filter: 2400, gain: 0.3 },
		pad: { wave: "triangle", filter: 1200, gain: 0.1 },
		bassWave: "triangle",
	},
};

/** Loudness of each pack's whole song, so no style stands out. Set from offline measurements. */
export const MUSIC_TRIM: Record<Pack, number> = {
	toy: 1.0,
	click: 1.07,
	synth: 1.17,
	bleep: 0.97,
	bell: 1.09,
	press: 1.06,
	wood: 0.99,
	rave: 1.13,
	chime: 0.81,
	zine: 0.96,
};

/** The last bar of each loop, where hats run every sixteenth and the snare rolls in. */
const FILL = { snare: "....x.......x.xx", hat: "xxxxxxxxxxxxxxxx" };

type Layer = "pad" | "lead" | "bass" | "drums";

interface Arrangement {
	/** Loudness of each layer. */
	mix: Record<Layer, number>;
	/** Tempo factor; tension sets its own. */
	tempo: number;
	/** The lead plays this many semitones higher. */
	lift: number;
	/** Seconds the layers take to settle into the mix. */
	fade: number;
	/** Bar steps the move waits for: a beat or a bar. */
	grid: number;
	/** Start the loop again from its first bar. */
	restart: boolean;
}

const BEAT_STEPS = 4;
const BAR_STEPS = 16;

const ARRANGEMENTS: Record<Mood, Arrangement> = {
	lobby: { mix: { pad: 1, lead: 0.65, bass: 0.55, drums: 0.45 }, tempo: 0.94, lift: 0, fade: 0.25, grid: BAR_STEPS, restart: true },
	question: { mix: { pad: 0.7, lead: 1, bass: 1, drums: 1 }, tempo: 1, lift: 0, fade: 0.2, grid: BAR_STEPS, restart: true },
	tension: { mix: { pad: 0.6, lead: 1.1, bass: 1.1, drums: 1 }, tempo: 1.1, lift: 0, fade: 0.2, grid: BEAT_STEPS, restart: false },
	reveal: { mix: { pad: 1.2, lead: 0, bass: 0, drums: 0 }, tempo: 0.9, lift: 0, fade: 0.04, grid: BEAT_STEPS, restart: false },
	scoreboard: { mix: { pad: 0.5, lead: 0.95, bass: 1, drums: 0.85 }, tempo: 1.08, lift: 12, fade: 0.2, grid: BAR_STEPS, restart: true },
	podium: { mix: { pad: 1, lead: 1, bass: 1, drums: 1 }, tempo: 1.04, lift: 0, fade: 0.1, grid: BAR_STEPS, restart: true },
};

/** The drumroll before the fanfare, and the fanfare itself, in sixteenth steps. */
export const ROLL_STEPS = 32;
export const FANFARE_STEPS = 32;
/** Fanfare notes: [semitones above the root, start step, length in steps]. The last bar rings the tonic chord. */
const FANFARE: [number, number, number][] = [
	[0, 0, 2],
	[0, 2, 2],
	[0, 4, 2],
	[7, 6, 6],
	[5, 12, 2],
	[7, 14, 2],
	[12, 16, 16],
];

/** When a countdown runs: the audio-clock time it ends and how long the tense stretch is, both in seconds. */
export interface Countdown {
	endsAt: number;
	window: number;
}

const STEPS = 16;
const BARS = 8;
/** Seconds of music queued ahead of the clock. A hidden tab runs its timers about once a second, so it queues more. */
const lookahead = () => (typeof document !== "undefined" && document.hidden ? 1.5 : 0.3);
const LAYERS: Layer[] = ["pad", "lead", "bass", "drums"];

export class Music {
	private timer: number | null = null;
	private step = 0;
	private next: number;
	private sixteenth: number;
	private song: Song;
	private layers: Record<Layer | "fx", GainNode>;
	private out: GainNode;
	private noise: AudioBuffer;
	private mood: Mood;
	private pending: { mood: Mood; countdown: Countdown | null; dueStep: number } | null = null;
	private countdown: Countdown | null = null;
	/** The step the current mood began on. */
	private since = 0;
	/** The current mood was just entered, and its first step has not played yet. */
	private entering = false;

	constructor(
		private ctx: BaseAudioContext,
		bus: AudioNode,
		pack: Pack,
		mood: Mood,
		options: { timer?: boolean; start?: number } = {},
	) {
		this.song = SONGS[pack];
		this.out = ctx.createGain();
		this.out.gain.value = MUSIC_TRIM[pack];
		// Soft highs: no layer needs air above this, and hours of hats would tire the ear.
		const soften = ctx.createBiquadFilter();
		soften.type = "lowpass";
		soften.frequency.value = 9000;
		this.out.connect(soften).connect(bus);
		const layer = () => {
			const g = ctx.createGain();
			g.gain.value = 0;
			g.connect(this.out);
			return g;
		};
		this.layers = { pad: layer(), lead: layer(), bass: layer(), drums: layer(), fx: layer() };
		this.layers.fx.gain.value = 1;
		this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
		const data = this.noise.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		this.next = options.start ?? ctx.currentTime + 0.1;
		this.mood = mood;
		this.sixteenth = this.baseSixteenth(ARRANGEMENTS[mood].tempo);
		this.enter(mood, null, true);
		if (options.timer !== false) this.timer = window.setInterval(() => this.schedule(), 100);
	}

	/**
	 * Ask for a mood. It starts on the next beat or bar. A countdown tells
	 * tension where the deadline is; asking for the current mood again only
	 * refreshes it.
	 */
	setMood(mood: Mood, countdown: Countdown | null = null) {
		if (mood === this.mood) {
			this.pending = null;
			if (countdown) this.countdown = countdown;
			return;
		}
		this.pending = { mood, countdown, dueStep: nextBoundary(this.step, ARRANGEMENTS[mood].grid) };
	}

	stop() {
		if (this.timer !== null) window.clearInterval(this.timer);
		const now = this.ctx.currentTime;
		for (const gain of Object.values(this.layers)) {
			gain.gain.cancelScheduledValues(now);
			gain.gain.setTargetAtTime(0, now, 0.15);
		}
		window.setTimeout(() => this.out.disconnect(), 1500);
	}

	/** Schedule every step that starts before `horizon` (context seconds). */
	schedule(horizon = this.ctx.currentTime + lookahead()) {
		const s = this.song;
		while (this.next < horizon) {
			const pending = this.pending;
			if (pending && this.step >= pending.dueStep) {
				this.pending = null;
				this.enter(pending.mood, pending.countdown, false);
			}
			const arr = ARRANGEMENTS[this.mood];
			const pos = this.step % STEPS;
			const k = this.step - this.since;
			const left = this.countdown ? this.countdown.endsAt - this.next : null;
			if (this.mood === "tension" && this.countdown && pos % BEAT_STEPS === 0) {
				this.sixteenth = beatToDeadline(left ?? 0, 60 / s.bpm, this.countdown.window) / BEAT_STEPS;
			}
			const sixteenth = this.sixteenth;
			const at = this.next + (pos % 2 === 1 ? s.swing * sixteenth : 0);
			const hz = (semi: number) => s.root * 2 ** (semi / 12);
			const podium = this.mood === "podium";
			const roll = podium && k < ROLL_STEPS;
			const fanfare = podium && k >= ROLL_STEPS && k < ROLL_STEPS + FANFARE_STEPS;
			const hold = this.mood === "reveal" || roll || fanfare;
			const bar = Math.floor(this.step / STEPS) % BARS;
			const chord = (hold ? s.chords[0] : s.chords[bar % s.chords.length]) as number[];

			if (pos === 0 || this.entering) {
				const swell = roll && k === 0 ? sixteenth * ROLL_STEPS : sixteenth * STEPS;
				const attack = roll && k === 0 ? 1.4 : 0.4;
				for (const semi of chord) this.tone(hz(semi - 12), at, swell, s.pad.wave, attack, 0.8, s.pad.filter, s.pad.gain, this.layers.pad);
			}
			if (roll) this.drumroll(k, at, sixteenth, chord);
			else if (fanfare) this.fanfare(k - ROLL_STEPS, at, sixteenth, chord);
			if (this.entering && this.mood === "reveal") this.stinger(at, sixteenth, chord);

			if (!roll && !fanfare) {
				const a = s.arp[pos] ?? ".";
				if (a !== ".") {
					const up = a >= "a";
					const index = up ? a.charCodeAt(0) - 97 : Number(a);
					const semi = (chord[index % chord.length] as number) + (up ? 12 : 0) + arr.lift;
					this.tone(hz(semi), at, sixteenth, s.lead.wave, s.lead.attack, s.lead.release, s.lead.filter, s.lead.gain, this.layers.lead);
				}
			}
			if (!roll) {
				const b = s.bass[pos] ?? ".";
				if (b !== ".") {
					const base = (chord[0] as number) - 24;
					const semi = base + (b === "5" ? 7 : b === "o" ? 12 : 0);
					this.tone(hz(semi), at, sixteenth * 1.8, s.bassWave, 0.005, 0.12, 600, 0.35, this.layers.bass);
				}
				const fill = bar === BARS - 1;
				if ((s.kick[pos] ?? ".") === "x") this.kick(at, this.layers.drums, 0.55);
				const snare = fill && s.snare.includes("x") ? FILL.snare : s.snare;
				if ((snare[pos] ?? ".") === "x") this.snare(at, 0.3);
				const dense = this.mood === "tension" && left !== null && left <= 5 && s.hat.includes("x");
				const hat = dense || (fill && s.hat.includes("x")) ? FILL.hat : s.hat;
				const h = hat[pos] ?? ".";
				if (h !== ".") this.hat(at, h === "o");
			}
			if (this.mood === "tension" && left !== null && left > 0.02 && pos % tickEvery(left) === 0) {
				this.tick(at, pos % BEAT_STEPS === 0, hz(chord[0] as number));
			}

			this.entering = false;
			this.step += 1;
			this.next += sixteenth;
		}
	}

	private baseSixteenth(tempo: number) {
		return 60 / (this.song.bpm * tempo) / 4;
	}

	/** Begin a mood on the step about to play: set the mix, the tempo and, for some moods, restart the loop. */
	private enter(mood: Mood, countdown: Countdown | null, first: boolean) {
		const arr = ARRANGEMENTS[mood];
		const at = this.next;
		this.mood = mood;
		this.countdown = countdown;
		if (arr.restart) this.step = 0;
		this.since = this.step;
		this.entering = true;
		this.sixteenth = this.baseSixteenth(arr.tempo);
		for (const name of LAYERS) {
			const gain = this.layers[name].gain;
			// A held chord is the whole reveal, so thin pads are brought up to the level of the others.
			const level = arr.mix[name] * (mood === "reveal" && name === "pad" ? Math.max(1, 0.1 / this.song.pad.gain) : 1);
			if (first) gain.setValueAtTime(level, at);
			else {
				gain.cancelScheduledValues(at);
				gain.setTargetAtTime(level, at, arr.fade);
			}
		}
	}

	private tone(
		freq: number,
		at: number,
		length: number,
		wave: OscillatorType,
		attack: number,
		release: number,
		filter: number,
		gain: number,
		out: AudioNode,
	) {
		const ctx = this.ctx;
		const env = ctx.createGain();
		env.gain.setValueAtTime(0, at);
		env.gain.linearRampToValueAtTime(gain, at + attack);
		env.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(length, attack) + release);
		let tail: AudioNode = env;
		if (filter) {
			const lp = ctx.createBiquadFilter();
			lp.type = "lowpass";
			lp.frequency.value = filter;
			env.connect(lp);
			tail = lp;
		}
		tail.connect(out);
		const osc = ctx.createOscillator();
		osc.type = wave;
		osc.frequency.setValueAtTime(freq, at);
		osc.connect(env);
		osc.start(at);
		osc.stop(at + length + release + 0.05);
	}

	/** A short pitched click on the clock: higher and louder on the beat. */
	private tick(at: number, accent: boolean, root: number) {
		const l = this.song.lead;
		this.tone(
			root * (accent ? 8 : 4),
			at,
			0.02,
			l.wave === "sawtooth" ? "square" : l.wave,
			0.001,
			0.05,
			4500,
			accent ? 0.16 : 0.08,
			this.layers.fx,
		);
	}

	/** Lead voice note on the effects layer, an octave above the chords. */
	private bright(semi: number, at: number, length: number, level: number) {
		const l = this.song.lead;
		this.tone(this.song.root * 2 ** ((semi + 12) / 12), at, length, l.wave, l.attack, l.release, l.filter, l.gain * level, this.layers.fx);
	}

	/** A rising flourish that lands on the held chord, with a drum hit and a soft cymbal. */
	private stinger(at: number, sixteenth: number, chord: number[]) {
		const tones = [...chord].sort((x, y) => x - y);
		for (const [i, semi] of tones.entries()) this.bright(semi, at + (i * sixteenth) / 2, sixteenth * 2, 1);
		const land = at + (tones.length * sixteenth) / 2;
		for (const semi of tones) this.bright(semi + 12, land, sixteenth * 6, 1.2);
		this.kick(at, this.layers.fx, 0.6);
		this.burst(land, 0.8, "highpass", 5000, 0.12, this.layers.fx);
	}

	/** Thirty-two steps of drumroll, getting louder: snare where the song has one, a mallet tremolo on the root where it does not. */
	private drumroll(k: number, at: number, sixteenth: number, chord: number[]) {
		const level = 0.15 + 0.85 * (k / ROLL_STEPS);
		const dense = k >= ROLL_STEPS / 2 || k % 2 === 0;
		if (k % BEAT_STEPS === 0) this.kick(at, this.layers.fx, 0.2 + 0.3 * level);
		if (!dense) return;
		if (this.song.snare.includes("x")) this.snare(at, 0.05 + 0.3 * level, this.layers.fx);
		else this.bright(chord[0] as number, at, sixteenth, 0.2 + 0.8 * level);
	}

	/** The fanfare: a crash, a kick, and the call in the lead voice over the tonic chord. */
	private fanfare(k: number, at: number, sixteenth: number, chord: number[]) {
		if (k === 0) {
			this.kick(at, this.layers.fx, 0.7);
			this.burst(at, 1.4, "highpass", 5500, 0.2, this.layers.fx);
		}
		for (const [semi, start, length] of FANFARE) {
			if (start !== k) continue;
			this.bright(semi, at, length * sixteenth, 1.3);
			if (start === 16) for (const c of chord) this.bright(c, at, length * sixteenth, 0.9);
		}
	}

	private kick(at: number, out: AudioNode, gain: number) {
		const ctx = this.ctx;
		const osc = ctx.createOscillator();
		const env = ctx.createGain();
		osc.frequency.setValueAtTime(130, at);
		osc.frequency.exponentialRampToValueAtTime(42, at + 0.12);
		env.gain.setValueAtTime(gain, at);
		env.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
		osc.connect(env).connect(out);
		osc.start(at);
		osc.stop(at + 0.3);
	}

	private burst(at: number, length: number, type: BiquadFilterType, freq: number, gain: number, out: AudioNode = this.layers.drums) {
		const ctx = this.ctx;
		const src = ctx.createBufferSource();
		src.buffer = this.noise;
		const filter = ctx.createBiquadFilter();
		filter.type = type;
		filter.frequency.value = freq;
		const env = ctx.createGain();
		env.gain.setValueAtTime(gain, at);
		env.gain.exponentialRampToValueAtTime(0.0001, at + length);
		src.connect(filter).connect(env).connect(out);
		src.start(at, Math.random() * 0.5);
		src.stop(at + length + 0.02);
	}

	private snare(at: number, gain: number, out: AudioNode = this.layers.drums) {
		this.burst(at, 0.16, "bandpass", 1800, gain, out);
	}

	private hat(at: number, open: boolean) {
		this.burst(at, open ? 0.22 : 0.04, "highpass", 6500, open ? 0.1 : 0.08);
	}
}
