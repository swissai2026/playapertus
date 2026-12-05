/**
 * Background music, synthesized live: one short composition per site style,
 * in layers (pad, arpeggio, bass, drums) that fade in and out with the mood.
 * Lobby and podium stay calm; a running round brings in the groove.
 */
import type { StyleSpec } from "../styles/styles";

type Pack = StyleSpec["sound"];
export type Mood = "calm" | "play";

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

/** The last bar of each loop, where hats run every sixteenth and the snare rolls in. */
const FILL = { snare: "....x.......x.xx", hat: "xxxxxxxxxxxxxxxx" };

/** How loud each layer is per mood. */
const MIX: Record<Mood, Record<"pad" | "lead" | "bass" | "drums", number>> = {
	calm: { pad: 1, lead: 0.55, bass: 0.35, drums: 0 },
	play: { pad: 0.8, lead: 1, bass: 1, drums: 1 },
};

const BARS = 8;
const STEPS = 16;
const LOOKAHEAD = 0.3;

export class Music {
	private timer: number;
	private step = 0;
	private next: number;
	private song: Song;
	private layers: Record<keyof (typeof MIX)["calm"], GainNode>;
	private noise: AudioBuffer;

	constructor(
		private ctx: AudioContext,
		bus: AudioNode,
		pack: Pack,
		mood: Mood,
	) {
		this.song = SONGS[pack];
		const layer = (name: keyof (typeof MIX)["calm"]) => {
			const g = ctx.createGain();
			g.gain.value = MIX[mood][name];
			g.connect(bus);
			return g;
		};
		this.layers = { pad: layer("pad"), lead: layer("lead"), bass: layer("bass"), drums: layer("drums") };
		this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
		const data = this.noise.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		this.next = ctx.currentTime + 0.1;
		this.timer = window.setInterval(() => this.schedule(), 100);
	}

	/** Fade layers to the mix of a mood over about a bar. */
	setMood(mood: Mood) {
		const now = this.ctx.currentTime;
		for (const [name, gain] of Object.entries(this.layers) as [keyof (typeof MIX)["calm"], GainNode][]) {
			gain.gain.cancelScheduledValues(now);
			gain.gain.setTargetAtTime(MIX[mood][name], now, 0.6);
		}
	}

	stop() {
		window.clearInterval(this.timer);
		const now = this.ctx.currentTime;
		for (const gain of Object.values(this.layers)) {
			gain.gain.cancelScheduledValues(now);
			gain.gain.setTargetAtTime(0, now, 0.15);
			window.setTimeout(() => gain.disconnect(), 1500);
		}
	}

	private schedule() {
		const s = this.song;
		const sixteenth = 60 / s.bpm / 4;
		while (this.next < this.ctx.currentTime + LOOKAHEAD) {
			const bar = Math.floor(this.step / STEPS) % BARS;
			const pos = this.step % STEPS;
			const chord = s.chords[bar % s.chords.length] as number[];
			const fill = bar === BARS - 1;
			const at = this.next + (pos % 2 === 1 ? s.swing * sixteenth : 0);
			const hz = (semi: number) => s.root * 2 ** (semi / 12);

			if (pos === 0) {
				for (const semi of chord)
					this.tone(hz(semi - 12), at, sixteenth * STEPS, s.pad.wave, 0.4, 0.8, s.pad.filter, s.pad.gain, this.layers.pad);
			}
			const a = s.arp[pos] ?? ".";
			if (a !== ".") {
				const up = a >= "a";
				const index = up ? a.charCodeAt(0) - 97 : Number(a);
				const semi = (chord[index % chord.length] as number) + (up ? 12 : 0);
				this.tone(hz(semi), at, sixteenth, s.lead.wave, s.lead.attack, s.lead.release, s.lead.filter, s.lead.gain, this.layers.lead);
			}
			const b = s.bass[pos] ?? ".";
			if (b !== ".") {
				const base = (chord[0] as number) - 24;
				const semi = base + (b === "5" ? 7 : b === "o" ? 12 : 0);
				this.tone(hz(semi), at, sixteenth * 1.8, s.bassWave, 0.005, 0.12, 600, 0.35, this.layers.bass);
			}
			if ((s.kick[pos] ?? ".") === "x") this.kick(at);
			const snare = fill && s.snare.includes("x") ? FILL.snare : s.snare;
			if ((snare[pos] ?? ".") === "x") this.snare(at);
			const hat = fill && s.hat.includes("x") ? FILL.hat : s.hat;
			const h = hat[pos] ?? ".";
			if (h !== ".") this.hat(at, h === "o");

			this.step += 1;
			this.next += sixteenth;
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

	private kick(at: number) {
		const ctx = this.ctx;
		const osc = ctx.createOscillator();
		const env = ctx.createGain();
		osc.frequency.setValueAtTime(130, at);
		osc.frequency.exponentialRampToValueAtTime(42, at + 0.12);
		env.gain.setValueAtTime(0.55, at);
		env.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
		osc.connect(env).connect(this.layers.drums);
		osc.start(at);
		osc.stop(at + 0.3);
	}

	private burst(at: number, length: number, type: BiquadFilterType, freq: number, gain: number) {
		const ctx = this.ctx;
		const src = ctx.createBufferSource();
		src.buffer = this.noise;
		const filter = ctx.createBiquadFilter();
		filter.type = type;
		filter.frequency.value = freq;
		const env = ctx.createGain();
		env.gain.setValueAtTime(gain, at);
		env.gain.exponentialRampToValueAtTime(0.0001, at + length);
		src.connect(filter).connect(env).connect(this.layers.drums);
		src.start(at, Math.random() * 0.5);
		src.stop(at + length + 0.02);
	}

	private snare(at: number) {
		this.burst(at, 0.16, "bandpass", 1800, 0.35);
	}

	private hat(at: number, open: boolean) {
		this.burst(at, open ? 0.22 : 0.04, "highpass", 7000, open ? 0.12 : 0.1);
	}
}
